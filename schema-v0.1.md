# SDT Platform Schema v0.1 (Neon, PostgreSQL)

Status: CONFIRMED design, owner-approved. Ready for developer build. No tables are created until the owner approves the migration.
Source of truth: Neon. Base44 removed. Mautic uses its own MySQL database.

## 1. Conventions

- Every table has `id uuid`, `created_at`, `updated_at`.
- Money is stored as integer GYD (no decimals). Distances in metres. Times in UTC.
- Personal fields are marked **[PII]**. They are excluded from every AI-facing view.
- Deletes are soft (`deleted_at`) for people, trips, and payments.

## 2. Users, roles, and age

```
users            id, role (rider|driver|job_seeker|employer|game_player|admin|dispatcher),
                 full_name [PII], phone [PII], email [PII], age_band (under_13|13_17|18_plus),
                 status (active|suspended), created_at
guardian_links   id, minor_user_id -> users, guardian_user_id -> users,
                 status (pending|approved|revoked), approved_by, approved_at
```

Rules:
- `age_band = 13_17` or `under_13`: the account can't book a ride until a `guardian_links` row is `approved`.
- Guardian approval is recorded by dispatch after a phone check (owner decision, accepted).
- Roles are assigned only by an admin. Never self-assigned.

## 3. Drivers, vehicles, documents

```
drivers          id, user_id -> users, approval_status (pending|approved|rejected|suspended),
                 availability (available|offline|on_trip), safety_score (0-100, default 80),
                 collision_flag (none|critical), rating, eco_score
vehicles         id, driver_id, make, model, year, seats, plate [PII-adjacent], mode (car|van|motorbike|scooter)
documents        id, owner_type (driver|vehicle), owner_id, doc_type (licence|registration|insurance|inspection),
                 expires_on, status (pending|approved|rejected|expired), reviewed_by, reviewed_at
```

Rules:
- A driver is `available` only if `approval_status = approved`, every required document is approved and unexpired, and `collision_flag = none`.
- **Safety gate (new, required):** a driver is never offered a ride when `collision_flag = critical` or `safety_score < 65`. This is enforced in the database with a CHECK constraint and in dispatch code, with a test.

## 4. Fares (versioned, owner approval only)

```
fare_rules       id, version (int), status (draft|pending|active|retired),
                 rule_key (short_drop_gyd|base_gyd|per_mile_gyd|after_midnight_mult|sunday_mult|both_mult|
                           eco_share_discount|backhaul_discount|pickup_grace_min|pickup_wait_per_min|
                           car_idle_sec|car_idle_hot_sec|moto_idle_sec|commission_rate|quest_bonus_gyd|brl_per_gyd),
                 value numeric, proposed_by, proposed_at, approved_by, approved_at, effective_from,
                 note
fare_versions    id, version (int), activated_at, activated_by
```

Rules:
- Only the owner can approve (`approved_by` must equal the owner's user id). The approval must be a separate action from the proposal.
- A fare change is never applied to a trip that has already been quoted. Each quote stores the `fare_versions.version` it used.
- `brl_per_gyd` is stored with its date and labelled approximate.
- `commission_rate` is stored, but the settlement destination is not, until counsel reviews the MMG routing.

## 5. Trips and dispatch

```
trips            id, rider_id -> users, driver_id -> drivers, status (requested|quoted|accepted|assigned|
                 started|completed|cancelled), pickup [PII-adjacent], dropoff [PII-adjacent],
                 persons (1-4), full_vehicle bool, eco_share bool, backhaul bool,
                 quote_gyd, fare_version, final_gyd, booked_by_guardian_id, minor_flag bool,
                 cancelled_reason
trip_events      id, trip_id, event (state change), actor_id, at, detail jsonb
trip_locations   id, trip_id, lat, lng, at   -- retained 30 days, then aggregated
```

Rules:
- `minor_flag = true` requires `booked_by_guardian_id` to be set and its guardian link to be approved, or the trip can't leave `requested`.
- Dual completion: a trip completes only when driver and rider both confirm. Commission is charged only on `accepted, completed, both cleared`.
- Every state change writes a `trip_events` row.

## 6. Payments and settlement (no custody)

```
payments         id, trip_id, payer_id, payee_id, method (cash|mmg|bank|pix|card),
                 amount_gyd, status (reported|confirmed|disputed), confirmed_by, confirmed_at
commission_ledger id, trip_id, driver_id, amount_gyd, status (due|paid|waived), paid_at
```

Rules:
- Riders pay drivers directly. `payments` records what was reported and confirmed. SDT does not hold funds.
- Commission is tracked as a ledger item. How it is collected stays **blocked** until counsel reviews the MMG routing.

## 7. Job board (basic, later release)

```
job_ads          id, employer_id, title, description, location, pay_gyd_min, pay_gyd_max,
                 min_age (18 default), status (draft|published|closed)
job_applications id, job_ad_id, applicant_id, status (applied|shortlisted|rejected|hired), created_at
```

Rules: a job with `min_age` above the applicant's `age_band` is hidden from that applicant.

## 8. Messages (trip-scoped only)

```
conversations    id, trip_id (nullable), kind (trip|application), created_at
messages         id, conversation_id, sender_id, body, created_at, flagged bool
```

Rules: messages are allowed only inside a live trip or application. A minor's conversation with a driver is not allowed. Messages are kept for safety review.

## 9. Audit log (all writes to money, roles, fares, and safety)

```
audit_log        id, actor_id, action, entity, entity_id, before jsonb, after jsonb, at
```

Written by the database trigger, not the application, so it can't be skipped.

## 10. AI reader: reporting views only

The AI reads only these views. It has no write access and no access to base tables.

```
v_ai_trip_summary   -- per day: trips, completed, cancelled, median fare_gyd, zones (no names, no pickup/dropoff)
v_ai_driver_summary -- per driver ID: approval_status, safety band (not score), trip count (no name, phone, plate)
v_ai_fare_history   -- fare_rules and versions only (no user ids)
v_ai_job_summary    -- counts by status and location
```

Rules:
- No `[PII]` columns, no phone, email, licence number, or precise location in any view.
- Driver identifiers are hashed IDs.
- Views are created with `security_invoker` and reviewed on every schema change.

## 11. Summary tables (free-tier bandwidth)

```
daily_trip_stats    -- rebuilt nightly from trips and trip_events
daily_driver_stats  -- rebuilt nightly
```

Dashboards and the AI view read these tables, not the live trip tables, which keeps compute and bandwidth low.

## 12. Developer tasks (this schema)

1. Remove the Base44 adapter from dispatch code. Point the board at Neon tables.
2. Add the safety-gate CHECK constraint and dispatch test (score under 65 or critical collision blocks assignment).
3. Add the minor and guardian rule to booking and dispatch, with a test for a minor booking with no approved guardian.
4. Build `fare_rules` and the owner-only approval action, with the audit trigger.
5. Create the four `v_ai_*` views and confirm no PII column is exposed.
6. Set up the nightly job for `daily_*` tables.
7. Test a full cycle on Neon's `dev` branch before any change reaches `main`.

## 13. Open items

- Auth provider (Supabase Auth or Neon Auth) is still open. This schema works with either.
- MMG commission routing: blocked until counsel review.
- Confirm Neon free-tier limits (compute hours, storage, transfer) before go-live.
