export const categories = [
    "Wi-Fi",
    "Electricity",
    "Plumbing",
    "Furniture",
    "Cleaning",
    "Other",
  ],
  priorities = ["Low", "Medium", "High"],
  statuses = ["Open", "In Progress", "Fixed"];
import { query } from "./db.js";

// Column names are internal constants. All user values go through bind parameters.
const allowed = new Set([
  "_id",
  "name",
  "email",
  "passwordHash",
  "role",
  "hostelBlock",
  "roomNumber",
  "specialization",
  "student",
  "assignedTo",
  "category",
  "priority",
  "title",
  "description",
  "imageUrl",
  "imagePublicId",
  "status",
  "resolutionNote",
  "resolvedAt",
  "rating",
  "createdAt",
]);
function column(key) {
  if (!allowed.has(key)) throw Error("Unknown field");
  return '"' + key + '"';
}
function where(filter, args) {
  return (
    Object.entries(filter)
      .map(([key, value]) => {
        const field = column(key);
        if (value === null) return field + " is null";
        return field + "=$" + args.push(value);
      })
      .join(" AND ") || "true"
  );
}
async function insert(table, fields) {
  const entries = Object.entries(fields).filter(
    ([, value]) => value !== undefined,
  );
  const sql =
    "insert into hostel." +
    table +
    " (" +
    entries.map(([key]) => column(key)).join(",") +
    ") values (" +
    entries.map((_, i) => "$" + (i + 1)).join(",") +
    ") returning *";
  const [row] = await query(
    sql,
    entries.map(([, v]) => v),
  );
  return row;
}
async function find(table, filter) {
  const args = [];
  const [row] = await query(
    "select * from hostel." +
      table +
      " where " +
      where(filter, args) +
      " limit 1",
    args,
  );
  return row;
}
const profile = (row) => row && { ...row, id: row._id };
export const User = {
  async create(data) {
    if (Array.isArray(data))
      return Promise.all(data.map((item) => User.create(item)));
    return profile(await insert("users", data));
  },
  async findById(id) {
    return profile(await find("users", { _id: id }));
  },
  async byEmail(email) {
    return profile(await find("users", { email }));
  },
  async exists(filter) {
    return !!(await find("users", filter));
  },
  staff() {
    return query(
      'select _id,name,email,specialization,"hostelBlock" from hostel.users where role=$1 order by name',
      ["staff"],
    );
  },
};
export const Complaint = {
  create: (data) => insert("complaints", data),
  insertMany: (rows) => Promise.all(rows.map(Complaint.create)),
  findOne: (filter) => find("complaints", filter),
  findById: (id) => find("complaints", { _id: id }),
  async exists(filter) {
    return !!(await find("complaints", filter));
  },
  async findOneAndDelete(filter) {
    const args = [];
    return (
      await query(
        "delete from hostel.complaints where " +
          where(filter, args) +
          " returning *",
        args,
      )
    )[0];
  },
  async update(filter, patch) {
    const args = [];
    const sets = Object.entries(patch).map(
      ([key, value]) => column(key) + "=$" + args.push(value),
    );
    const { active, ...conditions } = filter;
    const sql =
      "update hostel.complaints set " +
      sets.join(",") +
      ',"updatedAt"=now() where ' +
      where(conditions, args) +
      (active ? " and status <> 'Fixed'" : "") +
      " returning *";
    return (await query(sql, args))[0];
  },
};
export async function pageOfComplaints(scope, filter, search, page, limit) {
  const args = [],
    scopeArgs = [];
  const scopeSql = where(scope, scopeArgs);
  let criteria = where({ ...scope, ...filter }, args);
  if (search) {
    const placeholder = "$" + args.push(search);
    criteria +=
      " and (strpos(lower(title),lower(" +
      placeholder +
      '))>0 or strpos(lower("roomNumber"),lower(' +
      placeholder +
      "))>0)";
  }
  const [items, [{ total }], groups] = await Promise.all([
    query(
      `select c.*,json_build_object('_id',u._id,'name',u.name) student,
 case when a._id is not null then json_build_object('_id',a._id,'name',a.name,'specialization',a.specialization) end "assignedTo"
 from (select * from hostel.complaints where ${criteria} order by "createdAt" desc,_id desc limit $${args.length + 1} offset $${args.length + 2}) c
 join hostel.users u on u._id=c.student left join hostel.users a on a._id=c."assignedTo"
 order by c."createdAt" desc,c._id desc`,
      [...args, limit, (page - 1) * limit],
    ),
    query(
      "select count(*)::int total from hostel.complaints where " + criteria,
      args,
    ),
    query(
      'select status,"hostelBlock",count(*)::int n from hostel.complaints where ' +
        scopeSql +
        ' group by status,"hostelBlock"',
      scopeArgs,
    ),
  ]);
  for (const item of items) delete item.imagePublicId;
  return {
    items,
    total,
    page,
    limit,
    counts: statuses.map((s) =>
      groups.reduce((n, r) => n + (r.status === s ? r.n : 0), 0),
    ),
    blocks: [...new Set(groups.map((r) => r.hostelBlock))].sort(),
  };
}
