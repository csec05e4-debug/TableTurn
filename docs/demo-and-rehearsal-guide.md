# TableTurn Release 1.0 — Demo Script & Four-Member Presentation Plan

> **Video target:** Under **8 minutes** (planned runtime: **7 min 15 sec**).  
> **Git contribution transparency:** Repository history (`git shortlog -sn --all`) currently records **129 commits authored by `KOPPADI JAYA RAJU`**. No fabricated commit authorship is claimed below; the four slots are **proposed Team 14 presentation assignments** for the live walkthrough.

---

## Timed Walkthrough (`7:15` total)

| Time | Presenter Slot | Focus & Modules Owned in Demo | Live Action | Tests Proving It |
|---|---|---|---|---|
| `0:00–1:45` | **Member 1** — Auth, Isolation & Catalog | `src/auth.ts`, `src/permissions.ts`, `src/api.ts`, `src/catalog.ts` | Sign in, show HSR vs Whitefield, shared `Veg Mini` across 3 brands, toggle HSR sold-out (Whitefield stays open), show Switch-off list | `tests/auth.test.cjs`, `tests/release1.test.cjs`, `tests/security-integration.test.cjs` |
| `1:45–3:45` | **Member 2** — Real-Time Orders & Station Screens | `src/orders.ts`, `src/realtime.ts`, `web/src/operations.tsx` | Create Direct & Zomato orders (with app handover code), show `< 2s` live update on matching station only, simulate disconnect → create ticket → reconnect recovery | `tests/orders.test.cjs`, `tests/weekly-tasks.test.cjs` |
| `3:45–5:30` | **Member 3** — Packing, Printing, Handover & `D-32` | `src/orders.ts` (`pack-item`, `handover`), `web/src/operations.tsx`, `src/queue.ts` | Reject wrong brand in Packing, verify valid item, preview `Print labels`, show masked `••xx` code, show 3-strike lock + Shift Lead alert, explain `D-32` 15m/30m reminders | `tests/uat-dinner-rush.test.cjs`, `tests/release1-workstreams.test.cjs`, `tests/queue.test.cjs` |
| `5:30–7:15` | **Member 4** — BullMQ Imports, Closed-Day Reports & Happy Hour | `src/importProcessor.ts`, `src/imports.ts`, `src/reports.ts`, `src/happyHour.ts`, `web/src/release1.tsx` | Stage menu batch via BullMQ (`VALID`/`WARNING`/`ERROR`), repeat import (0 duplicates), show HSR/group Daily Summary + `Close day` snapshot, show Happy Hour disabled-by-default rule | `tests/weekly-tasks.test.cjs`, `tests/release1-workstreams.test.cjs` |

---

## Likely Client Questions & Honest Answers
1. **"Why are 22 menu rows still held?"** — Source workbook has duplicate SKUs (`BO102`, `BO103`, `BO114`, `WR125`), blank app prices/packaging, ambiguous prep times (`0:12`, `10-12`), and `VEG/NV` conflicts; Team 14 never guesses menu data.
2. **"Is Happy Hour active in production?"** — No. The configurable engine and `ADMIN`-only API exist and default to `active: false` behind `ENABLE_HAPPY_HOUR=true` until Bowlful approves schedule, dishes, and discounts.
3. **"Can a closed day be silently edited?"** — No. `ClosedDaySnapshot` uses a unique `scopeKey` (`409` on duplicate/concurrent close). Corrections are stored separately as audited `ClosedDayAdjustment` rows.
4. **"What about Bowlful Fit and Combo Offers?"** — Strictly deferred outside January Release 1.0 (`D-40`–`D-42`, `CR-001`).
5. **"Are all 16 local DB accounts Bowlful staff?"** — No (`0/16`). We will onboard only the official Bowlful Kitchens roster.

> **Recording note:** Automated video capture is not available in this headless CLI session; use this timed script directly for OBS/Zoom recording (`≤ 8 min`).
