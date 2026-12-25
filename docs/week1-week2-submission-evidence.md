# TableTurn — Week 1 and Week 2 evidence index

**Team:** LogicVeda Team 14  
**Project:** TableTurn — Bowlful Kitchens Pvt. Ltd.  
**Branch:** `work/week1-week2-completion`

## What this branch contains

This branch contains additive multi-tenant membership and station models, company/outlet/brand scoping, server-enforced outlet and station role checks, two-company isolation tests, CI evidence, and a row-by-row menu workbook audit. It is not complete Week 1/Week 2 delivery: the client menu remains blocked on source-data decisions, Release 1.0 features remain open, and LogicVeda dashboard submissions/peer review/status reporting are not evidenced here.

## Source register

- Bowlful BRD v1.0: mandatory requirements R1–R25, fixed API addresses, acceptance criteria and Annexures A–B.
- Menu workbook: 40 dish rows, 24 base-preparation rows and Notes sheet; source data is not operationally imported.
- Bowlful document formats: bag label and station slip; final print/UAT verification remains open.
- Client clarifications: Veg Mini contents, independent HSR/Whitefield availability, higher app-price rule and late-rider handling. D-32 remains open.
- First Slice and later Release 1.0 requirements are tracked separately. Bowlful Fit and Combo Offers are not approved and are excluded.

## First Slice source evidence

| Requirement | Source location | What is present | What remains |
|---|---|---|---|
| Companies | `src/api.ts`, `prisma/schema.prisma` | Create/view, company Administrator membership, company-scoped staff assignments and cross-company 404 behavior | Existing Bowlful account onboarding and staging verification |
| Outlets | `src/api.ts`, `prisma/schema.prisma` | Company-linked create/view, explicit outlet assignment and scoped reads/writes | Existing Bowlful account onboarding and staging verification |
| Authentication | `src/auth.ts` | Registration OTP, login, sessions, password reset | Fresh real-inbox verification and account-to-tenant onboarding evidence |
| Shared Veg Mini | `prisma/seed.ts`, `prisma/schema.prisma` | One base, three brand links and CompanyBrand ownership gate | Verify live records without modifying them |
| Outlet availability | `OutletBaseStatus`, `src/api.ts` | Independent Veg Mini status per outlet; sold-out mutation restricted to Administrator/Shift Lead | Guest-page propagation and current staging evidence |

## Week 2 implementation

Partially implemented in source and passing the recorded CI run: company/outlet membership, CompanyBrand ownership, station directory and station assignment, role-scoped order/ticket access, cross-company 404 tests and Station role tests. Remaining: full nested-resource review, Shift Lead cancellation/promised-time changes, Viewer reports, client-approved base mapping, staging UAT and dashboard submissions. See [Week 2 readiness](week2-readiness.md).

## Menu workbook audit

The latest workbook copy was reviewed row-by-row. The reconciliation report records 40 dish rows, 24 base rows, duplicate SKU values, missing app prices/packaging, station aliases, veg-classification conflicts, and the client decisions required before import: [menu import reconciliation](menu-import-reconciliation.md). No unresolved row was silently imported.

## Evidence still required

- Implementation CI evidence: [GitHub Actions run 51752088585](https://github.com/csec05e4-debug/TableTurn/actions/runs/51752088585), commit `860d48781a798f398eae2096aa7a8888883966eb` — typecheck, build, mail tests, migrations, repeatable seed, First Slice E2E, order tests and Docker build all passed.
- Latest branch-head CI run 51752088585 passed on the current source commit.
- Staging migration and API evidence using the existing Bowlful records, with no reset or reseed.
- Remaining Packer, Order Desk, Head Chef and Administrator role-matrix coverage, plus full nested-resource audit.
- Staging screenshots/API evidence for the First Slice, without demo or verification-only records.
- LogicVeda dashboard evidence for each Week 1 and Week 2 task submission.
- Required peer-review comments and weekly status/change-request submissions.

Earlier audit notes and prior-session test results are not substitutes for current branch evidence. Record only checks actually run against the submitted commit.


## Latest role-matrix verification (25 Dec 2026)

GitHub Actions run [51753730719](https://github.com/csec05e4-debug/TableTurn/actions/runs/51753730719) passed on commit `875eda318652f90d3381bc3377acbe57bd908dac`: TypeScript check, build, mail tests, migration deploy, idempotent seed, First Slice E2E, order tests and Docker build. Expanded E2E coverage verifies Order Desk order creation without kitchen-ticket access, Head Chef ticket read without station-ready mutation, assigned Station readiness, Packer item verification and handover, and Administrator company/outlet/station management. This remains automated CI evidence only; it is not staging UAT or client acceptance.