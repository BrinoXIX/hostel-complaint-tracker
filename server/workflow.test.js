import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { setTestDb } from "./db.js";
let delivered;
async function setup(t) {
  const original = globalThis.fetch;
  process.env.MAIL_URL = "https://mail.invalid";
  t.after(() => {
    globalThis.fetch = original;
  });
  globalThis.fetch = async (url, options) => {
    if (url !== process.env.MAIL_URL) return original(url, options);
    const payload = JSON.parse(options.body);
    const claim = () => request(app).post("/api/auth/mail-claim").send(payload);
    delivered = (await claim().expect(200)).body;
    await claim().expect(403);
    return Response.json({ sent: true, reference: "R-ABC123" });
  };
  const db = new PGlite();
  setTestDb(db);
  t.after(() => db.close());
  await db.exec(
    readFileSync(
      new URL(
        "../supabase/migrations/202612220001_hostel.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      new URL(
        "../supabase/migrations/202612300001_verification.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      new URL("../supabase/migrations/202612310001_hub.sql", import.meta.url),
      "utf8",
    ),
  );
  await db.exec(
    readFileSync(
      new URL(
        "../supabase/migrations/202701010001_provision_staff.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
}

import sharp from "sharp";
import { seed } from "./seed.js";
import { Complaint } from "./models.js";
process.env.NODE_ENV = "test";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.JWT_SECRET = "test-only-secret".repeat(3);
process.env.CLOUDINARY_API_KEY = "";
const { app } = await import("./app.js");
test("hostel integration", async (t) => {
  await setup(t);
  const users = await seed();
  const api = request(app),
    base = "/api/complaints";
  const [admin, tech, other, owner, peer] = await Promise.all(
    [0, 1, 2, 4, 5].map(
      async (i) =>
        "Bearer " +
        (
          await api
            .post("/api/auth/login")
            .send({ email: users[i].email, password: "Campus@123" })
            .expect(200)
        ).body.token,
    ),
  );
  const call = (token, path = "", method = "get") =>
    api[method]("/api/" + path).set("Authorization", token);
  const patch = (token, path, data) =>
    api
      .patch(base + "/" + path)
      .set("Authorization", token)
      .send(data);
  await t.test(
    "JWT, enforced registration role, role gates and scope",
    async () => {
      await api.get(base).expect(401);
      const applicant = {
        email: "new@example.org",
        password: "pass1234",
        name: "Test",
        hostelBlock: "A",
        roomNumber: "25",
      };
      for (const role of ["warden", "staff", "admin"]) {
        await api
          .post("/api/auth/register")
          .send({ ...applicant, role })
          .expect(403);
      }
      await api
        .post("/api/auth/register")
        .send({ ...applicant, specialization: "Plumbing" })
        .expect(400);
      const signup = (extra) =>
        api.post("/api/auth/register").send({ ...applicant, ...extra });
      const pending = await signup({}).expect(202);
      assert.equal(pending.body.token, undefined);
      assert.equal(pending.body.reference, "R-ABC123");
      assert.equal(delivered.email, applicant.email);
      await api
        .post("/api/auth/login")
        .send({ email: applicant.email, password: applicant.password })
        .expect(401);
      await signup({}).expect(429);
      await signup({
        code: delivered.code === "111111" ? "222222" : "111111",
      }).expect(400);
      const { body } = await signup({
        role: "student",
        code: delivered.code,
      }).expect(201);
      const login = { email: applicant.email, password: applicant.password };
      for (const role of ["staff", "warden"]) {
        const denied = await api
          .post("/api/auth/login")
          .send({ ...login, role })
          .expect(403);
        assert.equal(denied.body.token, undefined);
      }
      await api
        .post("/api/auth/login")
        .send({ ...login, role: "student" })
        .expect(200);
      assert.equal(body.user.role, "student");
      for (const path of [
        "complaints",
        "analytics/summary",
        "users/staff",
        "complaints/assigned",
      ])
        await call(owner, path).expect(403);
      await call(tech, "complaints").expect(403);
      assert.equal((await call(owner, "complaints/my")).body.total, 3);
      assert.equal((await call(admin, "users/staff")).body.length, 3);
      assert.equal(
        (await call(admin, "complaints?search=fan&block=A&limit=1")).body.total,
        1,
      );
      const stats = (await call(admin, "analytics/summary").expect(200)).body;
      assert.equal(stats.total, 15);
      assert.equal(stats.averageHours, 15);
      assert.equal(stats.staffRatings.length, 3);
    },
  );
  await t.test(
    "warden provisions staff without exposing credentials or creating wardens",
    async () => {
      const details = {
        name: "New technician",
        email: "NewStaff@example.edu",
        hostelBlock: "D",
        specialization: "Electrical",
        password: "ExampleOnly!23",
      };
      const post = (token, payload = details) =>
        call(token, "users/staff", "post").send(payload);
      await post(owner).expect(403);
      await post(tech).expect(403);
      await post(admin, { ...details, role: "warden" }).expect(400);
      await post(admin, { ...details, password: "short" }).expect(400);
      const { body } = await post(admin).expect(201);
      assert.equal(body.role, "staff");
      assert.equal(body.passwordHash, undefined);
      assert.equal(body.password, undefined);
      await post(admin).expect(409);
      const account = (await call(admin, "users/staff")).body.find(
        (x) => x._id === body._id,
      );
      assert.equal(account.email, "newstaff@example.edu");
      assert.equal(account.passwordHash, undefined);
      const login = (role) =>
        api
          .post("/api/auth/login")
          .send({ role, email: details.email, password: details.password });
      await login("warden").expect(403);
      const { token } = (await login("staff").expect(200)).body;
      await call("Bearer " + token, "complaints/assigned").expect(200);
      await post("Bearer " + token).expect(403);
    },
  );
  const data = {
    title: "Reading light",
    category: "Electricity",
    hostelBlock: "A",
    roomNumber: "204",
    description: "Light not working",
  };
  const create = () => api.post(base).set("Authorization", owner).field(data);
  const del = (token, id) => call(token, "complaints/" + id, "delete");
  await t.test(
    "multipart validation, missing cloud credentials and deletion",
    async () => {
      await create()
        .attach("photo", Buffer.from("fake"), "fake.png")
        .expect(400);
      await create()
        .attach("photo", Buffer.alloc(2097153), "large.jpg")
        .expect(400);
      const { body } = await create()
        .attach(
          "photo",
          await sharp({
            create: { width: 5, height: 5, channels: 3, background: "blue" },
          })
            .png()
            .toBuffer(),
          "photo.png",
        )
        .expect(201);
      assert.ok(body.warning);
      await del(peer, body.complaint._id).expect(403);
      await del(owner, body.complaint._id).expect(204);
    },
  );
  await t.test(
    "assignment, forward transitions, restricted updates and concurrent confirmation",
    async () => {
      const id = (await create().expect(201)).body.complaint._id;
      const fixed = { status: "Fixed", resolutionNote: "Changed bulb" },
        assign = { staffId: users[1].id };
      await patch(admin, id + "/status", fixed).expect(409);
      await patch(owner, id + "/assign", assign).expect(403);
      await patch(admin, id + "/assign", { staffId: users[4].id }).expect(400);
      assert.equal(
        (await patch(admin, id + "/assign", assign).expect(200)).body.status,
        "In Progress",
      );
      const h = (token, path = "", method = "get") =>
        call(token, "users/hub" + path, method);
      const chat = "/" + id + "/chat";
      await h(peer, chat).expect(403);
      await h(other, chat, "post").send({ body: "x" }).expect(403);
      await h(admin, chat).expect(403);
      await h(owner, chat, "post").send({ body: "Hello" }).expect(201);
      assert.equal((await h(tech, chat).expect(200)).body[0].body, "Hello");
      await h(owner, "/expenses").expect(403);
      await h(tech, "/notices", "post").send({ body: "x" }).expect(403);
      await h(admin, "/notices", "post")
        .send({ body: "Maintenance" })
        .expect(201);
      await h(admin, "/expenses", "post")
        .send({ item: "Cable", paise: 12500, ticket: id })
        .expect(201);
      assert.equal((await h(admin, "/expenses")).body[0].paise, 12500);
      await h(owner, "/preferences", "patch")
        .send({ avatar: 3, seen: 1 })
        .expect(204);
      const hub = (await h(owner).expect(200)).body;
      assert.equal(hub.avatar, 3);
      assert.equal(hub.notices[0].body, "Maintenance");
      assert.equal(
        (await h(peer)).body.tickets.some((t) => t._id === id),
        false,
      );
      assert.equal(
        (await h(admin, "/" + id + "/history")).body.at(-1).kind,
        "In Progress",
      );
      await h(admin).expect(200);
      await h(tech).expect(200);
      await h(owner, "/photos").expect(200);
      await del(owner, id).expect(403);
      await patch(owner, id + "/rate", { rating: 4 }).expect(409);
      await patch(other, id + "/status", fixed).expect(403);
      assert.ok(
        (await call(tech, "complaints/assigned")).body.items.every(
          (c) => c.assignedTo._id === users[1].id,
        ),
      );
      await patch(tech, id + "/status", { status: "Fixed" }).expect(400);
      await patch(tech, id + "/status", fixed).expect(200);
      assert.ok((await Complaint.findById(id)).resolvedAt);
      await patch(admin, id + "/status", { status: "In Progress" }).expect(409);
      await patch(admin, id + "/assign", assign).expect(409);
      await patch(peer, id + "/rate", { rating: 4 }).expect(403);
      await patch(owner, id + "/rate", { rating: 6 }).expect(400);
      assert.deepEqual(
        (
          await Promise.all(
            [4, 5].map((rating) => patch(owner, id + "/rate", { rating })),
          )
        )
          .map((r) => r.status)
          .sort(),
        [200, 409],
      );
      await del(admin, id).expect(204);
    },
  );
});

test("Cloudinary stream and asset deletion with mocked provider", async (t) => {
  const { v2: cloud } = await import("cloudinary");
  await setup(t);
  process.env.CLOUDINARY_CLOUD_NAME = "mock";
  process.env.CLOUDINARY_API_KEY = "mock";
  process.env.CLOUDINARY_API_SECRET = "mock";
  const { app } = await import("./app.js?mock");
  const api = request(app);
  const payload = {
    email: "mock@example.edu",
    password: "pass1234",
    hostelBlock: "A",
    roomNumber: "8",
    name: "Test",
  };
  await api.post("/api/auth/register").send(payload).expect(202);
  const {
    body: { token },
  } = await api
    .post("/api/auth/register")
    .send({ ...payload, code: delivered.code })
    .expect(201);
  const auth = "Bearer " + token;
  let destroyed;
  t.mock.method(cloud.uploader, "upload_stream", (_, done) => ({
    end(buffer) {
      assert.ok(buffer.length);
      done(null, {
        public_id: "hostel/123",
        secure_url: "https://res.cloudinary.com/mock/123",
      });
    },
  }));
  t.mock.method(cloud.uploader, "destroy", async (id) => {
    destroyed = id;
  });
  const {
    body: { complaint },
  } = await api
    .post("/api/complaints")
    .set("Authorization", auth)
    .field({
      title: "Door hinge",
      hostelBlock: "A",
      roomNumber: "8",
      category: "Furniture",
      description: "Loose",
    })
    .attach(
      "photo",
      await sharp({
        create: { width: 5, height: 5, channels: 3, background: "red" },
      })
        .jpeg()
        .toBuffer(),
      "door.jpg",
    )
    .expect(201);
  assert.equal(complaint.imageUrl, "https://res.cloudinary.com/mock/123");
  await api
    .delete("/api/complaints/" + complaint._id)
    .set("Authorization", auth)
    .expect(204);
  assert.equal(destroyed, "hostel/123");
});

test("Five failed guesses block a correct code and expired codes fail", async (t) => {
  await setup(t);
  const api = request(app);
  const { query } = await import("./db.js");
  const submit = (code) =>
    api.post("/api/auth/register").send({
      email: "limit@example.org",
      name: "Demo",
      password: "pass1234",
      roomNumber: "5",
      hostelBlock: "A",
      code,
    });
  await submit().expect(202);
  for (let i = 0; i < 5; i++)
    await submit(delivered.code === "999999" ? "111111" : "999999").expect(400);
  await submit(delivered.code).expect(400);
  await query(
    "update hostel.verification set sent=now()-interval '11 minutes', attempts=0",
  );
  await submit(delivered.code).expect(400);
});
