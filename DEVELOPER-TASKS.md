# Developer Tasks: SDT Platform (Neon dev branch)

Status: APPROVED by owner. Work on branch `schema-0001-core-dev`. Nothing merges to `main` without owner review.
Database: Neon project `raspy-wave-96126553`, branch `dev` (`br-patient-meadow-bdadu61b`).
Schema: `migrations/0001_core_dev.sql` (already applied to `dev`).

## Rules for every task
- No credentials in code, comments, tests, or commits. Use environment variables only.
- Every change goes through a pull request with at least one review.
- Each task has a test. A task is not done until its test passes on `dev`.
- Personal data (names, phone numbers, emails, licence numbers, precise locations) never goes into logs, prompts, or AI-facing views.

## Task 1: Remove Base44 from dispatch
- Delete the Base44 adapter (`base44.js`) and every import of it.
- Point the dispatcher board (`GET /board`) at Neon tables: `trips`, `drivers`, `users`.
- Keep the role check (`dispatcher` or `admin` only) and the `no-store` cache header.
- Test: the board returns open trips and approved, available drivers from Neon. Base44 is not referenced anywhere in the repository.

## Task 2: Safety gate
- A driver is never offered a ride when `collision_flag = 'critical'` or `safety_score < 65`.
- The database already enforces this with a CHECK constraint on `drivers`. Dispatch code must also check it before offering a ride, so the error is clear to the dispatcher.
- Test: a driver with score 64 is not offered a ride. A driver with a critical flag is not offered a ride. A driver at score 65 with no flag can be offered a ride.

## Task 3: Minor and guardian rule
- A rider with `age_band` of `under_13` or `13_17` cannot book a ride unless an `approved` row exists in `guardian_links` for that rider.
- The booking sets `minor_flag = true` and `booked_by_guardian_id`. The database CHECK constraint rejects a minor trip with no guardian.
- Dispatch shows a "minor, guardian required" flag, and it cannot override the flag without a logged reason.
- Dispatch confirms the guardian by phone before a minor's trip is offered (owner decision, accepted).
- Test: a minor booking with no approved guardian is rejected. A minor booking with an approved guardian succeeds and sets `minor_flag`.

## Task 4: Fare rules and owner-only approval
- Build a screen and API for proposing fare changes. Proposals are saved as `status = 'pending'`.
- Only the owner can approve. The database trigger `fare_owner_approval` enforces this. The owner's user ID must be stored in `platform_config` (key `owner_user_id`) before any fare can be activated.
- Every quote stores the `fare_version` it used.
- Test: a proposal cannot become `active` without the owner's approval. A quote records its fare version. A change never alters a trip that was already quoted.

## Task 5: AI reporting views
- The AI reader connects only to `v_ai_trip_summary`, `v_ai_driver_summary`, `v_ai_fare_history`, and `v_ai_job_summary`.
- It has no write access and no access to base tables.
- Test: the views return no personal columns. Driver references are hashed. The AI role cannot select from `users`, `trips`, or `drivers` directly.

## Task 6: Summary tables job
- Rebuild `daily_trip_stats` and `daily_driver_stats` once a night from base tables.
- Check first whether Neon's free plan supports scheduled jobs. If not, run the rebuild from the app's server as a scheduled function.
- Test: after a rebuild, counts in `daily_trip_stats` match `v_ai_trip_summary`.

## Task 7: Row-level security (before any app connects)
- Enable row-level security on `users`, `trips`, `drivers`, `payments`, `messages`, and `guardian_links`.
- Riders see only their own trips. Drivers see only their own trips and earnings. Admins and dispatchers see what their role needs.
- Test: a rider cannot read another rider's trip.

## Task 8: Testing on dev, then promotion
- Run a full cycle on `dev`: sign-up, guardian link, driver approval, booking, dispatch, trip, dual completion.
- Only after all tests pass, the owner approves promotion from `dev` to `main`.

## Open items (not for developers to decide)
- Auth provider: Neon Auth (decided).
- MMG commission routing: blocked until counsel review.
- Neon free-plan limits: confirm before go-live.
