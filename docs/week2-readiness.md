# Week 2 Readiness Checklist (Documentation Only — No Implementation Started)

> **Preservation notice:** Documented **First Slice written approval** remains preserved and does **not** automatically authorize Week 2, Bowlful Fit, or Combo Offers (`CR-001`). No Week 2 implementation has been started. All items below await separate written client approval. Source files (`BOWLFUL_BRANDS_MENU_09DEC.xlsx`, `Bowlful-BRD-v1.0.pdf`, `TableTurn_Client_Feedback_Addendum_v3.docx`, corrected Decision Log, and client correspondence) exist externally in the **ChatGPT Library** (not committed in this Git repository) and were not directly accessible from this session.

---

## 1. Requirement-to-Code Checklist

| Requirement | BRD Ref | Current Implementation Status | Evidence from Code / Tests | Remaining Work | Dependency / Approval Needed |
|---|---|---|---|---|---|
| **Multi-company tenant isolation** | R3, §12.1 | **Not implemented** (shared workspace) | `src/api.ts` queries `db.company.findMany()`, `db.outlet.findMany()`, `src/orders.ts` queries `db.order.findMany()` with no `companyId` filter. | Scope **every** company/outlet/order/ticket/user Prisma query by caller's authorized `companyId`; return `404` on cross-company access; add cross-company isolation tests. | Written Week 2 scope approval + Design Doc v1.2. |
| **Company and outlet membership** | R1, R3 | **Not implemented** | `User` model in `prisma/schema.prisma` has `id`, `name`, `email`, `passwordHash`, `role`, `sessions` — no `companyId` or outlet join table. | Add `UserCompany` / `UserOutlet` membership model (additive migration) and backfill plan for existing users without deleting data. | Design Doc v1.2 + decision on single- vs multi-company membership per user. |
| **Outlet and kitchen access restrictions** | R1, R2 | **Partial** | `authenticate` in `src/auth.ts` checks valid JWT + DB `Session`; `ADMIN` check protects `/users` and `/users/:id/role`. No outlet-level guard exists. | Add outlet-level authorization middleware on outlet availability, orders, kitchen tickets, packing, and handover routes; implement brand-day stop when approved. | Written approval of role/outlet permission matrix. |
| **Stations and station assignments** | R5, R13, R14 | **Partial** | `src/orders.ts` maps `"Veg Mini"` → `"Veg Mini Station"` string on `OrderItem`/`StationTicket`. Verified by `tests/orders.test.cjs` (2/2). | Create normalized `Station` table linked to `Outlet` & `Base` (all 24 bases after workbook cleanup), plus staff-to-station assignment and station auth checks. | Resolution of workbook station aliases & 24 base-prep rows. |
| **BRD staff roles and permissions** | §6, R1 | **Partial** | `UserRole` enum currently has `OPERATOR` and `ADMIN` only (`prisma/schema.prisma`). `PATCH /api/v1/users/:id/role` verified in `first-slice-e2e.cjs`. | Add approved BRD §6 roles (`SHIFT_LEAD`, `ORDER_DESK`, `STATION`, `PACKER`, `HEAD_CHEF`, `VIEWER`, `ADMIN`) with server-side route guards and D-32 Shift Lead action rules. | Written approval of role matrix & **D-32** decision. |
| **Data isolation across companies** | R3, §12.1 | **Not implemented** | `GET /api/v1/companies/:id`, `GET /api/v1/outlets/:id`, `GET /api/v1/orders/:id` return records by ID without checking caller's company. | Add server-side ownership checks and automated negative tests verifying cross-company read/write requests return `404`. | Written Week 2 scope approval. |
| **Redis & BullMQ (background jobs)** | Annexure A, R24 | **Not implemented** (reserved) | Not in `package.json` or `compose.yaml`. Explicitly held in `docs/scope-and-decisions.md`. | Add Redis service + BullMQ queues only when approved background jobs (e.g. controlled 40/24 menu import, row reports, D-32 alerts) are implemented. | Written approval to begin menu import / async jobs. |
| **Socket.io (≤2s real-time updates & reconnect catch-up)** | R16, Annexure A | **Not implemented** (15s polling) | `OrdersPage` in `web/src/operations.tsx` refreshes via `setInterval(..., 15000)`. Socket.io is not installed. | Add Socket.io server/client scoped by authenticated `companyId`/`outletId`/`station`, with reconnect state catch-up and latency verification (≤ 2s). | Written approval of real-time ticket/order scope. |

---

## 2. BRD Technology Stack Alignment

| Layer | BRD Required | Current Repository | Status |
|---|---|---|---|
| Frontend | React 18 + TypeScript | React `^18.3.1`, TypeScript `^5.7.2`, Vite `^6.1.0` | Ready |
| Backend | Node.js 22 + TypeScript | `engines.node: "22.x"`, Express `^4.21.2`, TypeScript | Ready *(Docker uses `node:22-alpine`; local host uses Node `v24.19.0`)* |
| Database / ORM | PostgreSQL + Prisma | PostgreSQL 16, Prisma `6.19.0` | Ready |
| Queue / Jobs | Redis + BullMQ | Held — not installed | Pending approval |
| Real-time | Socket.io | Held — not installed | Pending approval |
| Containers / CI / Hosting | Docker, GitHub Actions, Render | `Dockerfile`, `compose.yaml`, `.github/workflows/first-slice.yml`, `render.yaml` | Ready |

