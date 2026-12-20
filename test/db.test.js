import test from "node:test";
import assert from "node:assert/strict";
import { withAppContext } from "../src/db.js";

function mockPool() {
  const calls = [];
  let released = false;
  return {
    calls,
    get released() { return released; },
    async connect() {
      return {
        async query(sql, values) {
          calls.push({ sql, values });
          return { rows: [] };
        },
        release() { released = true; },
      };
    },
  };
}

test("app context keeps RLS settings in one transaction", async () => {
  const pool = mockPool();
  const result = await withAppContext(pool, "user-1", "rider", async (client) => {
    await client.query("SELECT 1");
    return "done";
  });

  assert.equal(result, "done");
  assert.deepEqual(pool.calls.map(({ sql }) => sql), [
    "BEGIN",
    "SELECT set_config('app.user_id', $1, true)",
    "SELECT set_config('app.role', $1, true)",
    "SELECT 1",
    "COMMIT",
  ]);
  assert.equal(pool.released, true);
});

test("app context rolls back when a request query fails", async () => {
  const pool = mockPool();
  await assert.rejects(
    withAppContext(pool, "user-1", "rider", async () => {
      throw new Error("query failed");
    }),
    /query failed/
  );
  assert.equal(pool.calls.at(-1).sql, "ROLLBACK");
  assert.equal(pool.released, true);
});
