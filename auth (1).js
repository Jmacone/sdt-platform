import { createRemoteJWKSet, jwtVerify } from "jose";

// Identity is taken only from a verified Neon Auth token. Request headers are never trusted.
// Required environment variables:
//   NEON_AUTH_JWKS_URL  - the JWKS endpoint for the Neon Auth project
//   NEON_AUTH_ISSUER    - the expected token issuer
//   NEON_AUTH_AUDIENCE  - the expected token audience

let jwks = null;
function getJwks() {
  if (!jwks && process.env.NEON_AUTH_JWKS_URL) {
    jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
  }
  return jwks;
}

export async function verifyToken(authorizationHeader) {
  const keys = getJwks();
  if (!keys || !authorizationHeader?.startsWith("Bearer ")) return null;
  try {
    const { payload } = await jwtVerify(authorizationHeader.slice(7), keys, {
      issuer: process.env.NEON_AUTH_ISSUER,
      audience: process.env.NEON_AUTH_AUDIENCE,
    });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

// The role is read from the users table, not from the token, so an admin
// can change a role in one place and it takes effect immediately.
export async function loadRole(pool, userId) {
  const client = await pool.connect();
  try {
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    await client.query("SELECT set_config('app.role', '', true)", []);
    const result = await client.query(
      "SELECT role, status FROM users WHERE id = $1 AND deleted_at IS NULL",
      [userId]
    );
    const row = result.rows[0];
    if (!row || row.status !== "active") return null;
    return row.role;
  } finally {
    client.release();
  }
}

export function requireRoles(...allowed) {
  return (req, res, next) => {
    if (!req.auth || !allowed.includes(req.auth.role)) {
      return res.status(403).json({ error: "Not allowed for this role." });
    }
    next();
  };
}
