# SDT Ecosystem — Platform Architecture v0.2

Status: DRAFT for review. Replaces v0.1.
Brand: sdtrideconnect.com, powered by ShareDrop.Trading and Guyana Hearts United Group GY-HUGINC.
Region: Lethem, Region 9, Guyana → Takutu River Bridge → Bonfim / Tabatinga, Brazil.

**Tools are intentionally not chosen in this version.** Stack decisions come in a later step, once the tool list is supplied.

Sources: SDT RideConnect V7 README, Full Chat History README (canonical terms, 16 Dec 2026), ShareDrop Velocity README.

---

## 1. The Ecosystem (one identity, several funnels)

ShareDrop.trading is the parent ecosystem. Three products feed it:

| Product | Who it serves | Role in the ecosystem |
|---|---|---|
| **SDT RideConnect** (ride platform) | Riders, drivers, job seekers, employers | Core revenue: rides, dispatch, freight, job ads |
| **ShareDrop Velocity** (arcade game) | Players | **Top-of-funnel**: attracts users, then converts them into riders, drivers, or job seekers |
| **Shared identity layer** | Everyone | One account across all products |

### 1.1 Game as a user funnel

```
Velocity player (free game)
  → Creates a ShareDrop account (shared SSO/OTP login)
  → Sees a CTA: "Hail a ride in Lethem" / "Drive with SDT" / "Find a job"
  → Rider: Book → Ride → Pay → Review
  → Driver: Register → Verify → Pass Academy → Drive → Earn
  → Job seeker: browse and apply for job ads (Section 4)
```

Funnel rules:
- The game is **free**. No pay-to-win, no real-money prizes unless counsel approves them.
- The conversion CTA appears at natural moments (results screen, leaderboard, garage), never as a blocking popup.
- Game progress (credits, rep, cars) is stored on the account. Game data never gates ride or driver access.
- **Age gate on the account and on every rider/driver/job step.** Drivers must be 18+ and hold a valid licence. Confirm the minimum age for riders with counsel.
- **Brand check:** the game is a street-racing and pursuit title. The ride brand is about safety and trust. Keep the game's content framed as arcade fiction, with no real-road instructions or glorified dangerous driving. Show a safety line on the funnel page.
- **Measure the funnel:** track player → account → first booking/application/sign-up in a single analytics system (tool to be chosen later).

Open question: does the game ship as a web PWA only first, or also on Google Play and the App Store? The V7 release order does not include the game, so it needs its own release track.

---

## 2. Shared Identity (build first)

Every product, every role, one login.

- Roles: `rider`, `driver`, `job_seeker`, `employer`, `game_player`, `admin` (SDT admins only, never self-assigned).
- Email verification required for drivers before the Verification step.
- Password reset by email link only.
- Tokens stored in environment or secure storage, never hard-coded.
- Row-level access: riders see only their trips, drivers see only their trips and earnings, admins see all.
- **Decision needed:** one auth provider. V7 offers Netlify Identity or Supabase Auth. Velocity uses ShareDrop.trading SSO/OTP. Pick one and have the game and the ride platform both use it.

---

## 3. Core Modules (V7 release order)

### 3.1 Launch release (must work end-to-end)

| Module | Journey | Key rules |
|---|---|---|
| Website / homepage | Layer 1: Homepage opens first; Book Transport opens booking as an overlay, not a new page | Hero: "Powering Regional Trade, Mobility & Economic Connectivity" |
| Rider booking | Book → Ride → Pay → Review | Fare shown before booking. Pay the driver directly. Riders pay nothing to SDT. |
| Driver onboarding | Register → Verify → Pass Academy → Drive → Earn | 8-step signup. Theory test 5 questions, 70% pass. |
| Dispatch | Pending ride → Assign driver | Blocked if collision flag or safety score < 65 |
| Trip tracking | Driver name, plate, ETA, SOS button, GPS | GPS and SOS on every trip |
| Admin | Review → Approve → Dispatch → Monitor | Approve, reject, request documents, suspend |
| Messaging | Direct rider↔driver chat, call, WhatsApp, location | Admin-controlled. Only for trips the user requested. |

### 3.2 Second release

- Driving academy (full course content, retakes, certificates)
- Freight: Create Shipment → Accept → Assign Driver → Track → Proof of Delivery
- Preferred drivers
- Offline notifications