---

## 3. Menu Workbook Unresolved Issues (Pre-Import Gate)

Per [scope-and-decisions.md](scope-and-decisions.md) and [traceability.md](traceability.md), `BOWLFUL_BRANDS_MENU_09DEC.xlsx` covers **40 dish rows (`ALL_BRANDS` rows 2–41)** and **24 base-preparation rows (`BASE_PREPS` rows 2–25)** plus **3 `Notes` rows**. The workbook is held externally in the **ChatGPT Library** (not committed to this repository), so automated row-by-row inspection was not possible from this session; no values are invented or silently corrected.

Unresolved issues preserved without silent correction:
- **Duplicate / conflicting SKUs:** `BO102`, `BO103`, `BO114`, `WR125`
- **Missing app prices:** blank app price cells on multiple rows
- **Missing packaging codes:** blank packaging cells on multiple rows
- **Veg / non-veg conflicts:** inconsistent veg markings across rows
- **Station alias mapping:** unstandardized station aliases
- **Prep-time formats:** mixed prep-time formats
- **Missing base metadata:** thalis list "assembly" as a base; actual thali base mappings incomplete

---

## 5. Dependency-Ordered Week 2 Implementation Plan *(Do NOT Start Before Written Approval)*

1. **Company & Outlet Membership Schema** — additive Prisma model (`UserCompany` / `UserOutlet`), safe non-destructive migration, and backfill plan preserving all existing users, companies, outlets, brands, and `Veg Mini`. *(Depends on: Written Week 2 scope approval + Design Doc v1.2.)*
2. **Multi-Tenant Company Isolation** — enforce `companyId` scoping in every Prisma query (`companies`, `outlets`, `orders`, `kitchen/tickets`, `users`), returning `404` on cross-company access (BRD §12.1). *(Depends on: Step 1.)*
3. **Outlet Ownership & Access Control** — outlet-level authorization guards on outlet availability, orders, packing, and handover endpoints. *(Depends on: Steps 1–2.)*
4. **Stations & Station Mappings** — normalized `Station` table linked to `Outlet` and `Base` (all 24 bases after workbook conflict cleanup) plus staff-to-station assignment. *(Depends on: Workbook station alias resolution.)*
5. **BRD §6 Staff Roles & Permissions** — extend `UserRole` to approved roles (`SHIFT_LEAD`, `ORDER_DESK`, `STATION`, `PACKER`, `HEAD_CHEF`, `VIEWER`, `ADMIN`) with server-side route guards and D-32 Shift Lead actions. *(Depends on: Role matrix approval + D-32 decision.)*
6. **Redis + BullMQ** — add Redis service & BullMQ queues for approved background jobs (40/24 menu import, row reports, D-32 alerts). *(Depends on: Written approval for async jobs.)*
7. **Socket.io Real-Time Updates** — replace 15s polling with authenticated, tenant/outlet/station-scoped Socket.io events (≤ 2s target + reconnect catch-up). *(Depends on: Steps 2–4 + written real-time approval.)*
8. **Automated Isolation & Permission Tests** — cross-company `404` tests, outlet-access denial tests, role-permission matrix tests, station-assignment tests, and Socket.io reconnect/latency tests. *(Depends on: Steps 2–7.)*

## 6. Verification Layer Distinction
- **Code implemented** ≠ **Automated-test verified** ≠ **Live staging verified** ≠ **Client accepted**.
- HTTP `200`/`401` responses verify only route reachability and auth perimeter — they do **not** verify DB records, tenant isolation, inbox delivery, or client acceptance.
- **First Slice approval boundary** ([docs/scope-and-decisions.md](scope-and-decisions.md)): covers Companies, Outlets, Auth/Login/Registration/OTP/Password Reset, single shared `Veg Mini` base linked to 3 brands, independent outlet availability, and repeatable demo seed — **not** multi-company tenant isolation or outlet-scoped authorization (those belong to **Week 2 / Release 1.0**).

## 4. Remaining Blockers Before Week 2 Implementation
1. Original **Bowlful Fit assessment** (exact less-oil base list + verbatim 5 assumptions).
2. Approved **Design Document v1.2** and complete **`D-01`–`D-39`** decision log.
3. Written decision on **D-32** (Shift Lead post-30-min action & handover lock-release policy).
4. Original **`BOWLFUL_BRANDS_MENU_09DEC.xlsx`** and resolutions for duplicate SKUs, missing prices/packaging, veg conflicts, station aliases, prep times, and thali base mappings.
5. Written approval of exact Week 2 scope and confirmation that **Bowlful Fit** and **Combo Offers (`CR-001`)** remain pending/deferred.
6. Confirming Render staging Gmail API delivery logs and populating `Bowlful Kitchens Pvt. Ltd.`, `HSR`, and `Whitefield` on Render (if not yet added).
7. Merging `deploy/tableturn-app` into `main` via approved PR review.
