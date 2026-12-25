# TableTurn · First Slice

Kitchen operations for Bowlful Kitchens Pvt. Ltd. The workspace covers companies, outlets, one shared Veg Mini base and independent outlet availability.

## Local Docker setup

Use Node.js 22 for local development and Docker Desktop for containers.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
docker compose up --build -d
```

Open http://localhost:10000. Registration requires email verification before the Dashboard opens. New accounts are Operators. Existing accounts retain their roles except that legacy pending accounts become Operators during migration.

Set a random `JWT_SECRET` of at least 32 bytes in your private `.env`. For a small installation without a paid domain, use a dedicated free Gmail account:

1. Enable 2-Step Verification on that Google account, then create an [App Password](https://myaccount.google.com/apppasswords). Some managed accounts cannot create one.
2. Open `C:\Users\SVC\TableTurn\.env` locally in a private editor. Set `MAIL_PROVIDER=gmail`, `SMTP_USER` to the Gmail address, and `SMTP_PASSWORD` to the 16-character App Password. Enter the secret only in that file; never share it in chat or commit it. Spaces in the App Password are removed automatically.
3. Recreate the app with `docker compose up --build -d`. For Render, enter these values in the service's **Environment** settings as secrets and redeploy over HTTPS.

Gmail SMTP uses TLS on port 465 and sends from the authenticated Gmail address. Google imposes sending limits and may block unusual connections; this is suitable for a small pilot. **Render free web services block SMTP ports.** For Render use Gmail API over HTTPS:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project without enabling billing, enable the Gmail API, and configure Google Auth Platform for your sender account. Create an OAuth client of type **Desktop app**.
2. In the private `.env`, set `MAIL_PROVIDER=gmail-api`, `SMTP_USER` to the sender Gmail address, and `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` from that client. Run `npm run gmail:authorize` locally and open the displayed Google link using the sender account. The helper saves `GMAIL_REFRESH_TOKEN` directly to `.env`.
3. In Render's service **Environment** settings, enter `MAIL_PROVIDER=gmail-api`, `SMTP_USER`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, and `GMAIL_REFRESH_TOKEN` from the private file. Redeploy. Never share secrets in chat or commit them.

External OAuth apps in Testing receive refresh tokens that expire after seven days for Gmail scopes. For ongoing use, review Google's publishing and verification requirements before publishing the OAuth app; unverified apps can show warnings and have user limits. Reauthorize if the token is revoked. Google may require verification depending on use. See [Google OAuth guidance](https://developers.google.com/identity/protocols/oauth2).

Resend requires `MAIL_PROVIDER=resend`, `RESEND_API_KEY` and `RESEND_FROM` on a verified sending domain for general recipients. Generic SMTP uses `MAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` and optional paired `SMTP_USER` and `SMTP_PASSWORD`. Port 465 uses implicit TLS; other ports require STARTTLS.

To send a delivery check to a different address you control, run `docker compose exec app node dist/check-email.js recipient@example.com` with the actual recipient address. For a host-only check, build and run `npm run email:check -- recipient@example.com`. Confirm receipt in the recipient inbox or spam folder; provider acceptance alone does not confirm delivery.

For an initial administrator, set `SEED_EMAIL` and `SEED_PASSWORD` in `.env` to a new, dedicated administrator identity and a password of at least 12 characters. The seed creates it only when no administrator exists. It never promotes an existing account. Remove these variables after bootstrapping and store the credentials securely. Administrators can explicitly change other accounts' roles under **Accounts**.

Compose enables `SEED_DEMO=true` for local use. The repeatable seed creates Bowlful Kitchens Pvt. Ltd., HSR, Whitefield, one Veg Mini record and the three brand links. Existing availability is preserved.

## Local development

Set `DATABASE_URL` in `.env` to a PostgreSQL database. Configure seed variables if needed, then run

```powershell
npm.cmd ci
npm.cmd run db:generate
npm.cmd run db:deploy
npm.cmd run db:seed
npm.cmd run dev
```

In a second terminal run `npm.cmd run dev:ui` and open http://localhost:5173. Vite proxies API requests to port 10000. For a production build, run `npm.cmd run build` and `npm.cmd start`.

## Checks

```powershell
npm.cmd run check
npm.cmd run build
```

For full integration checks, use a disposable PostgreSQL database whose name starts with `tableturn_test_`. Set both `DATABASE_URL` and `TEST_DATABASE_URL` to that database, set `SEED_DEMO=true`, then run `npm.cmd run db:deploy`, `npm.cmd run db:seed` twice, `npm.cmd run test:seed` and `npm.cmd run test:e2e`. The suite starts a local SMTP capture server and creates test records. Set `EDGE_PATH` to the Edge executable to include browser checks. The capture server is for tests only and does not verify delivery to an external inbox. `test:auth` and `test:slice` check the perimeter of a running application.

## Authentication and deployment

Passwords use salted scrypt hashes. Email codes expire after 10 minutes, have five attempts and a one-minute resend cooldown. Codes are stored as keyed hashes. JWTs are signed with HS256 and expire after eight hours. A database session records the hashed token identifier so logout and password reset revoke access. Cookies are HttpOnly and SameSite Strict, with Secure enabled by default in production. Existing opaque sessions must sign in again after deployment. Registration always assigns Operator regardless of submitted role. Only administrators can manage account roles.

## Company, outlet and staff access

Company data is isolated through explicit company memberships and outlet assignments. Creating a company makes the signed-in creator its company Administrator. Company Administrators create outlets and assign already-registered staff through `POST /api/v1/companies/{companyId}/staff` with the staff email, one BRD role, outlet IDs and (for Station staff) station IDs. The supported company roles are Administrator, Shift Lead, Order Desk, Station, Packer, Head Chef and Viewer. Station records are created under an outlet with `POST /api/v1/outlets/{outletId}/stations`.

The server checks the company role and outlet assignment for each operation; a role sent by the browser is never used as authorization. Station staff can read and mark ready only tickets matching their assigned station names and outlets. Head Chef access remains limited to explicitly assigned outlets until the client decides whether cross-kitchen access is allowed.

The tenant migration deliberately does not grant existing Operator accounts access to every existing company. Existing Bowlful users must be assigned by a platform Administrator or an already-authorized company Administrator before the tenant-scoped workspace endpoints will show those records. Do not create duplicate Bowlful companies to work around missing access.

The Docker image runs migrations and the repeatable seed before starting the server. On Render, configure `DATABASE_URL` and use HTTPS. Leave `SEED_DEMO` unset in production unless demo data is wanted. The health endpoint is `GET /api/v1/health`.

The brand marks and kitchen illustration are original TableTurn treatments. They are not official client-provided logos. D-32 remains open in [the decision log](docs/decisions.md).

## Project documentation

- [BRD traceability and acceptance status](docs/traceability.md)
- [Menu workbook row audit and import blockers](docs/menu-import-reconciliation.md)
- [Approved scope, source register and decisions](docs/scope-and-decisions.md)
- [Bowlful Fit and combo impact assessment](docs/change-impact.md)
- [Unsent client reply](docs/client-reply-draft.md)
- [Architecture and visual credits](docs/architecture.md)
- [Verification and known issues](docs/verification.md)
