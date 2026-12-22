import "dotenv/config";
import pg from "pg";

// A small, reusable pool per warm function. Unnamed statements work with Supavisor transaction mode.
let db;
export function setTestDb(instance) {
  if (process.env.NODE_ENV !== "test") throw Error("Test database only");
  db = instance;
}
export async function query(sql, params = []) {
  if (!db) {
    if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
    db = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
      allowExitOnIdle: true,
    });
    db.on("error", (err) =>
      console.error("Idle database connection failed", err.code),
    );
  }
  return (await db.query(sql, params)).rows;
}
export async function close() {
  await db?.end();
}
