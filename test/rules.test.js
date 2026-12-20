import test from "node:test";
import assert from "node:assert/strict";
import { ALLOWED_FARE_KEYS, minorBookingError, safetyError } from "../src/rules.js";

test("score 64 is not offered", () => {
  assert.match(safetyError({ collision_flag: "none", safety_score: 64, approval_status: "approved", availability: "available" }), /below 65/);
});

test("critical collision flag is not offered", () => {
  assert.match(safetyError({ collision_flag: "critical", safety_score: 80, approval_status: "approved", availability: "available" }), /critical/);
});

test("score 65 with no collision flag is eligible", () => {
  assert.equal(safetyError({ collision_flag: "none", safety_score: 65, approval_status: "approved", availability: "available" }), null);
});

test("minor without guardian is rejected", () => {
  assert.match(minorBookingError({ age_band: "13_17" }, []), /approved guardian/);
});

test("minor with guardian is accepted", () => {
  assert.equal(minorBookingError({ age_band: "under_13" }, [{ guardian_user_id: "guardian-id" }]), null);
});

test("fare rule allowlist contains the supported keys", () => {
  assert.equal(ALLOWED_FARE_KEYS.length, 16);
  assert.ok(ALLOWED_FARE_KEYS.includes("base_gyd"));
  assert.ok(!ALLOWED_FARE_KEYS.includes("unapproved_rule"));
});
