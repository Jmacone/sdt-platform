-- Apply after 0001_core_dev.sql.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE guardian_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_own_profile ON users
  USING (
    id::text = NULLIF(current_setting('app.user_id', true), '')
    OR NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  )
  WITH CHECK (
    id::text = NULLIF(current_setting('app.user_id', true), '')
    OR NULLIF(current_setting('app.role', true), '') IN ('admin')
  );

CREATE POLICY trips_rider_own ON trips FOR SELECT
  USING (
    rider_id::text = NULLIF(current_setting('app.user_id', true), '')
  );

CREATE POLICY trips_driver_own ON trips FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM drivers d
      WHERE d.id = trips.driver_id
        AND d.user_id::text = NULLIF(current_setting('app.user_id', true), '')
    )
  );

CREATE POLICY trips_dispatch ON trips
  USING (
    NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  )
  WITH CHECK (
    NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  );

CREATE POLICY drivers_role_access ON drivers
  USING (
    user_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  )
  WITH CHECK (
    NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  );

CREATE POLICY payments_role_access ON payments
  USING (
    payer_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR payee_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  )
  WITH CHECK (
    payer_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR payee_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  );

CREATE POLICY guardian_links_role_access ON guardian_links
  USING (
    minor_user_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR guardian_user_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  )
  WITH CHECK (
    minor_user_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR guardian_user_id::text = NULLIF(current_setting('app.user_id', true), '')
    OR NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
  );

CREATE POLICY messages_trip_access ON messages
  USING (
    EXISTS (
      SELECT 1
      FROM conversations c
      JOIN trips t ON t.id = c.trip_id
      WHERE c.id = messages.conversation_id
        AND (
          t.rider_id::text = NULLIF(current_setting('app.user_id', true), '')
          OR EXISTS (
            SELECT 1 FROM drivers d
            WHERE d.id = t.driver_id
              AND d.user_id::text = NULLIF(current_setting('app.user_id', true), '')
          )
          OR NULLIF(current_setting('app.role', true), '') IN ('admin', 'dispatcher')
        )
    )
  );

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sdt_ai_reader') THEN
    CREATE ROLE sdt_ai_reader NOLOGIN;
  END IF;
END $$;

REVOKE ALL ON users, trips, drivers, payments, messages, guardian_links,
  vehicles, documents, fare_rules, trip_events, trip_locations,
  commission_ledger, job_ads, job_applications, conversations,
  audit_log, platform_config, daily_trip_stats, daily_driver_stats
  FROM sdt_ai_reader;

GRANT SELECT ON v_ai_trip_summary, v_ai_driver_summary,
  v_ai_fare_history, v_ai_job_summary TO sdt_ai_reader;

REVOKE ALL ON users, trips, drivers, payments, messages, guardian_links,
  vehicles, documents, fare_rules, trip_events, trip_locations,
  commission_ledger, job_ads, job_applications, conversations,
  audit_log, platform_config, daily_trip_stats, daily_driver_stats
  FROM PUBLIC;

CREATE OR REPLACE FUNCTION rebuild_daily_stats() RETURNS void LANGUAGE sql AS $$
  TRUNCATE daily_trip_stats;
  INSERT INTO daily_trip_stats
  SELECT date_trunc('day', created_at)::date, count(*),
         count(*) FILTER (WHERE status = 'completed'),
         count(*) FILTER (WHERE status = 'cancelled'),
         percentile_cont(0.5) WITHIN GROUP (ORDER BY final_gyd),
         now()
  FROM trips GROUP BY 1;

  TRUNCATE daily_driver_stats;
  INSERT INTO daily_driver_stats
  SELECT md5(d.id::text), d.approval_status,
         CASE WHEN d.safety_score >= 80 THEN 'high'
              WHEN d.safety_score >= 65 THEN 'medium'
              ELSE 'low' END,
         count(t.id), now()
  FROM drivers d LEFT JOIN trips t ON t.driver_id = d.id
  GROUP BY d.id, d.approval_status, d.safety_score;
$$;
