import { createRemoteJWKSet, jwtVerify } from "jose";
import { withAppContext } from "./db.js";

let jwks = null;
let jwksUrl = null;

function getJwks(url) {
  if (!jwks || jwksUrl !== url) {
    jwks = createRemoteJWKSet(new URL(url));
    jwksUrl = url;
  }
  return jwks;
}

export async function verifyToken(authorizationHeader) {
  const { NEON_AUTH_JWKS_URL: jwksUrl, NEON_AUTH_ISSUER: issuer, NEON_AUTH_AUDIENCE: audience } = process.env;
  if (!jwksUrl || !issuer || !audience || !authorizationHeader?.startsWith("Bearer ")) return null;

  try {
    const { payload } = await jwtVerify(authorizationHeader.slice(7), getJwks(jwksUrl), {
      issuer,
      audience,
    });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function loadRole(pool, userId) {
  return withAppContext(pool, userId, "", async (client) => {
    const result = await client.query(
      "SELECT role, status FROM users WHERE id = $1 AND deleted_at IS NULL",
      [userId]
    );
    const row = result.rows[0];
    if (!row || row.status !== "active") return null;
    return row.role;
  });
}

export function requireRoles(...allowed) {
  return (req, res, next) => {
    if (!req.auth || !allowed.includes(req.auth.role)) {
      return res.status(403).json({ error: "Not allowed for this role." });
    }
    next();
  };
}
