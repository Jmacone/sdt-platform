import pg from "pg";

export function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) return null;
  return new pg.Pool({ connectionString });
}

export async function withAppContext(pool, userId, role, fn) {
  const client = await pool.connect();
  try {
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId ?? ""]);
    await client.query("SELECT set_config('app.role', $1, true)", [role ?? ""]);
    return await fn(client);
  } finally {
    client.release();
  }
}
