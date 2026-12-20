import express from "express";
import { createPool, withAppContext } from "./db.js";
import { safetyError, minorBookingError } from "./rules.js";
import { rebuildDailyStats } from "./rebuild-stats.js";

export function createApp(pool = createPool()) {
  const app = express();
  app.locals.pool = pool;
  app.disable("x-powered-by");
  app.use(express.json());

  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  function requirePool(req, res) {
    if (!pool) {
      res.status(503).json({ error: "Database is not configured." });
      return false;
    }
    return true;
  }

  app.get("/board", async (req, res) => {
    if (!requirePool(req, res)) return;
    const role = req.header("x-user-role");
    if (!["dispatcher", "admin"].includes(role)) {
      return res.status(403).json({ error: "dispatcher or admin role required" });
    }
    try {
      const result = await withAppContext(pool, req.header("x-user-id"), role, async (client) => {
        const trips = await client.query(
          "SELECT * FROM trips WHERE status IN ('requested','quoted') ORDER BY created_at"
        );
        const drivers = await client.query(
          "SELECT d.*, u.full_name, u.phone FROM drivers d JOIN users u ON u.id = d.user_id WHERE d.approval_status = 'approved' AND d.availability = 'available' AND d.collision_flag = 'none' AND d.safety_score >= 65"
        );
        return { trips: trips.rows, drivers: drivers.rows };
      });
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Unable to load dispatch board." });
    }
  });

  app.post("/dispatch/offers", async (req, res) => {
    if (!requirePool(req, res)) return;
    const role = req.header("x-user-role");
    if (!["dispatcher", "admin"].includes(role)) {
      return res.status(403).json({ error: "dispatcher or admin role required" });
    }
    try {
      const result = await withAppContext(pool, req.header("x-user-id"), role, async (client) => {
        const driverResult = await client.query("SELECT * FROM drivers WHERE id = $1", [req.body.driver_id]);
        if (driverResult.rows.length === 0) return { status: 404, body: { error: "Driver not found." } };
        const error = safetyError(driverResult.rows[0]);
        if (error) return { status: 422, body: { error } };

        if (req.body.minor_flag) {
          if (!req.body.trip_id || !req.body.guardian_phone) {
            return { status: 422, body: { error: "Minor trip requires guardian confirmation by phone." } };
          }
          if (!req.body.override_reason) {
            return { status: 422, body: { error: "Minor guardian override requires a logged reason." } };
          }
          const guardian = await client.query(
            `SELECT gl.guardian_user_id, gu.phone
             FROM trips t
             JOIN guardian_links gl ON gl.minor_user_id = t.rider_id
             JOIN users gu ON gu.id = gl.guardian_user_id
             WHERE t.id = $1 AND t.minor_flag = true
               AND gl.status = 'approved'`,
            [req.body.trip_id]
          );
          if (guardian.rows.length === 0 || guardian.rows[0].phone !== req.body.guardian_phone) {
            return { status: 422, body: { error: "Guardian could not be confirmed by phone." } };
          }
          await client.query(
            `INSERT INTO trip_events (trip_id, event, actor_id, detail)
             VALUES ($1, 'guardian_confirmed', $2, $3::jsonb)`,
            [req.body.trip_id, req.header("x-user-id"),
             JSON.stringify({ confirmed_by_phone: true, override_reason: req.body.override_reason })]
          );
        }
        return { status: 200, body: { offered: true } };
      });
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ error: "Unable to offer ride." });
    }
  });

  app.post("/bookings", async (req, res) => {
    if (!requirePool(req, res)) return;
    try {
      const result = await withAppContext(pool, req.header("x-user-id"), req.header("x-user-role"), async (client) => {
        const rider = await client.query("SELECT * FROM users WHERE id = $1", [req.body.rider_id]);
        if (rider.rows.length === 0) return { status: 404, body: { error: "Rider not found." } };

        const approvedGuardians = await client.query(
          "SELECT guardian_user_id FROM guardian_links WHERE minor_user_id = $1 AND status = 'approved'",
          [req.body.rider_id]
        );
        const error = minorBookingError(rider.rows[0], approvedGuardians.rows);
        if (error) return { status: 422, body: { error } };

        const minor = ["under_13", "13_17"].includes(rider.rows[0].age_band);
        const guardianId = minor ? approvedGuardians.rows[0].guardian_user_id : null;
        const insert = await client.query(
          `INSERT INTO trips (rider_id, status, pickup_text, dropoff_text, persons,
                              full_vehicle, eco_share, backhaul, minor_flag, booked_by_guardian_id)
           VALUES ($1, 'requested', $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING *`,
          [req.body.rider_id, req.body.pickup_text, req.body.dropoff_text,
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

  app.get("/fares", (_req, res) => {
    res.type("html").send(`<!doctype html><html><body>
      <main><h1>Fare proposals</h1>
      <form id="proposal"><input name="rule_key" placeholder="Rule key" required>
      <input name="value" type="number" min="0" step="0.01" required>
      <textarea name="note" placeholder="Reason"></textarea>
      <button>Propose fare change</button></form><script>
      proposal.onsubmit=async e=>{e.preventDefault();const d=new FormData(e.target);
      await fetch('/fares/proposals',{method:'POST',headers:{'content-type':'application/json','x-user-id':localStorage.userId||''},body:JSON.stringify({rule_key:d.get('rule_key'),value:Number(d.get('value')),note:d.get('note')})});e.target.reset();};
      </script></main></body></html>`);
  });

  app.post("/fares/proposals", async (req, res) => {
    if (!requirePool(req, res)) return;
    try {
      const result = await withAppContext(pool, req.header("x-user-id"), req.header("x-user-role"), async (client) => {
        const version = await client.query("SELECT COALESCE(MAX(version), 0) + 1 AS version FROM fare_rules");
        const insert = await client.query(
          `INSERT INTO fare_rules (version, rule_key, value, status, proposed_by, note)
           VALUES ($1, $2, $3, 'pending', $4, $5) RETURNING *`,
          [version.rows[0].version, req.body.rule_key, req.body.value,
           req.header("x-user-id"), req.body.note]
        );
        return insert.rows[0];
      });
      res.status(201).json(result);
    } catch {
      res.status(500).json({ error: "Unable to create fare proposal." });
    }
  });

  app.post("/fares/:id/approve", async (req, res) => {
    if (!requirePool(req, res)) return;
    const role = req.header("x-user-role");
    try {
      const result = await withAppContext(pool, req.header("x-user-id"), role, async (client) => {
        const owner = await client.query("SELECT value FROM platform_config WHERE key = 'owner_user_id'");
        if (!owner.rows[0]?.value) return { status: 409, body: { error: "Owner user ID is not configured." } };
        if (req.header("x-user-id") !== owner.rows[0].value) {
          return { status: 403, body: { error: "Only the owner can approve fare changes." } };
        }
        await client.query(
          "UPDATE fare_rules SET status = 'active', approved_by = $1, approved_at = now(), effective_from = now() WHERE id = $2",
          [req.header("x-user-id"), req.params.id]
        );
        return { status: 200, body: { active: true } };
      });
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ error: "Unable to approve fare proposal." });
    }
  });

  app.post("/trips/:id/quote", async (req, res) => {
    if (!requirePool(req, res)) return;
    try {
      const result = await withAppContext(pool, req.header("x-user-id"), req.header("x-user-role"), async (client) => {
        const fare = await client.query("SELECT COALESCE(MAX(version), 0) AS fare_version FROM fare_rules WHERE status = 'active'");
        const version = Number(fare.rows[0].fare_version);
        const update = await client.query(
          `UPDATE trips
           SET status = 'quoted', quote_gyd = $1, fare_version = $2, updated_at = now()
           WHERE id = $3 AND status = 'requested' AND fare_version IS NULL
           RETURNING *`,
          [req.body.quote_gyd, version, req.params.id]
        );
        if (update.rows.length === 0) {
          const existing = await client.query("SELECT * FROM trips WHERE id = $1", [req.params.id]);
          if (existing.rows.length === 0) return { status: 404, body: { error: "Trip not found." } };
          if (existing.rows[0].fare_version !== null) {
            return { status: 409, body: { error: "Trip was already quoted; fare version cannot be changed." } };
          }
          return { status: 409, body: { error: "Trip could not be quoted in its current state." } };
        }
        return { status: 200, body: update.rows[0] };
      });
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ error: "Unable to quote trip." });
    }
  });

  app.post("/admin/rebuild-stats", async (req, res) => {
    if (!requirePool(req, res)) return;
    if (req.header("x-user-role") !== "admin") {
      return res.status(403).json({ error: "admin role required" });
    }
    try {
      await rebuildDailyStats(pool);
      res.json({ rebuilt: true });
    } catch {
      res.status(500).json({ error: "Unable to rebuild summary tables." });
    }
  });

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
