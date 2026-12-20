import pg from "pg";

// Create no pool when DATABASE_URL is absent so the health endpoint can still respond.
export function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) return null;
  return new pg.Pool({ connectionString });
}

// Keep app identity and role transaction-local for row-level security policies.
export async function withAppContext(pool, userId, role, fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId ?? ""]);
    await client.query("SELECT set_config('app.role', $1, true)", [role ?? ""]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
