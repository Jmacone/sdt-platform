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

export function minorBookingError(rider, approvedGuardians) {
  if (rider.age_band !== "under_13" && rider.age_band !== "13_17") return null;
  if (!approvedGuardians || approvedGuardians.length === 0) {
    return "Minor booking rejected: an approved guardian is required.";
  }
  return null;
}
