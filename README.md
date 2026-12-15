# Event Tickets

Guest-list ticketing with single-use QR codes, a PWA door scanner, and an admin area.
Next.js 16, Clerk, Postgres (Drizzle), Resend (optional).

## Setup

1. `cp .env.example .env.local` and fill it in (`DATABASE_URL`, Clerk keys, `ADMIN_EMAILS`, `DEFAULT_COUNTRY_CODE`).
2. Clerk dashboard: set sign-up to **Restricted** (invitation only). Admins are the emails in `ADMIN_EMAILS`;
   validators are invited from `/admin` and get `publicMetadata.role = "validator"`.
3. `npm run db:push` to create tables, then `npm run dev`.
4. `/admin`: create the event, import the guest CSV (`name,email,phone`), share tickets via WhatsApp or email.
5. Validators open `/validate` on their phone and use "Add to Home Screen".

## How single entry is enforced

`lib/scan.ts` flips `valid -> used` in one atomic `UPDATE ... WHERE status='valid'`, so two doors scanning the
same ticket at the same instant can never both succeed (covered by a 25-way concurrency test). Every attempt is
written to `scan_log`. The scanner always asks the server; nothing is decided offline.

## Not built yet

Per-event validator assignment, multi-event switching.

## Tests

`npm test` (needs `DATABASE_URL`; creates and removes its own events).

## Apple Wallet

Guests on Apple devices see **Add to Apple Wallet** on their ticket page (`/t/<token>/wallet/apple`). The pass
carries the same QR as the PDF, so the scanner needs no changes. It stays hidden until all `APPLE_*` vars are set.

1. developer.apple.com > Certificates, IDs & Profiles > Identifiers > **Pass Type IDs**: create `pass.<your.domain>.tickets`,
   then create its certificate (CSR from Keychain Access) and install it.
2. Keychain Access: export that certificate + private key as `pass.p12`.
3. Download **Apple WWDR G4** from apple.com/certificateauthority.
4. `scripts/apple-certs.sh pass.p12 AppleWWDRCAG4.cer` writes `apple-wallet.env`. Paste into Render, delete the file.
5. Replace `wallet-assets/icon*.png` (29/58/87 px) and optionally add `logo.png` / `logo@2x.png`.

Limits: passes are static. Voiding a ticket or scanning it does not change a pass already in someone's wallet
(that needs Apple's pass web service, not built). The scanner is the source of truth, so a stale pass is harmless.

## Deploying on Render

`render.yaml` defines the web service and Postgres. Migrations run before each deploy (`npm run db:migrate`).
Set `NEXT_PUBLIC_APP_URL` to the final https URL **before** issuing tickets: it is baked into every QR and pass.

## Google Wallet

Non-Apple devices see **Add to Google Wallet** (`/t/<token>/wallet/google`), which redirects to a signed
`pay.google.com/gp/v/save/<jwt>` link. The class and object ride inside the JWT, so there are no API calls and
nothing to pre-create. The QR is the same ticket URL as the PDF and Apple pass.

1. pay.google.com/business/console: create an **Issuer account**, copy the Issuer ID.
2. Google Cloud: create a project, enable the **Google Wallet API**, create a service account and a JSON key.
3. In the Wallet console > Google Wallet API > **Manage**, add the service account's email as a user.
4. Render env: `GOOGLE_WALLET_ISSUER_ID`, and `GOOGLE_WALLET_SERVICE_ACCOUNT` = `base64 -i key.json | tr -d '\n'`.

Until Google approves your issuer for production ("publishing access"), only Google accounts you list as
test users can save passes. Apply from the console before the event.
Event, venue and guest names are cut at 32 characters to keep the link under Google's 1800-character limit.
Like Apple passes, Google passes are static after saving; the scanner remains the source of truth.

## Smoke test a deployment

```bash
scripts/smoke.sh https://your-app.onrender.com [TICKET_TOKEN]
```

Read-only. Checks `/api/health` (database, migrations, Clerk keys, admin emails), public pages, that staff
routes aren't open to anonymous visitors, and, with a token, the ticket page, PDF and wallet routes.
`/api/health` returns booleans only, never secret values.

## Branding

Satoshi is loaded from Fontshare's CDN (free for commercial use) in `app/layout.tsx`. The app icon is one glyph
rendered everywhere (favicon, iOS home screen, Android maskable, Apple Wallet pass, Google Wallet logo):
edit `scripts/make-icons.mjs` and run `node scripts/make-icons.mjs` to regenerate them all.
Landing-page photos live in `public/images/`.
