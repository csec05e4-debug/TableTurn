# Week 1 and Week 2 Engineering Evidence

Updated: 25 December 2026

## Scope and status

This file records engineering verification evidence only. It does not represent client approval, LogicVeda dashboard submission, attendance, peer review, mentor sign-off, or acceptance of held features.

The client has not approved the First Slice. Per the written client hold dated 25 December 2026, menu loading, order creation, and multi-tenant workflow activation remain blocked pending written approval of the design document. No operational menu data was imported and no held workflow was enabled by this change.

## Reliability correction

- Updated `src/auth.ts` to use transaction options `{ maxWait: 10_000, timeout: 15_000 }` on all four authentication transactions: OTP issuance, OTP verification, password reset, and login.
- This addresses the observed Prisma `P2028` transaction timeout condition without changing authentication features or workflow gates.

## Verification reported from the local isolated test run

The following checks were reported as passing against the local working tree containing the authentication timeout fix, using a disposable isolated database named `tableturn_test_w1w2_verify`:

| Check | Result |
|---|---|
| `npm run check` | PASS |
| `npm run build` | PASS |
| `node --test tests/mail.test.cjs` | PASS (3/3) |
| `npx prisma migrate deploy` | PASS (8 migrations) |
| `npm run db:seed` twice | PASS (both runs) |
| `node --test tests/seed.test.cjs` | PASS (1/1) |
| `node --test tests/first-slice-e2e.cjs` (headless Edge) | PASS (1/1) |
| Disabled workflow gate and auth tests | PASS (4/4) |
| Enabled order workflow tests in isolated test environment | PASS (2/2) |

These are local test-run results, not a claim that GitHub Actions has passed on the commit containing this documentation. GitHub Actions must run against the pushed commit and its result must be checked separately.

## Staging probe reported

The Render staging probe reported:
- `/api/v1/health`: HTTP 200
- `/api/v1/auth/status`: HTTP 200
- `/api/v1/orders`: HTTP 404 (workflow remains disabled)
- `/api/v1/kitchen/tickets`: HTTP 404 (workflow remains disabled)
- `/`, `/login`, `/register`: HTTP 200

This is a point-in-time HTTP probe, not full staging UAT or proof of live OTP inbox delivery.

## Data preservation

The local development database counts were reported unchanged after verification:
- users: 16
- companies: 1
- outlets: 2
- brands: 3
- bases: 1
- orders: 0

The temporary isolated test database was removed after confirming no active connections. The existing development database and safety backup were not reset or reseeded.

## Remaining externally gated work

1. Obtain written client approval before activating held Week 2 features.
2. Obtain the original menu workbook and written resolutions for unresolved SKU, pricing, classification, packaging, and station mapping conflicts before operational import.
3. Resolve open client decisions, including D-32 and any separately proposed change requests.
4. Complete outstanding Week 2 role/resource coverage, reports, station mapping/migration, and client-approved UAT after the hold is lifted.
5. Complete LogicVeda attendance, weekly dashboard submissions, mentor check-ins, and peer review through the authorized portal and participants. These cannot be represented as completed from repository evidence alone.

## Repository and release status

This evidence file and the authentication timeout correction are committed to the safety branch for review. No merge to `main`, deployment, database reset, secret change, or client-hold bypass is authorized or performed by this commit.
