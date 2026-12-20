-- 0001_core_dev.sql
-- Applied to Neon project raspy-wave-96126553, branch br-patient-meadow-bdadu61b (dev) on 19-20 Dec 2026.
-- Not applied to main. Review before promoting.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('rider','driver','job_seeker','employer','game_player','admin','dispatcher')),
  full_name text NOT NULL,
  phone text,
  email text,
  age_band text NOT NULL CHECK (age_band IN ('under_13','13_17','18_plus')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE guardian_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  minor_user_id uuid NOT NULL REFERENCES users(id),
  guardian_user_id uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','revoked')),
  approved_by uuid REFERENCES users(id),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (minor_user_id <> guardian_user_id)
);

-- Safety gate: a driver can be available only if approved, not critically flagged, and score >= 65.
CREATE TABLE drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id),
  approval_status text NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending','approved','rejected','suspended')),
  availability text NOT NULL DEFAULT 'offline' CHECK (availability IN ('available','offline','on_trip')),
  safety_score integer NOT NULL DEFAULT 80 CHECK (safety_score BETWEEN 0 AND 100),
  collision_flag text NOT NULL DEFAULT 'none' CHECK (collision_flag IN ('none','critical')),
  rating numeric(3,2),
  eco_score integer CHECK (eco_score BETWEEN 0 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (availability <> 'available' OR (approval_status = 'approved' AND collision_flag = 'none' AND safety_score >= 65))
);

CREATE TABLE vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES drivers(id),
  make text, model text, year integer,
  seats integer CHECK (seats BETWEEN 1 AND 20),
  plate text,
  mode text NOT NULL CHECK (mode IN ('car','van','motorbike','scooter')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type text NOT NULL CHECK (owner_type IN ('driver','vehicle')),
  owner_id uuid NOT NULL,
  doc_type text NOT NULL CHECK (doc_type IN ('licence','registration','insurance','inspection')),
  expires_on date,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE fare_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version integer NOT NULL,
  rule_key text NOT NULL,
  value numeric NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','active','retired')),
  proposed_by uuid REFERENCES users(id),
  proposed_at timestamptz NOT NULL DEFAULT now(),
  approved_by uuid REFERENCES users(id),
  approved_at timestamptz,
  effective_from timestamptz,
  note text,
  CHECK (status <> 'active' OR approved_by IS NOT NULL),
  UNIQUE (version, rule_key)
);

-- Minor rule: a trip flagged as minor must have a guardian attached.
-- Eco-share cannot combine with a full-vehicle booking.
CREATE TABLE trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL REFERENCES users(id),
  driver_id uuid REFERENCES drivers(id),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','quoted','accepted','assigned','started','completed','cancelled')),
  pickup_text text,
  dropoff_text text,
  persons integer NOT NULL DEFAULT 1 CHECK (persons BETWEEN 1 AND 4),
  full_vehicle boolean NOT NULL DEFAULT false,
  eco_share boolean NOT NULL DEFAULT false,
  backhaul boolean NOT NULL DEFAULT false,
  quote_gyd integer CHECK (quote_gyd >= 0),
  fare_version integer,
  final_gyd integer CHECK (final_gyd >= 0),
  minor_flag boolean NOT NULL DEFAULT false,
  booked_by_guardian_id uuid REFERENCES users(id),
  cancelled_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT minor_flag OR booked_by_guardian_id IS NOT NULL),
  CHECK (status NOT IN ('accepted','assigned','started','completed') OR driver_id IS NOT NULL),
  CHECK (eco_share = false OR full_vehicle = false)
);

CREATE TABLE trip_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id),
  event text NOT NULL,
  actor_id uuid REFERENCES users(id),
  at timestamptz NOT NULL DEFAULT now(),
  detail jsonb
);

CREATE TABLE trip_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id),
  payer_id uuid NOT NULL REFERENCES users(id),
  payee_id uuid NOT NULL REFERENCES users(id),
  method text NOT NULL CHECK (method IN ('cash','mmg','bank','pix','card')),
  amount_gyd integer NOT NULL CHECK (amount_gyd >= 0),
  status text NOT NULL DEFAULT 'reported' CHECK (status IN ('reported','confirmed','disputed')),
  confirmed_by uuid REFERENCES users(id),
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE commission_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES trips(id),
  driver_id uuid NOT NULL REFERENCES drivers(id),
  amount_gyd integer NOT NULL CHECK (amount_gyd >= 0),
  status text NOT NULL DEFAULT 'due' CHECK (status IN ('due','paid','waived')),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE job_ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id uuid NOT NULL REFERENCES users(id),
  title text NOT NULL,
  description text,
  location text,
  pay_gyd_min integer,
  pay_gyd_max integer,
  min_age integer NOT NULL DEFAULT 18,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE job_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_ad_id uuid NOT NULL REFERENCES job_ads(id),
  applicant_id uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'applied' CHECK (status IN ('applied','shortlisted','rejected','hired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_ad_id, applicant_id)
);

CREATE TABLE conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid REFERENCES trips(id),
  job_application_id uuid REFERENCES job_applications(id),
  kind text NOT NULL CHECK (kind IN ('trip','application')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'trip' AND trip_id IS NOT NULL) OR (kind = 'application' AND job_application_id IS NOT NULL))
);

CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES conversations(id),
  sender_id uuid NOT NULL REFERENCES users(id),
  body text NOT NULL,
  flagged boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  before jsonb,
  after jsonb,
  at timestamptz NOT NULL DEFAULT now()
);

-- Owner-only fare approval. Owner id must be set before any fare can be activated.
CREATE TABLE platform_config (key text PRIMARY KEY, value text);
INSERT INTO platform_config (key, value) VALUES ('owner_user_id', NULL);

CREATE OR REPLACE FUNCTION audit_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO audit_log (actor_id, action, entity, entity_id, before, after)
  VALUES (
    NULLIF(current_setting('app.user_id', true), '')::uuid,
    TG_OP, TG_TABLE_NAME, COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) END
  );
  RETURN COALESCE(NEW, OLD);
END $$;

CREATE TRIGGER audit_fare_rules AFTER INSERT OR UPDATE OR DELETE ON fare_rules FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER audit_guardian_links AFTER INSERT OR UPDATE OR DELETE ON guardian_links FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER audit_drivers AFTER INSERT OR UPDATE OR DELETE ON drivers FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER audit_users AFTER INSERT OR UPDATE OR DELETE ON users FOR EACH ROW EXECUTE FUNCTION audit_row();
CREATE TRIGGER audit_trips AFTER UPDATE OR DELETE ON trips FOR EACH ROW EXECUTE FUNCTION audit_row();

CREATE OR REPLACE FUNCTION enforce_owner_fare_approval() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner_id text;
BEGIN
  IF NEW.status = 'active' THEN
    SELECT value INTO owner_id FROM platform_config WHERE key = 'owner_user_id';
    IF owner_id IS NULL THEN
      RAISE EXCEPTION 'owner_user_id not set in platform_config; fares cannot be activated';
    END IF;
    IF NEW.approved_by::text IS DISTINCT FROM owner_id THEN
      RAISE EXCEPTION 'only the owner can approve fare changes';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER fare_owner_approval BEFORE INSERT OR UPDATE ON fare_rules FOR EACH ROW EXECUTE FUNCTION enforce_owner_fare_approval();

-- AI reader: reporting views only. No personal columns, hashed driver references, security_invoker.
CREATE VIEW v_ai_trip_summary WITH (security_invoker = true) AS
  SELECT date_trunc('day', created_at)::date AS day,
         count(*) AS trips,
         count(*) FILTER (WHERE status = 'completed') AS completed,
         count(*) FILTER (WHERE status = 'cancelled') AS cancelled,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY final_gyd) AS median_fare_gyd
  FROM trips GROUP BY 1;

CREATE VIEW v_ai_driver_summary WITH (security_invoker = true) AS
  SELECT md5(d.id::text) AS driver_ref, d.approval_status,
         CASE WHEN d.safety_score >= 80 THEN 'high' WHEN d.safety_score >= 65 THEN 'medium' ELSE 'low' END AS safety_band,
         count(t.id) AS trips
  FROM drivers d LEFT JOIN trips t ON t.driver_id = d.id
  GROUP BY d.id, d.approval_status, d.safety_score;

CREATE VIEW v_ai_fare_history WITH (security_invoker = true) AS
  SELECT version, rule_key, value, status, effective_from FROM fare_rules;

CREATE VIEW v_ai_job_summary WITH (security_invoker = true) AS
  SELECT status, location, count(*) AS jobs FROM job_ads GROUP BY status, location;

-- Summary tables for dashboards and the AI view (rebuilt by a scheduled job; job not yet scheduled).
CREATE TABLE daily_trip_stats (
  day date PRIMARY KEY,
  trips integer NOT NULL,
  completed integer NOT NULL,
  cancelled integer NOT NULL,
  median_fare_gyd numeric,
  refreshed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE daily_driver_stats (
  driver_ref text PRIMARY KEY,
  approval_status text NOT NULL,
  safety_band text NOT NULL,
  trips integer NOT NULL,
  refreshed_at timestamptz NOT NULL DEFAULT now()
);
