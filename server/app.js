import { fileURLToPath } from "node:url";
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import multer from "multer";
import sharp from "sharp";
import { v2 as cloud } from "cloudinary";
import { User, Complaint, categories, priorities, statuses } from "./models.js";
import { summary } from "./analytics.js";
const env = process.env;
if (!env.CLIENT_URL || !(env.JWT_SECRET?.length >= 32))
  throw Error("Set CLIENT_URL and a strong JWT_SECRET (32+ characters)");
export const app = express();
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
      },
    },
  }),
  cors({ origin: env.CLIENT_URL }),
  express.json({ limit: "24kb" }),
);
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
const str = (n) => z.string().trim().min(1).max(n);
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const location = { hostelBlock: str(30), roomNumber: str(20) };
const credentials = {
  email: str(254).toLowerCase().email(),
  password: z
    .string()
    .min(8)
    .refine((s) => Buffer.byteLength(s) <= 72, "Maximum 72 bytes"),
};
const profile = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  hostelBlock: u.hostelBlock,
  roomNumber: u.roomNumber,
  specialization: u.specialization,
});
function session(res, u) {
  res.json({
    user: profile(u),
    token: jwt.sign({ sub: u.id }, env.JWT_SECRET, { expiresIn: "8h" }),
  });
}
// Verify the JWT identity, then load current privileges from MongoDB.
// Route gates limit roles. Object-level filters below limit individual records.
export async function protect(req, res, next) {
  let sub;
  try {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    sub = id.parse(
      jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }).sub,
    );
  } catch {
    fail(401, "Please sign in again");
  }
  const user = await User.findById(sub);
  if (!user) fail(401, "Account unavailable");
  req.user = profile(user);
  next();
}
export const authorizeRoles =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role) ? next() : fail(403, "Access denied");
const student = authorizeRoles("student"),
  warden = authorizeRoles("warden");
const limiter = rateLimit({
  windowMs: 900000,
  limit: 40,
  message: { message: "Try again later", errors: [] },
});
app.post("/api/auth/register", limiter, async (req, res) => {
  const { password, ...fields } = z
    .object({ ...credentials, ...location, name: str(80) })
    .parse(req.body);
  const user = await User.create({
    ...fields,
    role: "student",
    passwordHash: await bcrypt.hash(password, 12),
  });
  session(res.status(201), user);
});
app.post("/api/auth/login", limiter, async (req, res) => {
  const { email, password } = z.strictObject(credentials).parse(req.body);
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    fail(401, "Incorrect email or password");
  session(res, user);
});
app.use("/api", protect);
app.get("/api/auth/me", (req, res) => res.json(req.user));
app.get("/api/users/staff", warden, async (req, res) =>
  res.json(
    await User.find({ role: "staff" }, "name specialization hostelBlock").sort(
      "name",
    ),
  ),
);
app.get("/api/analytics/summary", warden, summary);
const api = express.Router();
app.use("/api/complaints", api);
const {
  CLOUDINARY_CLOUD_NAME: cloud_name,
  CLOUDINARY_API_KEY: api_key,
  CLOUDINARY_API_SECRET: api_secret,
} = env;
const ready = cloud_name && api_key && api_secret;
if (ready) cloud.config({ cloud_name, api_key, api_secret, secure: true });
// Bound memory before decoding. Check actual format, strip metadata by
// re-encoding, then stream to Cloudinary without temporary disk files.
const formats = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
};
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 2097152, fields: 8, fieldSize: 16000 },
  fileFilter(req, file, cb) {
    cb(
      formats[file.mimetype]
        ? null
        : Object.assign(Error("JPEG, PNG or WebP only"), { status: 400 }),
      true,
    );
  },
}).single("photo");
async function photo(file) {
  let buffer;
  try {
    const img = sharp(file.buffer, { limitInputPixels: 25000000 });
    if ((await img.metadata()).format !== formats[file.mimetype]) throw Error();
    buffer = await img
      .rotate()
      .resize({ width: 2000, withoutEnlargement: true })
      .webp()
      .toBuffer();
  } catch {
    fail(400, "Invalid or oversized image");
  }
  if (!ready)
    return {
      warning:
        "Photo storage is unavailable. Complaint saved without the photo.",
    };
  const asset = await new Promise((resolve, reject) =>
    cloud.uploader
      .upload_stream({ folder: "hostel" }, (err, r) =>
        err ? reject(Error("Upload failed")) : resolve(r),
      )
      .end(buffer),
  );
  return { imageUrl: asset.secure_url, imagePublicId: asset.public_id };
}
const category = z.enum(categories),
  priority = z.enum(priorities);
