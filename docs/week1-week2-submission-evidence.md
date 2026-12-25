# TableTurn — Week 1 and Week 2 evidence index

**Team:** LogicVeda Team 14  
**Project:** TableTurn — Bowlful Kitchens Pvt. Ltd.  
**Branch:** `work/week1-week2-completion`

## What this branch contains

This branch contains evidence/readiness documentation and one narrow order-state guard correction. It does not contain the Week 2 multi-tenant implementation. Do not describe this branch as completed Week 1/Week 2 delivery until code, tests, current CI evidence and LogicVeda dashboard submissions are present.

## Source register

- Bowlful BRD v1.0: mandatory requirements R1–R25, fixed API addresses, acceptance criteria and Annexures A–B.
- Menu workbook: 40 dish rows, 24 base-preparation rows and Notes sheet; source data is not operationally imported.
- Bowlful document formats: bag label and station slip; final print/UAT verification remains open.
- Client clarifications: Veg Mini contents, independent HSR/Whitefield availability, higher app-price rule and late-rider handling. D-32 remains open.
- First Slice and later Release 1.0 requirements are tracked separately. Bowlful Fit and Combo Offers are not approved and are excluded.

## First Slice source evidence

| Requirement | Source location | What is present | What remains |
|---|---|---|---|
| Companies | `src/api.ts`, `prisma/schema.prisma` | Create/view API and Company model | Tenant authorization and cross-company isolation |
| Outlets | `src/api.ts`, `prisma/schema.prisma` | Create/view and company relation | User/outlet assignment and scoped access |
| Authentication | `src/auth.ts` | Registration OTP, login, sessions, password reset | Fresh real-inbox verification and account-to-tenant onboarding evidence |
| Shared Veg Mini | `prisma/seed.ts`, `prisma/schema.prisma` | One base and three brand links | Verify live records without modifying them |
| Outlet availability | `OutletBaseStatus`, `src/api.ts` | Independent Veg Mini status per outlet | Guest-page propagation and current staging evidence |

## Week 2 implementation

Not yet implemented on this branch. See [Week 2 readiness](week2-readiness.md) for the exact schema, authorization, role, station and test gates. Do not submit the documentation checklist as evidence of code completion.

## Menu workbook audit

The latest workbook copy was reviewed row-by-row. The reconciliation report records 40 dish rows, 24 base rows, duplicate SKU values, missing app prices/packaging, station aliases, veg-classification conflicts, and the client decisions required before import: [menu import reconciliation](menu-import-reconciliation.md). No unresolved row was silently imported.

## Evidence still required

- Implementation CI evidence: [GitHub Actions run 51750183845](https://github.com/csec05e4-debug/TableTurn/actions/runs/51750183845), commit `9e27586cd1005c66fa2075dcc13690e0c0c0fb03` — typecheck, build, mail tests, migrations, repeatable seed, First Slice E2E, order tests and Docker build all passed. Later commits in this branch update documentation only.
- Fresh output from `npm run check` and `npm run build`.
- Disposable-database migration and integration-test output.
- Automated Company A / Company B isolation tests and staff-role matrix.
- Staging screenshots/API evidence for the First Slice, without demo or verification-only records.
- LogicVeda dashboard evidence for each Week 1 and Week 2 task submission.
- Required peer-review comments and weekly status/change-request submissions.

Earlier audit notes and prior-session test results are not substitutes for current branch evidence. Record only checks actually run against the submitted commit.
