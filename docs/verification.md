# Verification and known issues

## Authentication error resolution

Historical local-container finding (21 Dec 2026): the container lacked SMTP host/port/sender and the attempted Resend key was rejected. This is not the latest staging status.

The frontend now checks the public authentication status endpoint on startup. Protected endpoints continue to return 401 for unauthenticated requests. Resend and SMTP delivery are supported, with sanitized provider diagnostics.

TypeScript, production and Docker builds passed. The isolated SMTP-capture browser/API suite passed, including restart persistence, OTP and reset flows, JWT checks, outlet isolation and browser network monitoring. The live database aggregate counts were unchanged after the app restart. The Resend request/error unit test passed using a mock.

Staging update (24 Dec 2026): a real OTP email was reported as successfully arriving after Render `MAIL_PROVIDER=gmail-api` was configured. This confirms at least one staging OTP delivery, but does not by itself prove both registration and forgot-password delivery to the authorized recipient. Capture separate recipient-side evidence for each flow before acceptance. The dependency audit reported four high-severity entries.

## Email verification and JWT update

The current implementation was checked with TypeScript, the production build, a Node 22 Docker build, local startup and protected endpoint tests. A disposable PostgreSQL database was migrated and seeded twice. The isolated suite exercised SMTP capture, registration, password recovery, JWT expiry and revocation, roles, company and outlet creation, shared links and both directions of outlet availability. Edge checks covered registration, recovery, login, navigation, creation dialogs and switches.

SMTP-capture tests do not deliver external mail. A real staging OTP receipt has since been reported (24 Dec 2026); independently verify registration and forgot-password messages, sender display (`TableTurn Team`), and recipient receipt before marking the email gate complete. The approved shared base is Veg Mini. No Biryani record was added.

The current dependency audit reports four high-severity Prisma-related entries. The suggested fix requires a major upgrade and needs separate compatibility testing.

## Earlier verification record

## Executed 21 December 2026

| Check | Result |
|---|---|
| TypeScript backend and frontend | Passed, npm run check |
| Production backend, seed and Vite builds | Passed, npm run build |
| Docker image build | Passed, docker compose build app |
| Docker startup and health | Passed after waiting for migrations, HTTP 200 from health |
| Existing database | Three migrations recorded as finished; existing volume retained |
| Fresh migrations | Passed in a disposable PostgreSQL database |
| Repeat seed and seed test | Passed after two seed runs in a disposable database |
| Authentication and authorization | Passed in isolated Docker application, including fixed login route, Operator default and protected admin routes |
| First Slice API | Passed in isolated Docker application, including company/outlet creation, shared links and independent outlet status |
| Browser flow | Passed in Edge against isolated application, two registrations and subsequent logins, logout, Dashboard and brand navigation |
| Responsive review | Desktop 1440 × 900 and mobile 390 × 844 screenshots inspected. Browser check found no horizontal page overflow at the mobile size. |
| Git whitespace check | Passed with Windows line-ending warnings |
| npm audit and npm audit --omit=dev | Failed, four high-severity dependency entries, zero critical |

An initial host-launched integration test returned HTTP 500 during registration. A direct Prisma write succeeded and the same API test passed inside the production Docker image. The host-only failure remains unconfirmed. A health check issued immediately after a container restart also failed before startup completed. The subsequent readiness check passed.

## Dependency findings

The audit reported prisma, @prisma/config, deepmerge-ts and effect as high severity. The first two include transitive findings. The reported fix requires a Prisma major upgrade. Review the advisories, assess exposure in the deployed runtime and test a compatible upgrade before release. Do not force an untested major upgrade.

- [deepmerge-ts advisory](https://github.com/advisories/GHSA-ggr8-5vv4-36mx)
- [Effect context advisory](https://github.com/advisories/GHSA-38f7-945m-qr2g)
- [Effect regular-expression advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw)

## Remaining risks

- Approved design v1.2, the complete decision log, original client emails and official brand assets were unavailable for review.
- Public registration grants access to the shared workspace as requested. Company isolation and kitchen-scoped roles remain held. Review access policy before production use.
- Rate limits are process-local. Review distributed enforcement and proxy configuration before scaling.
- Full Release 1.0 acceptance, load and reconnect tests, backup restore, client UAT and production security review remain pending.
- The host-only test failure requires investigation if using the non-Docker development path. Docker is the verified local deployment.
