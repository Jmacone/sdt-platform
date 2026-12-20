-- 0003_review_fixes.sql
-- Fixes from the PR #2 review. Apply after 0001 and 0002.

-- B4: AI views must run with owner rights so the reader can query them.
-- They contain no personal columns, so owner rights are safe here.
DROP VIEW IF EXISTS v_ai_trip_summary;
DROP VIEW IF EXISTS v_ai_driver_summary;
DROP VIEW IF EXISTS v_ai_fare_history;
DROP VIEW IF EXISTS v_ai_job_summary;

CREATE VIEW v_ai_trip_summary AS
  SELECT date_trunc('day', created_at)::date AS day,
         count(*) AS trips,
         count(*) FILTER (WHERE status = 'completed') AS completed,
         count(*) FILTER (WHERE status = 'cancelled') AS cancelled,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY final_gyd) AS median_fare_gyd
  FROM trips GROUP BY 1;

CREATE VIEW v_ai_driver_summary AS
  SELECT md5(d.id::text) AS driver_ref, d.approval_status,
         CASE WHEN d.safety_score >= 80 THEN 'high'
              WHEN d.safety_score >= 65 THEN 'medium'
              ELSE 'low' END AS safety_band,
         count(t.id) AS trips
  FROM drivers d LEFT JOIN trips t ON t.driver_id = d.id
  GROUP BY d.id, d.approval_status, d.safety_score;

CREATE VIEW v_ai_fare_history AS
  SELECT version, rule_key, value, status, effective_from FROM fare_rules;

CREATE VIEW v_ai_job_summary AS
  SELECT status, location, count(*) AS jobs FROM job_ads GROUP BY status, location;

GRANT SELECT ON v_ai_trip_summary, v_ai_driver_summary,
  v_ai_fare_history, v_ai_job_summary TO sdt_ai_reader;

-- N1: fare values cannot be negative, and only known rule keys can be proposed.
ALTER TABLE fare_rules ADD CONSTRAINT fare_value_nonneg CHECK (value >= 0);
ALTER TABLE fare_rules ADD CONSTRAINT fare_rule_key_allowed CHECK (rule_key IN (
  'short_drop_gyd','base_gyd','per_mile_gyd','after_midnight_mult','sunday_mult','both_mult',
  'eco_share_discount','backhaul_discount','pickup_grace_min','pickup_wait_per_min',
  'car_idle_sec','car_idle_hot_sec','moto_idle_sec','commission_rate','quest_bonus_gyd','brl_per_gyd'
));

-- B5: dispatch offers are stored, not just reported.
CREATE TABLE dispatch_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id),
  driver_id uuid NOT NULL REFERENCES drivers(id),
  offered_by uuid NOT NULL REFERENCES users(id),
  guardian_confirmed_by_phone boolean NOT NULL DEFAULT false,
  override_reason text,
  status text NOT NULL DEFAULT 'offered' CHECK (status IN ('offered','accepted','declined','expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE dispatch_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY dispatch_offers_dispatch ON dispatch_offers
  USING (current_setting('app.role', true) IN ('admin', 'dispatcher'))
  WITH CHECK (current_setting('app.role', true) IN ('admin', 'dispatcher'));

REVOKE ALL ON dispatch_offers FROM PUBLIC;
REVOKE ALL ON dispatch_offers FROM sdt_ai_reader;

-- RLS on the owner-approval path: fare rules are readable by admins only.
ALTER TABLE fare_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY fare_rules_admin ON fare_rules
  USING (current_setting('app.role', true) = 'admin')
  WITH CHECK (current_setting('app.role', true) = 'admin');