### 3.3 Third release

- AI enhancements (dispatch AI, pricing AI, compliance AI, fraud AI)
- Analytics
- Cross-border expansion (Brazil side)

### 3.4 Job board (new module, from your upload list)

Job ads are listed as a Second Release item in your plan, but the requirement is in your scope. Recommended placement: **launch with a basic version**, since it is the simplest product and the funnel from the game can feed it directly.

- Employer posts a job ad (title, description, location, pay in GYD, status).
- Job seeker browses, filters by location, and applies.
- Employer reviews applications and marks status.
- Job ads may be paid or free. **Decision needed**, and counsel review for any fee.

---

## 4. Commercial Terms (locked, from canonical 16 Dec 2026 list)

- Drivers keep **85%** of every fare. Platform **15%**.
- Driver subscription: **G$5,000 per month** (T&C apply).
- Delivery: from **$1,000**.
- Alex zones: Bonfim/Poke **$1,500**; Bonfim Lake/Kumu **$3,000**; Daily **$300/day**.
- Always show distance when showing a fare example.
- **Do not publish:** 100% to drivers, $0 platform pilot, "I make nothing", 2.4M/100%/$1,400 as live totals, "Voted #1", sign-up fee framed as a donation, PIX payouts, demo numbers presented as live.
- Riders: request, book, profile and sign-up are **free**. Only the fare is paid, to the driver, on completion.
- Commission is charged only on trips that are **accepted, completed, and cleared by both sides**. Cancelled, declined, no-show, or incomplete trips = 0.

**Superseded (do not use):** the Starter/Pro/Elite packages (85/90/100 at 0 / 3,000 / 12,000 GYD) and the older 1,000 / 600 / 500 per km / 500 waiting fare structure. These still appear in V7 Section 8 and must be removed from the V7 file.

### 4.1 Fare Engine v2 (locked)

- Car / motorbike Short Drop: **500 GYD flat** while elapsed ≤ 180 s and distance ≤ 1.0 mile (1,609.344 m).
- Beyond: **1,000 GYD** start + **100 GYD per mile** beyond 1 mile.
- Full vehicle: per-person rate × 1–4 persons.
- After-midnight (00:00–04:59): × 1.25. Sunday: × 1.20. Both: × 1.50.
- Eco-Share: −25%, only when not full-vehicle.
- Backhaul return: −15%.
- Waiting: 2-minute free grace, then 75 GYD per minute.
- BRL shown as an approximation only at 0.027276 BRL per GYD, Admin-editable. Never invent an exchange rate.

### 4.2 Payments

- **No custody.** SDT does not hold rider money.
- Rider pays driver directly: MMG, bank, PIX, cash, or card, per the driver's own account.
- If SDT takes payment in future, the order is MMG first, then Stripe, then PIX, through licensed partner rails, pending counsel.
- Cash-direct is the pilot model.
- Counsel review required before any payment feature goes live.

---

## 5. Dispatch and Safety Rules

- **Matching:** nearest-driver scoring with penalties for fuel and distance, bonuses for rating, safety, backhaul, Eco-Share, and shaded hubs. Car and van are penalised on short single-rider trips.
- **Batch matching:** 5–10 second batches to reduce fuel use.
- **Blocking:** a driver with a critical collision flag or safety score < 65 cannot be assigned until a safety review.
- **Idle rules:** motorbike and scooter 45 s; car 120 s, or 180 s when cabin temperature is over 31 °C; shaded staging hubs are locked (no idle alert).
- **Zones (Lethem):** urban (30 mph paved), border crossing (20 mph), savannah corridor (45 mph laterite dry), shaded staging hub (5 mph), unmapped transit (35 mph).
- **Offline-first:** the driver app must keep working in Rupununi dead zones. Local queue, batches of 100, server acknowledges keys, then the local queue clears.
- **Consent-based cameras only.** In-app cameras are opt-in and never covert.
- **Safety features on every trip:** GPS, SOS, dual completion, ratings, audit trail.

### 5.1 Driver compliance (before activation and ongoing)

- Licence, vehicle fitness, insurance, and no outstanding e-tickets.
- Re-checked on a schedule. Auto-pause if flagged.
- Admin can pause any driver.
- Do not claim official Smart Patrol or police integration unless formally agreed.

---

## 6. Data Model (consolidated)

