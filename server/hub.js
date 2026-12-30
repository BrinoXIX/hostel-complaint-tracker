import express from "express";
import { z } from "zod";
import { query } from "./db.js";
import { signImages } from "./media.js";
import { rateLimit } from "express-rate-limit";

export function hub(warden) {
  const router = express.Router();
  const body = z.strictObject({ body: z.string().trim().min(1).max(1000) });
  const ticket = z.uuid();
  const id = z.coerce.number().int().positive().max(2147483647);
  const throttle = rateLimit({
    windowMs: 60000,
    limit: 30,
    keyGenerator: (req) => req.user.id,
    message: { message: "Please slow down", errors: [] },
  });
  // Role is supplied by protect, never taken from a query parameter.
  const scope = (u) =>
    u.role === "warden"
      ? "true"
      : u.role === "student"
        ? "c.student=$1"
        : 'c."assignedTo"=$1';
  router.get("/", async ({ user: u }, res) => {
    const [data] = await query(
      `with visible as (select c._id,c.title,c.category,c.status,c."createdAt",c."resolvedAt",c."roomNumber",c."hostelBlock",c."assignedTo" is not null as assigned,c."imageUrl" is not null as photo from hostel.complaints c where ${scope(u)}),
 feed as (select e.id,e.ticket,e.kind,e.created,case when e.kind='Message' then '' else e.body end as body,a.name from hostel.events e left join hostel.users a on a._id=e.author
 where (e.kind='Announcement' or e.ticket in(select _id from visible))
 and (e.kind!='Message' or ($2!='warden' and e.author<>$1 and e.id>coalesce((select max(x.id) from hostel.events x where x.ticket=e.ticket and x.kind='Assigned'),0)))
 order by e.id desc limit 100)
 select (select json_agg(v order by v."createdAt" desc) from visible v) as tickets,
 (select json_agg(f order by f.id desc) from feed f) as feed,
 (select json_agg(n order by n.id desc) from (select id,body,created from hostel.events where kind='Announcement') n) as notices,
 (select portrait from hostel.preferences where person=$1) as portrait, (select avatar from hostel.preferences where person=$1) as avatar,
 (select seen from hostel.preferences where person=$1) as seen`,
      [u.id, u.role],
    );
    res.json(data);
  });
  router.patch("/preferences", async ({ user, body }, res) => {
    const p = z
      .strictObject({
        portrait: z
          .string()
          .max(20000)
          .regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/)
          .optional(),
        avatar: z.number().int().min(0).max(8).optional(),
        seen: z.number().int().nonnegative().max(2147483647).optional(),
      })
      .parse(body);
    await query(
      `insert into hostel.preferences(person,avatar,seen,portrait) values($1,coalesce($2::int,0),coalesce($3::int,0),$4) on conflict(person) do update set portrait=case when $2 is not null then $4 else coalesce($4,preferences.portrait) end, avatar=coalesce($2,preferences.avatar),seen=greatest(preferences.seen,$3)`,
      [user.id, p.avatar ?? null, p.seen ?? null, p.portrait ?? null],
    );
    res.sendStatus(204);
  });
  router.post("/notices", warden, throttle, async (req, res) => {
    await query(
      "insert into hostel.events(author,kind,body) values($1,'Announcement',$2)",
      [req.user.id, body.parse(req.body).body],
    );
    res.sendStatus(201);
  });
  router.delete("/notices/:id", warden, async (req, res) => {
    await query(
      "delete from hostel.events where kind='Announcement' and id=$1",
      [id.parse(req.params.id)],
    );
    res.sendStatus(204);
  });
  router.get("/expenses", warden, async (req, res) =>
    res.json(await query("select * from hostel.expenses order by id desc")),
  );
  router.post("/expenses", warden, throttle, async (req, res) => {
    const p = z
      .strictObject({
        ticket,
        item: z.string().trim().min(1).max(120),
        paise: z.number().int().min(1).max(100000000),
      })
      .parse(req.body);
    const rows = await query(
      "insert into hostel.expenses(ticket,label,item,paise) select _id,title,$2,$3 from hostel.complaints where _id=$1 returning id",
      [p.ticket, p.item, p.paise],
    );
    if (!rows.length)
      return res
        .status(404)
        .json({ message: "Complaint unavailable", errors: [] });
    res.sendStatus(201);
  });
  router.delete("/expenses/:id", warden, async (req, res) => {
    await query("delete from hostel.expenses where id=$1", [
      id.parse(req.params.id),
    ]);
    res.sendStatus(204);
  });
  router.get("/photos", async ({ user: u }, res) => {
    const items = await query(
      `select _id,title,"imageUrl" from hostel.complaints c where ${scope(u)} and "imageUrl" is not null order by "createdAt" desc`,
      u.role === "warden" ? [] : [u.id],
    );
    res.json(await signImages({ items }));
  });
  router.get("/:ticket/history", async (req, res) => {
    const u = req.user;
    const records = await query(
      `select e.kind,e.body,e.created from hostel.events e join hostel.complaints c on c._id=e.ticket where ${scope(u)} and e.ticket=$${u.role === "warden" ? 1 : 2} and e.kind!='Message' order by e.id`,
      [...(u.role === "warden" ? [] : [u.id]), ticket.parse(req.params.ticket)],
    );
    res.json(records);
  });
  // A reassignment starts a new private discussion. Previous staff messages stay private.
  const participants = `c._id=$1 and c."assignedTo" is not null and $2 in (c.student,c."assignedTo")`;
  router.get("/:ticket/chat", async (req, res) => {
    const args = [ticket.parse(req.params.ticket), req.user.id];
    const [row] = await query(
      `select (select json_agg(m order by m.id) from (select e.id,e.created,e.body,a.name,e.author=$2 as mine from hostel.events e join hostel.users a on a._id=e.author where e.ticket=c._id and e.kind='Message' and e.id>coalesce((select max(id) from hostel.events where ticket=c._id and kind='Assigned'),0) order by e.id desc limit 100) m) messages from hostel.complaints c where ${participants}`,
      args,
    );
    if (!row)
      return res.status(403).json({ message: "Chat unavailable", errors: [] });
    res.json(row.messages || []);
  });
  router.post("/:ticket/chat", throttle, async (req, res) => {
    const rows = await query(
      `insert into hostel.events(ticket,author,kind,body) select c._id,$2,'Message',$3 from hostel.complaints c where ${participants} for update returning id`,
      [ticket.parse(req.params.ticket), req.user.id, body.parse(req.body).body],
    );
    if (!rows.length)
      return res.status(403).json({ message: "Chat unavailable", errors: [] });
    res.sendStatus(201);
  });
  return router;
}
