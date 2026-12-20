import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/server.js";

async function withServer(run) {
  const app = createApp({ connect: async () => { throw new Error("Authentication should reject before database access."); } });
  const server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  try {
    const port = server.address().port;
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test("API requests without a token are refused", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/board`);
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  });
});

test("forged identity headers are ignored", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/board`, {
      headers: { "x-user-role": "admin", "x-user-id": "owner-id" }
    });
    assert.equal(response.status, 401);
  });
});
