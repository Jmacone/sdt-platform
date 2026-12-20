# Changes from the PR #2 review, and how to upload them

Date: 20 Dec 2026.
Applies to: branch `schema-0001-core-dev` (pull request #2).

## 1. Already applied to Neon `dev` (not `main`)

Applied to project `raspy-wave-96126553`, branch `br-patient-meadow-bdadu61b`.

| Fix | What changed |
|---|---|
| B4 AI views | The four `v_ai_*` views now run with owner rights, so the AI reader can query them. |
| N1 Fare checks | Fare values must be zero or more. Only the 16 agreed rule keys are allowed. |
| B5 Dispatch offers | New `dispatch_offers` table with row-level security. The AI reader has no access. |
| Fare access | `fare_rules` now has row-level security. Only the admin role can read or write it. |
| AI reader role | Created if missing. |

Not applied yet: `migrations/0002_rls_ai_scheduled.sql` from the repository. Apply it on `dev` after this step, and run the tests before promoting anything.

## 2. Files to add or replace in the repository

Upload these from `outputs/code/` and `outputs/migrations/`:

| Path in repo | Action | Purpose |
|---|---|---|
| `migrations/0003_review_fixes.sql` | Add | Records the fixes above. |
| `src/auth.js` | Add | Verifies the Neon Auth token. Reads the role from the database. |
| `src/server.js` | Replace | Uses verified identity. Bookings use the rider from the token. Offers are saved. Fare proposals are validated. The fare HTML page is removed. |
| `src/rules.js` | Replace | Adds the fare key allowlist. Safety and minor rules are unchanged. |
| `src/db.js` | Replace (same behaviour) | Unchanged logic, with comments. |
| `package.json` | Replace | Adds the `jose` library for token checks. |
| `test/rules.test.js` | Add | Tests the safety gate and minor rule. |
| `test/server.test.js` | Add | Tests that requests without a token are refused and forged headers are ignored. |
| `.env.example` | Add | Lists the settings. Contains placeholders only. |

Do not add a `.env` file. The `.gitignore` already excludes it.

## 3. Upload steps (on GitHub)

1. Open `github.com/Jmacone/sdt-platform`, on branch `schema-0001-core-dev`.
2. Click **Add file → Upload files**, and drop the files from section 2, keeping the folder structure.
3. For `src/server.js`, `src/rules.js`, `src/db.js`, and `package.json`, upload over the existing file so it's replaced.
4. Commit to `schema-0001-core-dev`.
5. Pull request #2 updates automatically. Check the **Files changed** tab shows only the files in section 2.

## 4. Before the developer merges

Run these on a machine with Node.js 20 or later:

```
npm install
npm test
```

I could not run the tests here, because this environment has no network access for `npm install`. The syntax of every file was checked. The tests have not been run.

Set the environment variables from `.env.example` on the host. Set `DATABASE_URL` to the `dev` branch only.

## 5. Still open (needs a developer or the owner)

- **Neon Auth setup.** Get the JWKS URL, issuer, and audience from the Neon Auth settings, and set them in the environment. Without them, every request is refused, which is the safe default.
- **Owner ID.** Set `platform_config.owner_user_id` on `dev` once the owner's user row exists. Until then, no fare can be activated.
- **Apply `0002_rls_ai_scheduled.sql`** on `dev`, then test that riders cannot read other riders' trips.
- **Run the tests** (section 4) and fix any failures before merge.
- **Nightly summary job.** Move it to a scheduled function if the host sleeps.
- **Fare page UI.** The server no longer serves an HTML fare page. Build the admin screen in the front end, using the Neon Auth session, not browser storage.
- **Remaining review items:** N2 (scheduled job), N3 (Content-Security-Policy on any HTML page), N5 (test coverage on `dev`).

## 6. What I did not change

- Only the owner can approve fares, both in the server and in the database trigger.
- The safety gate and the minor rule behave as agreed.
- No credentials were added to any file.
