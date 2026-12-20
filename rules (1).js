// Business rules. Pure functions with no database access, so they can be tested directly.

// Must match the fare_rule_key_allowed constraint in migration 0003.
export const ALLOWED_FARE_KEYS = [
  "short_drop_gyd", "base_gyd", "per_mile_gyd", "after_midnight_mult", "sunday_mult", "both_mult",
  "eco_share_discount", "backhaul_discount", "pickup_grace_min", "pickup_wait_per_min",
  "car_idle_sec", "car_idle_hot_sec", "moto_idle_sec", "commission_rate", "quest_bonus_gyd", "brl_per_gyd",
];

// A driver can be offered a ride only when all of these hold.
export function safetyError(driver) {
  if (driver.collision_flag === "critical") {
    return "Driver cannot be offered a ride: critical collision flag.";
  }
  if (Number(driver.safety_score) < 65) {
    return "Driver cannot be offered a ride: safety score is below 65.";
  }
  if (driver.approval_status !== "approved") {
    return "Driver cannot be offered a ride: approval is required.";
  }
  if (driver.availability !== "available") {
    return "Driver cannot be offered a ride: driver is not available.";
  }
  return null;
}

// Riders under 18 need an approved guardian before they can book.
export function minorBookingError(rider, approvedGuardians) {
  if (rider.age_band !== "under_13" && rider.age_band !== "13_17") return null;
  if (!approvedGuardians || approvedGuardians.length === 0) {
    return "Minor booking rejected: an approved guardian is required.";
  }
  return null;
}
