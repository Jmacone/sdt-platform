import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/server.js";

function mockPool() {
  return {
    async connect() {
      return {
        async query(sql) {
          if (sql.includes("FROM trips")) return { rows: [{ id: "trip-1", status: "requested" }] };
          if (sql.includes("FROM drivers")) {
            return { rows: [{ id: "driver-1", approval_status: "approved", availability: "available", safety_score: 80, collision_flag: "none" }] };
          }
          return { rows: [] };
        },
        release() {}
      };
    }
  };
}

test("dispatcher board uses Neon pool and disables caching", async () => {
  const app = createApp(mockPool());
  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  try {
    const port = server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}/board`, {
      headers: { "x-user-role": "dispatcher", "x-user-id": "dispatcher-1" }
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.equal(body.trips[0].id, "trip-1");
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