Core entities from V7 Section 10 (plus the game and job board):

- **users** (id, role, name, contact, verified status, age-verified flag)
- **drivers** (user, status, rating, safety score, eco score, package)
- **vehicles** (driver, make, model, year, mileage, seats, plate)
- **driver_licenses**, **vehicle_registrations**, **insurance** (with expiry dates)
- **trips** (rider, driver, pickup, destination, vehicle, person count, full-vehicle flag, fare GYD, status)
- **trip_locations** (trip, lat, lng, timestamp)
- **telemetry_events** (idempotency key unique, driver, state, speed, fuel delta)
- **freight_orders**, **academy_courses**, **academy_results**
- **preferred_drivers**, **vip_requests**, **notifications**, **support_tickets**, **audit_logs**
- **leads** (source, phone, location, stage)
- **job_ads** (employer, title, description, location, pay, status) — new
- **job_applications** (job ad, applicant, status) — new
- **messages / conversations** (participants, content, timestamp) — new, for P2P messaging
- **game_players**, **game_runs**, **game_leaderboard** — from Velocity, linked to users by shared identity ID

Rule: game tables and ride tables do not share financial data.

---

## 7. Messaging (peer-to-peer)

- Direct rider↔driver chat during a trip only, plus call, WhatsApp, and location share.
- Messages are stored for safety review and dispute resolution.
- No open chat between strangers outside an active trip or application.
- **Decision needed:** the "ShareDrop.trading" messaging design. Server-routed or direct device-to-device? This choice follows from the tool decision.
- WhatsApp rules: one path only (Meta Cloud API or self-hosted gateway). Booking happens on WhatsApp. Telegram is for announcements only, not a second booking bot.
- Rider and driver messages only for trips the user requested, plus opt-in updates. No bulk spam.

---

## 8. Compliance and Legal (draft only, counsel to finalise)

- Terms & Conditions, privacy policy, and data protection (Guyana requirements).
- Camera consent and trip-recording retention for safety review only.
- Payments and any commission flow.
- Driver and job-ad terms.
- Age limits for riders, drivers, and players.
- Do not invent FX rates, bank or PIX details, grants, partnerships, or legal terms.
- Do not copy other operators' branding, flyers, phone numbers, QR codes, or personal data. Only licences that allow commercial use (for example MIT or Apache-2.0).

---

## 9. Conflicts Still Open

| # | Item | Options | Recommendation |
|---|---|---|---|
| 1 | Official dispatch number | +592 772 2161 / 2281 (V7) or +592 653 6630 (history) | Confirm |
| 2 | Auth provider | Netlify Identity / Supabase Auth / ShareDrop SSO | Pick one, shared by game and ride |
| 3 | Database | Supabase / Prisma + Neon / Neon | Pick one |
| 4 | Hosting | Netlify / Cloudflare / Vercel / Railway / Render | Pick one per layer (tool step) |
| 5 | WhatsApp path | Meta Cloud API / self-hosted gateway | Pick one |
| 6 | Game release tracks | Web PWA first / app stores first | Web PWA first |
| 7 | Job ads pricing | Free / paid listing | Decide with counsel |
| 8 | Messaging design | Server-routed / device-to-device | Decide with the tool step |
| 9 | Game storage | V7 says save to deployment database; Velocity uses browser localStorage offline | Server as source of truth, local cache for offline |
| 10 | V7 document clean-up | Duplicate §18/§19 numbering; superseded packages in §8 | Clean in next V7 version |

---

## 10. Build Order (next steps)

1. **Shared identity** and the account model (Section 2).
2. **Database schema** for the Launch release (Section 6).
3. **Admin review and driver onboarding** (required before any driver can drive).
4. **Rider booking, fare preview (Fare Engine v2), dispatch, trip tracking, dual completion.**
5. **Game funnel:** Velocity profile sync to shared identity, and the conversion CTA.
6. **Job board (basic).**
7. Second and third releases.

---

## 11. Tool Step (next)

Tools are not chosen yet. When you send the list, I will recommend one stack per layer (identity, database, hosting, messaging, maps, payments, analytics) and show how each integrates with the funnel and the shared identity.

## Change Log
- v0.1: first draft from initial discussion.
- v0.2: added V7 spec, canonical terms, Velocity game funnel, job board, conflicts list, and build order. Tools deferred.
