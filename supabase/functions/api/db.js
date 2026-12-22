import postgres from "npm:postgres@3.4.7";
const sql = postgres(Deno.env.get("SUPABASE_DB_URL"), {
  prepare: false,
  max: 2,
  idle_timeout: 15,
  connect_timeout: 8,
});
export async function sessionKey() {
  const [row] =
    await sql`select value from hostel.settings where key='session'`;
  return row.value;
}
export function query(statement, params = []) {
  return sql.begin(async (tx) => {
    await tx.unsafe("set local role hostel_runtime");
    return tx.unsafe(statement, params);
  });
}
