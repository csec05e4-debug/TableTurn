# TableTurn Release 1.0 — Engineering Status
**Status date:** 31 December 2026  
**Repository:** https://github.com/csec05e4-debug/TableTurn  
**Release branch:** `release1/brd-completion`  
**Current verified head:** `894ca80ebe6f9b72f523852553edd8a39ed90b98`  
**Primary review:** [PR #4](https://github.com/csec05e4-debug/TableTurn/pull/4)

> This is an engineering evidence snapshot, not client acceptance, a production release, or permission to deploy.

## Verified engineering evidence
- GitHub Actions run [#342](https://github.com/csec05e4-debug/TableTurn/actions/runs/52786071280) completed successfully on the exact branch head above.
- All 18 verification steps passed: dependency install, Prisma generation, TypeScript checks, production build, mail and queue tests, migration deploy, repeatable seed, E2E, automated Dinner-Rush scenarios, security integration, weekly tasks, Release 1 workstream tests, and Docker build.
- The current implementation includes tenant/company isolation, role checks, shared catalog/base links, outlet-level availability, station-scoped Socket.io updates and reconnect recovery, BullMQ menu-import processing, daily reports/closed-day snapshots, printable labels/slips, and D-32 late-rider handling.
- D-32 was accepted by Ananya Rao on 26 December 2026; it is not an outstanding client decision.
- Bowlful Fit and Combo Offers remain outside January Release 1.0. Numeric daily-limit enforcement is not approved and must not be implemented.

## External acceptance and release gates
These cannot be truthfully closed by code changes or automated CI alone.

| Gate | Current evidence | Required closure |
|---|---|---|
| R24 menu workbook | 22 dish rows held; duplicate SKUs, missing app prices/packaging, prep-time formats, veg/NV conflicts, and station/base mappings need authoritative correction | Client-approved corrected workbook; then import and verify |
| Staff access | 16 existing users preserved; no guessed client mappings applied | Official 16-person roster with role, outlet, and station |
| Reporting | Code exists; timezone/business-date boundary and cancelled-order treatment remain unconfirmed | Written client rules, then configure and test |
| Dinner-Rush UAT | Automated scenarios pass in CI | Human execution and client sign-off for all five scenarios |
| Printing | Bag labels and station slips implemented | Physical printer test and sign-off |
| Email OTP | Mail integration tests pass; recipient delivery is not proven by provider/API acceptance | Separate recipient-inbox proof for registration and password-reset OTP |
| Staging | Render service follows the release branch, but the latest listed live deployment is older commit `49404328fadd2f09a059c33071e2e6f1da612255` | Approved deployment of the current head, then live health and workflow verification |
| Release | PR #4 remains Draft, open, and unmerged | Client acceptance and explicit release approval |

## Release controls
- Keep PR #4 Draft and unmerged while the above gates remain open.
- Do not deploy or enable order workflows without the required written authorization.
- Preserve existing database records, migrations, seed data, environment settings, and assets.
- Do not fabricate menu corrections, staff mappings, inbox receipts, printer results, UAT sign-offs, or client approval.
- Do not treat automated tests as a substitute for human kitchen UAT.

## Current conclusion
**Engineering CI is green on the current branch head. Full client acceptance and release completion are not yet verified.** The exact remaining work is listed above and in [the BRD requirement audit](32-requirement-audit.md), [decision log](decisions.md), and [release checklist](release1-deployment-checklist.md).
