# SDT Design System (from agon-agent_2-d704a9bf front-end)

Status: CONFIRMED from the uploaded source. Every new screen must follow this. Change only with approval.

## 1. Colour tokens (Tailwind v4 @theme)

| Token | Hex | Use |
|---|---|---|
| sdt-ink | #061231 | Deepest text and dark headers |
| sdt-navy | #0a1f4d | Primary dark background |
| sdt-blue | #0b3b8c | Primary buttons and links |
| sdt-sky | #2bb3f0 | Highlights and accents |
| sdt-gold | #ffc629 | Calls to action and badges |
| sdt-green | #0e7a46 | Success, active, "go" |
| sdt-forest | #064e2b | Deep success backgrounds |
| sdt-red | #e03131 | Errors, SOS, critical alerts |
| wa-green | #25d366 | WhatsApp actions only |
| wa-dark | #0b141a | WhatsApp chat simulator background |
| wa-panel | #202c33 | WhatsApp panels |
| wa-out | #005c4b | WhatsApp outgoing bubbles |
| page background | #f8fafc | Body background |
| body text | #0f172a | Default text |

## 2. Flag ribbon

Thin strip of the Guyana flag, used at the top of pages:
green 0-20%, gold 20-40%, red 40-60%, black 60-80%, white 80-100%.
Class: `flag-ribbon`. Use once per page, not as decoration on every section.

## 3. Typography

- Display headings: **Archivo** (`font-display`)
- Body text: **Plus Jakarta Sans** (`font-sans`)
- Code, IDs, fares, and plates: **JetBrains Mono** (`font-mono`)

## 4. Components and feel

- Icons: `lucide-react`
- Motion: `framer-motion`, subtle. No motion that blocks a button press.
- Routing: `react-router-dom`
- Shared UI primitives live in `src/components/ui.tsx` and must be reused, not rebuilt.
- Layout pieces: `Navbar`, `Footer`, `Logo`, `ProtectedRoute`, `RichText`.
- Map: `CoverageMap` component. Keep the Lethem coverage visible on the landing page.
- Chat preview: `WhatsAppSimulator` uses the WhatsApp dark palette. It is a demo only, not a live chat.

## 5. Content and tone

- Hero line from the brand: "Powering Regional Trade, Mobility & Economic Connectivity."
- Photos in use: `hero-guyana.jpg`, `drivers.jpg`, `fleet.jpg`. Keep them for the landing page.
- Real drivers and real vehicles only. No stock people presented as SDT staff.
- Fares shown in GYD, with distance shown alongside.

## 6. Accessibility floor

- Text contrast against the navy and ink backgrounds must pass WCAG AA. Check each new pairing.
- Elderly and early-adolescent users: buttons at least 44 px tall, plain language, large tap targets.
- Never use colour alone to show status. Pair it with a word or icon.

## 7. Security notes from the same source

- Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` may be used in the browser.
- `SUPABASE_SERVICE_ROLE_KEY` appears only in `api/` server code. Keep it that way. Never prefix it with `VITE_`.
- Environment values stay in host settings, never in committed files.

## 8. Stack in this zip (for the tool step)

React 19, Vite 7, TypeScript, Tailwind v4, Supabase JS, React Router 7, Framer Motion, Lucide. Server functions in `api/` (Netlify-style). The zip is the reference front-end; the stack decision still happens in the tool step.
