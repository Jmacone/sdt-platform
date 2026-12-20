# Code Review: Pull Request #2 (schema-0001-core-dev into main)

Reviewed: branch `schema-0001-core-dev` at commit `052d078`.
Files read: `package.json`, `.gitignore`, `src/db.js`, `src/rules.js`, `src/server.js`, `migrations/0002_rls_ai_scheduled.sql`, and the listing of `migrations/`, `src/`.
Not read: `src/rebuild-stats.js`, `test/` contents, `migrations/0001_core_dev.sql` (already applied to dev and matches the agreed schema).

## Verdict: DO NOT MERGE

The database design and most business rules are right. The request layer trusts the caller's identity, which lets anyone become an admin. That must be fixed before merge.

## Blocking issues

### B1. Identity comes from request headers (critical)
`server.js` reads `x-user-role` and `x-user-id` from the request. Anyone can send `x-user-role: admin` and get admin access. That affects:
- `/board`, `/dispatch/offers`, `/admin/rebuild-stats`: role checks are spoofable.
- `/fares/:id/approve`: the owner check compares a spoofable header, so anyone can approve fares.
- Row-level security (`0002`): policies read `app.user_id` and `app.role`, which `withAppContext` sets from the same headers. RLS gives no protection while that holds.

**Fix:** verify a signed session token from Neon Auth on every request (server-side), derive `user_id` and `role` from the verified token, and pass only those values to `withAppContext`. Reject requests without a valid token. Remove the `x-user-*` headers entirely.

### B2. Bookings take the rider from the request body
`POST /bookings` uses `req.body.rider_id`. Any caller can book as any rider, including booking a minor's trip or creating trips for others.

**Fix:** take the rider from the verified token. Only a `rider` can create their own booking. Dispatchers and admins do not book through this endpoint.

### B3. The fare page stores the user ID in browser storage
`GET /fares` reads `localStorage.userId` and sends it as a header. Browser storage is readable by any script on the page, and it's the same spoofable identity.

**Fix:** remove the script's identity handling. Use the session cookie or token from B1, and remove the `localStorage` reference.

### B4. The AI reader views cannot run
`0002` revokes all access to the base tables from `sdt_ai_reader` and grants `SELECT` on the four `v_ai_*` views. The views were created with `security_invoker = true`, so they check permissions on the base tables as the calling role. The reader has none, so every view query fails with "permission denied."

**Fix:** recreate the four `v_ai_*` views without `security_invoker`, so they run with the owner's rights. They already contain no personal columns, so this is safe. Add a test that `sdt_ai_reader` can select from each view and cannot select from `users`, `trips`, or `drivers`.

### B5. Dispatch offers are not saved
`POST /dispatch/offers` checks the driver and the minor rule, then returns `{ offered: true }` without changing any trip or writing an offer. A dispatcher would see "offered" when nothing happened.

**Fix:** persist an offer (new `dispatch_offers` table or a trip status change), and return an ID. Add a test that a driver with a score below 65 is refused and an accepted offer is saved.

## Non-blocking issues (fix before go-live)

- **N1. Fare values are not range-checked.** `fare_rules.value` accepts any number, including negatives. Add `CHECK (value >= 0)` and an allowlist of `rule_key` values that matches the table in the schema.
- **N2. Nightly summary job runs as a timer inside the server.** A free host that sleeps will skip runs. Use a scheduled function or Neon scheduling if the free plan supports it, and confirm before go-live.
- **N3. The `/fares` page sends its HTML inline with no Content-Security-Policy header.** Add a CSP once B3 is fixed.
- **N4. Error responses hide details, which is correct.** Keep that, and add server-side logging with personal data removed.
- **N5. `test/` contents were not reviewed.** Confirm tests cover the safety gate, the minor rule, and the owner-only fare approval, and that they pass on `dev`.

## What is right

- **Base44 is removed.** No Base44 adapter exists in `src/`. Task 1 is done.
- **Safety gate is implemented.** `rules.js` refuses a driver with a critical collision flag or a score below 65, and refuses unapproved or unavailable drivers.
- **Minor rule is implemented.** A minor's booking is refused without an approved guardian, and dispatch requires a phone confirmation and a logged override reason.
- **Dispatch board is restricted to dispatchers and admins**, with no-store caching.
- **No credentials in the code.** `db.js` reads `DATABASE_URL` from the environment. `.gitignore` excludes `.env`.
- **Fare approval is enforced in the database** (`fare_owner_approval` trigger) as well as in the request layer, so a mistake in one layer does not activate a fare.

## Required before merge
1. Fix B1 (verified identity), which underpins B2, B3, and the RLS policies.
2. Fix B4 (AI views) and add its test.
3. Fix B5 (persist offers) and add its test.
4. Fix B2 and B3.
5. Confirm N5 (tests pass on `dev`).

Non-blocking items N1 to N4 can follow, but track them before go-live.