api.post("/", student, upload, async (req, res) => {
  const fields = z
    .strictObject({
      ...location,
      title: str(100),
      description: str(3000),
      category,
      priority: priority.optional(),
    })
    .parse(req.body);
  const { warning, ...image } = req.file ? await photo(req.file) : {};
  try {
    const complaint = await Complaint.create({
      ...fields,
      ...image,
      student: req.user.id,
    });
    res.status(201).json({ complaint, warning });
  } catch (err) {
    if (image.imagePublicId) await cloud.uploader.destroy(image.imagePublicId);
    throw err;
  }
});
async function list(req, res) {
  const { search, block, page, limit, ...filter } = z
    .strictObject({
      search: str(100).optional(),
      block: str(30).optional(),
      category: category.optional(),
      priority: priority.optional(),
      status: z.enum(statuses).optional(),
      page: z.coerce.number().int().min(1).max(100000).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(10),
    })
    .parse(req.query);
  const { role, id } = req.user;
  const scope =
    role === "student"
      ? { student: id }
      : role === "staff"
        ? { assignedTo: id }
        : {};
  if (block) filter.hostelBlock = block;
  if (search) {
    const pattern = new RegExp(RegExp.escape(search), "i");
    filter.$or = [{ roomNumber: pattern }, { title: pattern }];
  }
  const query = { ...scope, ...filter };
  const [items, total, counts, blocks] = await Promise.all([
    Complaint.find(query)
      .sort("-createdAt -_id")
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("assignedTo", "name specialization")
      .populate("student", "name")
      .select("-imagePublicId"),
    Complaint.countDocuments(query),
    Promise.all(
      statuses.map((status) => Complaint.countDocuments({ ...scope, status })),
    ),
    Complaint.distinct("hostelBlock", scope),
  ]);
  res.json({ items, total, page, limit, counts, blocks });
}
api.get("/", warden, list);
api.get("/my", student, list);
api.get("/assigned", authorizeRoles("staff"), list);
api.param("id", (req, res, next, value) => {
  id.parse(value);
  next();
});
// Conditional writes make each transition atomic even under competing edits.
async function change(req, res, condition, patch) {
  const result = await Complaint.findOneAndUpdate(
    { _id: req.params.id, ...condition },
    { $set: patch },
    { returnDocument: "after", runValidators: true },
  );
  if (!result)
    fail(409, "Complaint unavailable or workflow changed. Refresh and retry.");
  res.json(result);
}
api.patch("/:id/assign", warden, async (req, res) => {
  const { staffId } = z.strictObject({ staffId: id }).parse(req.body);
  if (!(await User.exists({ _id: staffId, role: "staff" })))
    fail(400, "Select a staff member");
  await change(
    req,
    res,
    { status: { $ne: "Fixed" } },
    { assignedTo: staffId, status: "In Progress" },
  );
});
api.patch(
  "/:id/status",
  authorizeRoles("warden", "staff"),
  async (req, res) => {
    const patch = z
      .discriminatedUnion("status", [
        z.strictObject({ status: z.literal("In Progress") }),
        z.strictObject({
          status: z.literal("Fixed"),
          resolutionNote: str(1500),
        }),
      ])
      .parse(req.body);
    const condition = {
      status: patch.status === "Fixed" ? "In Progress" : "Open",
    };
    if (req.user.role === "staff") {
      if (
        patch.status !== "Fixed" ||
        !(await Complaint.exists({
          _id: req.params.id,
          assignedTo: req.user.id,
        }))
      )
        fail(403, "Only assigned repairs can be closed");
      condition.assignedTo = req.user.id;
    }
    if (patch.status === "Fixed") patch.resolvedAt = new Date();
    await change(req, res, condition, patch);
  },
);
api.patch("/:id/rate", student, async (req, res) => {
  const patch = z
    .strictObject({ rating: z.number().int().min(1).max(5) })
    .parse(req.body);
  if (!(await Complaint.exists({ _id: req.params.id, student: req.user.id })))
    fail(403, "Only the reporter can rate");
  await change(
    req,
    res,
    { student: req.user.id, status: "Fixed", rating: null },
    patch,
  );
});
api.delete("/:id", authorizeRoles("warden", "student"), async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role === "student")
    Object.assign(filter, { student: req.user.id, status: "Open" });
  const doc = await Complaint.findOne(filter);
  if (!doc) fail(403, "Deletion unavailable");
  if (doc.imagePublicId && !ready)
    fail(503, "Restore photo storage before deleting");
  const deleted = await Complaint.findOneAndDelete(filter);
  if (!deleted) fail(409, "Complaint changed");
  if (deleted.imagePublicId) {
    try {
      await cloud.uploader.destroy(deleted.imagePublicId, { invalidate: true });
    } catch (err) {
      console.error("Asset cleanup required", deleted.imagePublicId);
      return res.json({
        warning:
          "Complaint deleted. Photo cleanup failed. Contact the administrator.",
      });
    }
  }
  res.sendStatus(204);
});
if (env.NODE_ENV === "production" && !env.VERCEL) {
  const dist = new URL("../client/dist/", import.meta.url);
  app.use(express.static(fileURLToPath(dist)));
  app.get(
    [
      "/",
      "/login",
      "/register",
      "/warden",
      "/warden/analytics",
      "/student",
      "/staff",
    ],
    (req, res) => res.sendFile(fileURLToPath(new URL("index.html", dist))),
  );
}
app.use(() => fail(404, "Route not found"));
app.use((err, req, res, next) => {
  if (err instanceof z.ZodError)
    return res
      .status(400)
      .json({ message: "Check your input", errors: err.issues });
  const status =
    err instanceof multer.MulterError
      ? 400
      : err.code === 11000
        ? 409
        : err.status || 500;
  if (status >= 500) console.error(err.message);
  res
    .status(status)
    .json({
      message:
        err.code === 11000
          ? "Email already registered"
          : status === 500
            ? "Server error"
            : err.message,
      errors: [],
    });
});
