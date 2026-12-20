import express from "express";
import { createPool, withAppContext } from "./db.js";
import { safetyError, minorBookingError, ALLOWED_FARE_KEYS } from "./rules.js";
import { verifyToken, loadRole, requireRoles } from "./auth.js";
import { rebuildDailyStats } from "./rebuild-stats.js";

export function createApp(pool = createPool()) {
  const app = express();
  app.locals.pool = pool;
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));

  // Only the listed front-end origins may call the API. Set ALLOWED_ORIGINS in the environment.
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:8080")
    .split(",").map((o) => o.trim()).filter(Boolean);
  app.use((req, res, next) => {
    const origin = req.header("origin");
    if (origin && allowedOrigins.includes(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
      res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
      res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    }
    if (req.method === "OPTIONS") return res.status(204).end();
    next();
  });

  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    next();
  });

  app.get("/health", (_req, res) => res.json({ ok: true }));

  // Every API route below needs a verified token and a role from the database.
  app.use(async (req, res, next) => {
    if (!pool) return res.status(503).json({ error: "Database is not configured." });
    try {
      const userId = await verifyToken(req.header("authorization"));
      if (!userId) return res.status(401).json({ error: "Sign in required." });
      const role = await loadRole(pool, userId);
      if (!role) return res.status(403).json({ error: "Account is not active." });
      req.auth = { userId, role };
      next();
    } catch {
      res.status(500).json({ error: "Unable to verify session." });
    }
  });

  const run = (req, fn) => withAppContext(pool, req.auth.userId, req.auth.role, fn);

  app.get("/board", requireRoles("dispatcher", "admin"), async (req, res) => {
    try {
      const result = await run(req, async (client) => {
        const trips = await client.query(
          "SELECT id, status, pickup_text, dropoff_text, persons, full_vehicle, eco_share, backhaul, minor_flag, created_at FROM trips WHERE status IN ('requested','quoted') ORDER BY created_at"
        );
        const drivers = await client.query(
          "SELECT d.id, d.safety_score, d.rating, u.full_name, u.phone FROM drivers d JOIN users u ON u.id = d.user_id WHERE d.approval_status = 'approved' AND d.availability = 'available' AND d.collision_flag = 'none' AND d.safety_score >= 65"
        );
        return { trips: trips.rows, drivers: drivers.rows };
      });
      res.json(result);
    } catch {
      res.status(500).json({ error: "Unable to load dispatch board." });
    }
  });

  // Riders book for themselves only. The rider is taken from the verified token, never from the body.
  app.post("/bookings", requireRoles("rider"), async (req, res) => {
    try {
      const result = await run(req, async (client) => {
        const rider = await client.query("SELECT id, age_band FROM users WHERE id = $1", [req.auth.userId]);
        if (rider.rows.length === 0) return { status: 404, body: { error: "Rider not found." } };

        const approvedGuardians = await client.query(
          "SELECT guardian_user_id FROM guardian_links WHERE minor_user_id = $1 AND status = 'approved'",
          [req.auth.userId]
        );
        const error = minorBookingError(rider.rows[0], approvedGuardians.rows);
        if (error) return { status: 422, body: { error } };

        const minor = ["under_13", "13_17"].includes(rider.rows[0].age_band);
        const guardianId = minor ? approvedGuardians.rows[0].guardian_user_id : null;
        const insert = await client.query(
          `INSERT INTO trips (rider_id, status, pickup_text, dropoff_text, persons,
                              full_vehicle, eco_share, backhaul, minor_flag, booked_by_guardian_id)
           VALUES ($1, 'requested', $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id, status, persons, full_vehicle, eco_share, backhaul, minor_flag, created_at`,
          [req.auth.userId, req.body.pickup_text ?? null, req.body.dropoff_text ?? null,
           req.body.persons ?? 1, req.body.full_vehicle ?? false,
           req.body.eco_share ?? false, req.body.backhaul ?? false, minor, guardianId]
        );
        return { status: 201, body: insert.rows[0] };
      });
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ error: "Unable to create booking." });
    }
  });

  // Dispatch offers are stored. A minor's trip needs phone confirmation from the approved guardian.
  app.post("/dispatch/offers", requireRoles("dispatcher", "admin"), async (req, res) => {
    try {
      const result = await run(req, async (client) => {
        const driverResult = await client.query("SELECT * FROM drivers WHERE id = $1", [req.body.driver_id]);
        if (driverResult.rows.length === 0) return { status: 404, body: { error: "Driver not found." } };
        const error = safetyError(driverResult.rows[0]);
        if (error) return { status: 422, body: { error } };

        const trip = await client.query("SELECT id, minor_flag FROM trips WHERE id = $1", [req.body.trip_id]);
        if (trip.rows.length === 0) return { status: 404, body: { error: "Trip not found." } };

        let guardianConfirmed = false;
        if (trip.rows[0].minor_flag) {
          if (!req.body.guardian_phone) {
            return { status: 422, body: { error: "Minor trip requires guardian confirmation by phone." } };
          }
          if (!req.body.override_reason) {
            return { status: 422, body: { error: "Minor trip requires a logged reason." } };
          }
          const guardian = await client.query(
            `SELECT gu.phone
             FROM guardian_links gl
             JOIN trips t ON t.rider_id = gl.minor_user_id
             JOIN users gu ON gu.id = gl.guardian_user_id
             WHERE t.id = $1 AND gl.status = 'approved'`,
            [req.body.trip_id]
          );
          if (guardian.rows.length === 0 || guardian.rows[0].phone !== req.body.guardian_phone) {
            return { status: 422, body: { error: "Guardian could not be confirmed by phone." } };
          }
          guardianConfirmed = true;
        }

        const offer = await client.query(
          `INSERT INTO dispatch_offers (trip_id, driver_id, offered_by, guardian_confirmed_by_phone, override_reason)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, trip_id, driver_id, status, created_at`,
          [req.body.trip_id, req.body.driver_id, req.auth.userId, guardianConfirmed,
           req.body.override_reason ?? null]
        );
        await client.query(
          "INSERT INTO trip_events (trip_id, event, actor_id, detail) VALUES ($1, 'offered', $2, $3::jsonb)",
          [req.body.trip_id, req.auth.userId, JSON.stringify({ offer_id: offer.rows[0].id })]
        );
        return { status: 201, body: offer.rows[0] };
      });
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ error: "Unable to offer ride." });
    }
  });

  // Fare proposals: admins propose. Each value is range-checked and the key must be on the allowlist.
  app.post("/fares/proposals", requireRoles("admin"), async (req, res) => {
    const { rule_key, value, note } = req.body ?? {};
    if (!ALLOWED_FARE_KEYS.includes(rule_key)) {
      return res.status(422).json({ error: "Unknown fare rule." });
    }
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      return res.status(422).json({ error: "Fare value must be a non-negative number." });
    }
    try {
      const result = await run(req, async (client) => {
        const version = await client.query("SELECT COALESCE(MAX(version), 0) + 1 AS version FROM fare_rules");
        const insert = await client.query(
          `INSERT INTO fare_rules (version, rule_key, value, status, proposed_by, note)
           VALUES ($1, $2, $3, 'pending', $4, $5)
           RETURNING id, version, rule_key, value, status, proposed_at`,
          [version.rows[0].version, rule_key, value, req.auth.userId, typeof note === "string" ? note.slice(0, 500) : null]
        );
        return insert.rows[0];
      });
      res.status(201).json(result);
    } catch {
      res.status(500).json({ error: "Unable to create fare proposal." });
    }
  });

  // Only the owner can activate a fare. The database trigger enforces this too.
  app.post("/fares/:id/approve", requireRoles("admin"), async (req, res) => {
    try {
      const result = await run(req, async (client) => {
        const owner = await client.query("SELECT value FROM platform_config WHERE key = 'owner_user_id'");
        if (!owner.rows[0]?.value) return { status: 409, body: { error: "Owner user ID is not configured." } };
        if (req.auth.userId !== owner.rows[0].value) {
          return { status: 403, body: { error: "Only the owner can approve fare changes." } };
        }
        const update = await client.query(
          `UPDATE fare_rules
           SET status = 'active', approved_by = $1, approved_at = now(), effective_from = now()
           WHERE id = $2 AND status = 'pending'
           RETURNING id, version, rule_key, value, status`,
          [req.auth.userId, req.params.id]
        );
        if (update.rows.length === 0) return { status: 404, body: { error: "No pending fare proposal found." } };
        return { status: 200, body: update.rows[0] };
      });
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ error: "Unable to approve fare proposal." });
    }
  });

  app.post("/trips/:id/quote", requireRoles("dispatcher", "admin"), async (req, res) => {
    const quote = req.body?.quote_gyd;
    if (!Number.isInteger(quote) || quote < 0) {
      return res.status(422).json({ error: "Quote must be a whole number of GYD." });
    }
    try {
      const result = await run(req, async (client) => {
        const fare = await client.query("SELECT COALESCE(MAX(version), 0) AS fare_version FROM fare_rules WHERE status = 'active'");
        const update = await client.query(
          `UPDATE trips
           SET status = 'quoted', quote_gyd = $1, fare_version = $2, updated_at = now()
           WHERE id = $3 AND status = 'requested' AND fare_version IS NULL
           RETURNING id, status, quote_gyd, fare_version`,
          [quote, Number(fare.rows[0].fare_version), req.params.id]
        );
        if (update.rows.length === 0) {
          return { status: 409, body: { error: "Trip cannot be quoted in its current state." } };
        }
        return { status: 200, body: update.rows[0] };
      });
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ error: "Unable to quote trip." });
    }
  });

  app.post("/admin/rebuild-stats", requireRoles("admin"), async (req, res) => {
    try {
      await rebuildDailyStats(pool);
      res.json({ rebuilt: true });
    } catch {
      res.status(500).json({ error: "Unable to rebuild summary tables." });
    }
  });

  app.use((_req, res) => res.status(404).json({ error: "Not found." }));

  return app;
}

if (process.argv[1] && process.argv[1].endsWith("/server.js")) {
  const port = Number(process.env.PORT || 3000);
  const app = createApp();
  app.listen(port);
  if (process.env.ENABLE_NIGHTLY_REBUILD === "true" && app.locals.pool) {
    const day = 24 * 60 * 60 * 1000;
    setInterval(
      () => rebuildDailyStats(app.locals.pool).catch(() => console.error("Nightly summary rebuild failed")),
      day
    );
  }
}
