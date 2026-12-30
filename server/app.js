import { hub } from "./hub.js";
import { createHmac, randomBytes } from "node:crypto";
import { query } from "./db.js";
import { fileURLToPath } from "node:url";
import env from "./config.js";
import { Buffer } from "node:buffer";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import multer from "multer";
import { photo, ready, destroy, signImages } from "./media.js";
import {
  pageOfComplaints,
  User,
  Complaint,
  categories,
  priorities,
  statuses,
} from "./models.js";
import { summary } from "./analytics.js";
if (!env.CLIENT_URL || !(env.JWT_SECRET?.length >= 32))
  throw Error("Set CLIENT_URL and a strong JWT_SECRET (32+ characters)");
export const app = express();
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
if (env.HOSTEL_EDGE) {
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    if (req.url.startsWith("/functions/v1/"))
      req.url = req.url.slice("/functions/v1".length);
    next();
  });
}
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
const id = z.uuid();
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
// Verify the JWT identity, then load current privileges from PostgreSQL.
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
// The mail function can redeem each random delivery ticket once. Neither
// the six-digit code nor the raw delivery ticket is stored in Postgres.
const digest = (...parts) =>
  createHmac("sha256", env.JWT_SECRET)
    .update(JSON.stringify(parts))
    .digest("hex");
const mailCode = (ticket) =>
  String(
    parseInt(digest("delivery", ticket).slice(0, 12), 16) % 1000000,
  ).padStart(6, "0");
app.post("/api/auth/mail-claim", async (req, res) => {
  const { ticket } = z
    .strictObject({ ticket: z.string().regex(/^[a-f0-9]{64}$/) })
    .parse(req.body);
  const [record] = await query(
    "update hostel.verification set delivery=null where delivery=$1 and sent>now()-interval '1 minute' returning email",
    [digest("ticket", ticket)],
  );
  if (!record) fail(403, "Invalid delivery ticket");
  res
    .set("Cache-Control", "no-store")
    .json({ email: record.email, code: mailCode(ticket) });
});
async function sendCode(email) {
  const ticket = randomBytes(32).toString("hex");
  const hash = digest("signup", email, mailCode(ticket));
  await query(
    "delete from hostel.verification where sent < now()-interval '10 minutes'",
  );
  const rows = await query(
    `insert into hostel.verification(email,digest,delivery) values($1,$2,$3)
 on conflict(email) do update set digest=excluded.digest, delivery=excluded.delivery, sent=now(), attempts=0
 where verification.sent<=now()-interval '60 seconds' returning email`,
    [email, hash, digest("ticket", ticket)],
  );
  if (!rows.length)
    fail(
      429,
      "A code was requested recently. Wait one minute before trying again.",
    );
  const url = env.HOSTEL_EDGE
    ? "https://resolv-campus.vercel.app/api/send-code"
    : env.MAIL_URL;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket }),
      signal: AbortSignal.timeout(16000),
      redirect: "error",
    });
    if (!response.ok) throw Error();
    const delivery = await response.json();
    if (!delivery.sent) throw Error();
    return delivery.reference;
  } catch {
    await query(
      "delete from hostel.verification where email=$1 and digest=$2",
      [email, hash],
    );
    fail(503, "Email delivery is unavailable. Please try again later.");
  }
}
app.post("/api/auth/register", limiter, async (req, res) => {
  // The public endpoint cannot provision privileged accounts, even for direct API calls.
  if (req.body?.role !== undefined && req.body.role !== "student")
    fail(
      403,
      "Staff and warden accounts must be issued by hostel administration.",
    );
  const { password, code, ...fields } = z
    .strictObject({
      ...credentials,
      ...location,
      name: str(80),
      code: z
        .string()
        .regex(/^\d{6}$/)
        .optional(),
      role: z.literal("student").optional(),
    })
    .parse(req.body);
  if (await User.byEmail(fields.email)) fail(409, "Email already registered");
  if (!code) {
    const reference = await sendCode(fields.email);
    return res.status(202).json({ verificationRequired: true, reference });
  }
  // Serialize guesses and invalidate the code atomically on the first match.
  const [check] = await query(
    `update hostel.verification set attempts=case when digest=$2 then 5 else attempts+1 end
 where email=$1 and attempts<5 and sent>now()-interval '10 minutes' returning digest=$2 as valid, attempts`,
    [fields.email, digest("signup", fields.email, code)],
  );
  if (!check || (!check.valid && check.attempts >= 5))
    fail(
      400,
      "This code has expired or reached its attempt limit. Request a new code.",
    );
  if (!check.valid)
    fail(
      400,
      "That code doesn’t match. Check the newest email. Attempts remaining: " +
        (5 - check.attempts),
    );
  const user = await User.create({
    ...fields,
    role: "student",
    passwordHash: await bcrypt.hash(password, 12),
  });
  session(res.status(201), user);
});
app.post("/api/auth/login", limiter, async (req, res) => {
  // The portal is only a requested destination. Permissions always come from the account.
  const { email, password, role } = z
    .strictObject({
      ...credentials,
      role: z.enum(["student", "staff", "warden"]).optional(),
    })
    .parse(req.body);
  const user = await User.byEmail(email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    fail(401, "Incorrect email or password");
  if (role && role !== user.role)
    fail(
      403,
      "This account belongs to a different role. Select the correct sign-in tab.",
    );
  session(res, user);
});
app.use("/api", protect);
app.use("/api/users/hub", hub(warden));
app.get("/api/auth/me", (req, res) => res.json(req.user));
app.post("/api/users/staff", warden, limiter, async (req, res) => {
  const { password, ...fields } = z
    .strictObject({
      ...credentials,
      name: str(80),
      hostelBlock: str(30),
      specialization: str(60),
    })
    .parse(req.body);
  if (password.trim().length < 8)
    fail(400, "Use at least eight non-padding characters.");
  const [created] = await query(
    "select hostel.provision_staff($1,$2,$3,$4,$5,$6) as id",
    [
      req.user.id,
      fields.name,
      fields.email,
      await bcrypt.hash(password, 12),
      fields.hostelBlock,
      fields.specialization,
    ],
  );
  if (!created?.id) fail(403, "Access denied");
  res.status(201).json({ _id: created.id, ...fields, role: "staff" });
});
app.get("/api/users/staff", warden, async (req, res) =>
  res.json(await User.staff()),
);
app.get("/api/analytics/summary", warden, summary);
const api = express.Router();
app.use("/api/complaints", api);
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
    if (image.imagePublicId) await destroy(image.imagePublicId);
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
  res.json(
    await signImages(
      await pageOfComplaints(scope, filter, search, page, limit),
    ),
  );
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
  const result = await Complaint.update(
    { _id: req.params.id, ...condition },
    patch,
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
    { active: true },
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
  if (doc.imagePublicId && !ready())
    fail(503, "Restore photo storage before deleting");
  const deleted = await Complaint.findOneAndDelete(filter);
  if (!deleted) fail(409, "Complaint changed");
  if (deleted.imagePublicId) {
    try {
      await destroy(deleted.imagePublicId);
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
      : err.code === "23505"
        ? 409
        : err.status || 500;
  if (status >= 500) console.error(err.message);
  res.status(status).json({
    message:
      err.code === "23505"
        ? "Email already registered"
        : status === 500
          ? "Server error"
          : err.message,
    errors: [],
  });
});
