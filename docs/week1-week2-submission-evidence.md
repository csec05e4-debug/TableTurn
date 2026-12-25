# TableTurn — Week 1 Evidence Pack

**Team:** LogicVeda Team 14  
**Project:** TableTurn — Bowlful Kitchens Pvt. Ltd.

## Source coverage
- Bowlful BRD v1.0: R1–R25, fixed API addresses, acceptance criteria and Annexures A–B.
- Menu workbook: 40 dish rows, 24 base-preparation rows and Notes sheet.
- Bowlful document formats: bag label and station slip.
- Client clarifications: shared Veg Mini, independent HSR/Whitefield availability, higher app price rule, late-rider handling and open D-32.

## First Slice evidence map

| Requirement | Repository evidence | Submission check |
|---|---|---|
| Company create/view | `src/api.ts`, `tests/slice.test.cjs` | Re-run current branch tests |
| Outlet create/view linked to company | `prisma/schema.prisma`, `src/api.ts` | Verify HSR and Whitefield records |
| Registration, login, OTP and reset | `src/auth.ts`, `src/mail.ts`, auth tests | Attach current inbox/API evidence |
| One shared Veg Mini linked to three brands | `prisma/schema.prisma`, `prisma/seed.ts` | Verify one base ID and three links |
| Independent outlet availability | `OutletBaseStatus`, `src/api.ts` | Verify HSR change does not alter Whitefield |

## Scope boundary
The First Slice is not the complete BRD Release 1.0. Tenant isolation, outlet membership, normalized stations, BRD §6 staff roles, full menu loading, guest ordering, reporting and real-time workflows are separate requirements. Bowlful Fit and Combo Offers / CR-001 remain unapproved change requests and are excluded.

## Evidence still required for final submission
- Current passing CI run and commit SHA.
- Current API and isolated integration-test output.
- Staging screenshots for company, outlets, shared base and outlet-specific availability.
- LogicVeda dashboard screenshots showing Week 1 task submissions.

Earlier audit notes are not a substitute for fresh test output. Mark an item verified only after attaching the current run evidence.
