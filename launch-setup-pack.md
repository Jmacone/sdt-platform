# SDT MVP Launch Setup Pack (Free-Only)

Status: PROPOSED. Nothing in this pack is connected, created, or deployed until you approve each step.
Rule: no secrets in chat or files. Put keys only in each host's environment settings.

## 1. Reassessed tool plan

| Job | Tool | Free plan? | Status |
|---|---|---|---|
| Platform database (+ auth, storage if on free plan) | Neon | Yes. Check current limits before go-live. | PROPOSED |
| Hosting, site, server functions | Netlify | Yes. Check build and bandwidth limits. | PROPOSED |
| Source control and deploy history | GitHub | Yes | PROPOSED |
| Marketing email and contact segments | Mautic (self-hosted, MySQL) | Yes, free open source. Hosting cost depends on host. | PROPOSED |
| Automation (later) | n8n | Self-hosted community edition is free. Cloud is not. Decide when needed. | HOLD |
| Usage analytics | PostHog | Free tier. Verify. | PROPOSED |
| Rider and driver chat | See section 2 | Free | PROPOSED |
| Edge DNS and security (optional) | Cloudflare | Free plan. Verify. | OPTIONAL |
| Not for MVP | Hyperbolic, Odoo, Heroku, MongoDB, Prisma, Flutter, Node.js | Not needed now. Node.js and Flutter are tools, not accounts. | HOLD |

Keep one database. Mautic uses its own MySQL database; it never shares Neon.

## 2. Free WhatsApp-style communication

WhatsApp itself has no free business API suitable for this, and unofficial automation risks a ban. Use these instead:

| Option | Free | Fits | Recommendation |
|---|---|---|---|
| **WhatsApp click-to-chat links** (wa.me) | Yes | Riders and drivers already use WhatsApp. No bot, no ban risk. | **MVP default** |
| **Telegram Bot API** | Yes, official | Trip alerts, admin notices, driver broadcasts. Strong in Guyana. | **MVP second channel** |
| **Element (Matrix)** | Yes, open source | Private in-app messaging later, with end-to-end encryption. | Later release |
| **Signal** | Yes | Personal use only. No business bot. | Not for the platform |

Rules for every channel: only for trips the user requested, minors contact through a guardian, and all contact is logged for safety review.

## 3. Setup prompts (short, paste into each tool's AI assistant)

Paste only the prompt. Do not paste keys or passwords.

**Neon**
> Create a project named sdt-platform with branches main and dev. Create one app role with least privilege, not the owner role. Enable automatic backups. Tell me which features (auth, storage, functions) are on the free plan and their limits.

**Netlify**
> Create a site linked to the GitHub repo sdt-platform, deploying the main branch, with preview deploys for pull requests. Show the build settings and which environment variables are missing. Do not display any secret values.

**GitHub**
> Create a private repository sdt-platform. Protect the main branch: require pull requests and one review. Add a .gitignore that excludes .env files and node_modules.

**Mautic**
> Install Mautic on the host with its own MySQL database. Configure one sender domain with SPF, DKIM, and DMARC, and turn on the unsubscribe link in every email. Create segments: riders, drivers, job seekers, game players, employers, each opt-in only.

**Telegram (BotFather)**
> Create one bot named SDT Alerts. Set its commands to /status and /help only. Give me the setup steps for a public announcements channel. Do not post any message until I approve it.

**PostHog**
> Create a free project for sdt-platform. Track sign-up, driver approval, booking created, and trip completed. Do not record personal data or precise location.

**Cloudflare (optional)**
> Confirm the free plan covers DNS and SSL for sdtrideconnect.com. List the DNS records needed for the Netlify site and for Mautic mail (SPF, DKIM, DMARC). Change nothing until I approve.

## 4. Permission gates (what I will do, once you approve each)

1. Read-only check of each approved tool (plan, limits, existing projects).
2. Create the project or repository under your account.
3. Write the schema and code to the repository, as pull requests you review.
4. Configure hosting and DNS changes after you confirm each record.
5. Send a test message to you only.

Nothing is sent to users, and nothing is published, until the launch checklist in the MVP plan is signed off.

## 5. Launch checklist (final gate)

- [ ] Full test run: sign-up, driver approval, booking, fare preview, trip, completion
- [ ] Fares checked by hand against Fare Engine v2
- [ ] Minor and guardian rules tested
- [ ] Disclaimers and privacy notice live
- [ ] Counsel has reviewed terms
- [ ] Mautic unsubscribe tested
- [ ] Credentials rotated and stored safely

## 6. Free-tier warnings

- Free plans change. Confirm each tool's current limits before go-live.
- Free database projects can pause when idle. Plan a keep-alive or an upgrade date.
- Email from a new domain can land in spam for weeks. Warm up slowly.
- Do not rely on any free tier for payments or emergency SOS. Those need paid, licensed services later.
