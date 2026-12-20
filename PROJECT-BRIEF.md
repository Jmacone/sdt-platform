# SDT RideConnect: Project Brief

Date: 20 Dec 2026. Status: working brief for the next phase.

## 1. Vision

A safe, transparent ride and delivery platform for Lethem (Region 9) and the Guyana–Brazil corridor. Riders pay drivers directly. Minors ride only through a guardian. Drivers are approved and monitored. The ShareDrop Velocity game brings in users of all ages and funnels them to rides, driving, and jobs.

## 2. Current state

| Area | Status | Where |
|---|---|---|
| Business rules (commission, fares, safety, minors) | Agreed | `architecture v0.2`, `FULL-CHAT-HISTORY` (canonical) |
| Database schema | Applied to Neon `dev` (16 tables, rules, audit, AI views, RLS) | `migrations/0001`, `0002`, `0003` |
| Email sign-in (Neon Auth, dev) | On, verification required, Organization off | Neon console, dev branch |
| Server API | Written (verified identity, bookings, dispatch offers, fare approvals) | `outputs/code/src/` |
| Sign-in page | Written, not yet tested end to end | `outputs/code/web/` |
| Design system | Agreed | `design-system.md` |
| Code review | Done. Blocking items fixed in code, awaiting upload | `PR2-REVIEW.md`, `CHANGES-AND-UPLOAD-GUIDE.md` |
| GitHub repository | `Jmacone/sdt-platform` exists, branch and pull request not yet created | Blocked: GitHub write access |
| Hosting (API and web) | Not chosen | Pending decision |
| Production environment | Not created | Pending |

## 3. Source map (where to find what)

| Need | Source |
|---|---|
| Business decisions | `FULL-CHAT-HISTORY-README.md` (16 Dec, canonical) |
| Product spec, journeys, release order | `SDT-RideConnect-V7-README.md` |
| Architecture and modules | `platform-architecture-v0.2.md` |
| Schema | `schema-v0.1.md`, `migrations/` |
| Developer tasks | `DEVELOPER-TASKS.md` |
| Code | `outputs/code/` (repository: `Jmacone/sdt-platform`) |
| Design | `design-system.md` |
| Launch and tools | `launch-setup-pack.md` |
| Strategy and investors | `drive-analysis-batch-1.md` (read the risks first) |
| Security status | `SECURE-sensitive-inventory*.md` (confidential) |
| Project summary | `project-summary.md` |
| Neon project | Sdtbooking (`raspy-wave-96126553`): `dev` = `br-patient-meadow-bdadu61b`, `production` = `br-steep-bonus-bd8s0w4u` |
| Neon Auth, dev | `ep-flat-wave-bdr2j8bd` |

## 4. Milestones to the next level

**M1: Land the code (owner, about 1 day)**
- Connect GitHub so the branch and pull request can be created.
- Upload or commit the files in `CHANGES-AND-UPLOAD-GUIDE.md`.
- Run `npm install` and `npm test` on a developer machine. Fix any failures.
- Exit: pull request #2 passes tests, and the owner has approved it.

**M2: Working sign-in on dev (about 2 days)**
- Choose the API host (for example Netlify functions) and the web host.
- Set the dev environment values, including `NEON_AUTH_AUDIENCE`.
- Sign up, verify by code, sign in, and call one protected route.
- Confirm the three open checks in `web/README.md`.
- Exit: a test rider and a test driver can each sign in and see only their own data.

**M3: Core booking and dispatch on dev (about 1 week)**
- Developer tasks 1 to 5 in `DEVELOPER-TASKS.md`.
- Fare proposal screen for the owner, with approval.
- Dispatch board with the safety gate and the minor rule.
- Exit: the full flow passes on dev: sign-up, guardian link, driver approval, booking, offer, trip, completion.

**M4: Pilot readiness (about 1 to 2 weeks)**
- Developer tasks 6 to 8, plus the summary job on the chosen host.
- Email sending from your own domain (not the shared sender).
- Counsel review of terms, privacy, age rules, commission routing, and any investor material.
- Create the production branch environment and promote only after review.
- Exit: a closed pilot in Lethem with a small, approved group, cash direct only.

**M5: Growth (after the pilot)**
- Game funnel: link the game to sign-in, with the safety framing.
- Job board, then freight and academy (V7 second and third releases).
- Mautic segments, opt-in only, with unsubscribe tested.
- Analytics review each month, using PostHog on the free tier.

## 5. Owners

| Role | Who | Responsibility |
|---|---|---|
| Owner, approver, developer | You | Approve fares, pull requests, promotion to `main`, and counsel referrals |
| Developer | You (or a hired developer) | Code tasks and tests on `dev` |
| Assistant (Claude) | Writing, reviewing, planning, running approved work | Documents, code drafts, database changes on `dev` only, reviews |

## 6. Decision log (open)

1. API host: which one (Netlify functions or a free server host).
2. Web host for the sign-in page.
3. Audience value for Neon Auth.
4. Keep or remove the Google sign-in provider (currently on, test credentials).
5. Narrow the Claude GitHub app permissions after the branch works.
6. Job ad pricing (free or paid), with counsel.
7. Messaging design (server-routed or device-to-device).

## 7. Constraints

These constraints apply to every milestone. They are listed last so the plan comes first.

- **Free tiers only** for the MVP. Check each provider's current limits before go-live. Free database projects may pause when idle.
- **No payments held by SDT.** Riders pay drivers directly. Any commission routing waits for counsel review.
- **No credentials in chat, files, screenshots, or repositories.** Keep keys in host environment settings only. Rotate any key that has been exposed (Atlas, Supabase password, n8n key, webhook URL).
- **Minors** book only through an approved guardian. Minors never contact drivers directly.
- **Driver safety:** no ride offers below a safety score of 65 or with a critical collision flag.
- **Production is separate from dev.** Dev uses its own Neon Auth endpoint and never receives production data.
- **Every change to `main` needs owner review.** Work happens on branches and pull requests.
- **Read-only on personal or external files** unless the owner approves a specific action. Sensitive files are skipped.
- **Legal review is required** before any public launch, investor outreach, or payment feature.
- **The Claude GitHub permissions are limited** to `sdt-platform`, and only the write access needed for the work.
