# TableTurn — Week 2 Readiness and Implementation Record

**Team:** LogicVeda Team 14  
**Project:** TableTurn — Bowlful Kitchens Pvt. Ltd.  
**Working branch:** `work/week1-week2-completion`

## Target
Implement the mandatory multi-company foundation in LogicVeda BRD Annexure A.2: several restaurant companies share one installation, each company's records remain isolated, and a request for another company's record returns `404 Not Found`.

## Current gaps found in source

| Requirement | Current source finding | Required implementation |
|---|---|---|
| Company membership | `User` has no company membership relation | Add explicit user-company membership |
| Outlet membership | `User` has no outlet assignment relation | Add outlet membership and access checks |
| Tenant isolation | Company and outlet endpoints query records globally | Scope every read/write by authenticated membership |
| Cross-company 404 | Company/outlet ID routes use global lookups | Return the same 404 for absent and unauthorized tenant records |
| Orders and tickets | `src/orders.ts` queries globally | Scope orders through caller company/outlet membership |
| Stations | Station is free text on order items/tickets | Normalize station records and base-to-station mapping |
| Staff roles | Global `OPERATOR` and `ADMIN` only | Add company-scoped BRD §6 roles and permissions |
| Automated security tests | Current tests cover perimeter and single-workspace flows | Add two-company, outlet-membership and role-matrix tests |

## Non-destructive constraints
- Preserve all existing Company, Outlet, User, Order, OrderItem, StationTicket, Brand, Base and availability records.
- Use additive migrations only; never reset, truncate or reseed operational data.
- Backfill existing users only to the existing Bowlful company/outlets; never grant access to future companies.
- Keep platform administrator access separate from company-scoped staff permissions.
- Scope every tenant-owned read and mutation, including nested relations.
- A cross-company ID must return 404 and reveal no record data.
- Do not infer workbook station aliases; unresolved mappings remain explicitly open.

## Completion gates
1. Fresh and upgrade migrations pass.
2. Existing record IDs and counts remain unchanged after migration.
3. Company A cannot list/read/create/update Company B's outlets, orders, stations or tickets.
4. Outlet membership and company-wide access are tested.
5. Each BRD §6 role is checked against an explicit permission matrix.
6. Cross-company IDs return 404.
7. Type check, production build, migration tests and full isolated integration tests pass.
8. CI passes on this branch.
9. Staging verification and client UAT are recorded separately.

## Release boundary
This is an isolated working branch. It is not merged to `main`, deployed to Render or represented as client-approved. The complete approved Design Document v1.2 / D-01–D-39 record and several operational decisions remain outstanding. Bowlful Fit and Combo Offers are excluded.
