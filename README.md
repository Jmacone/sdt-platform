# SDT web: sign-in

Plain HTML, CSS and JavaScript. No build step.

## Run locally (dev)
1. Copy `.env.example` to `.env` and set `DATABASE_URL` to the Neon `dev` branch plus the Neon Auth JWKS URL, issuer, and audience. Missing Auth settings fail closed.
2. Install dependencies and run the tests: `npm install` and `npm test`.
3. Start the API: `npm start` (port 3000).
4. Serve this folder on port 8080, for example: `npx serve -l 8080 web` or `python3 -m http.server 8080 --directory web`.
5. Open http://localhost:8080. Local origins are allowed by Neon Auth (`allow_localhost` is on for dev).

Never commit `.env`; it is ignored by Git. `.env.example` contains placeholders only.

## Sign-in link
On dev, the sign-in page is `http://localhost:8080/` until the web host is created. Production sign-in will use the production host's address.

## Security rules built in
- The session JWT is kept in memory only. It is not written to localStorage, sessionStorage, or the URL.
- Sign-up requires an "18 or older" confirmation. Minors must have a guardian create and link their account.
- Email verification is required before sign-in (set in Neon Auth on dev).
- No secrets are in this folder. `config.js` holds public addresses only.

## Items to verify before launch
- `/email-otp/verify-email` and `/email-otp/send-verification-otp` are the paths used for the verification code. Confirm them against Neon's email verification guide, then test with a real code.
- `set-auth-jwt` is read from `/get-session`. Confirm the header name in a real response.
- Test the cross-origin cookie behaviour between localhost:8080 and the Neon Auth host. If the browser blocks the session cookie, use the `set-auth-jwt` header only.
