import { createPool } from "./db.js";

export async function rebuildDailyStats(pool) {
  await pool.query("SELECT rebuild_daily_stats()");
}

if (process.argv[1]?.endsWith("/rebuild-stats.js")) {
  const pool = createPool();
  if (!pool) throw new Error("DATABASE_URL is required");
  rebuildDailyStats(pool).finally(() => pool.end());
}
