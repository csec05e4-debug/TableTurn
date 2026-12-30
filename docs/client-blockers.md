# TableTurn Client Blockers & Pending Decisions

**Branch:** `release1/brd-completion`  
**Audit date:** 2026-12-30  
**Policy:** Zero client data, prices, SKU resolutions, staff assignments, dates, or approvals are invented or guessed.

**Latest client correspondence (30 Dec 2026):** Ananya Rao clarified that numeric daily-limit enforcement is not part of the Bowlful Fit request and remains undecided; Team 14 must not implement it on her behalf. Bowlful Fit remains not accepted and outside January because effort figures conflict, the release date is unconfirmed, and the less-oil bases lack final YES/NO approval. Her 29 Dec 2026, 2:49 pm reply separately identified the 22 menu rows, staff roster, daily-report decisions, Dinner-Rush UAT scenarios and dish images as Release 1.0 matters for a separate decision list; that promised row-by-row list is not present in the saved correspondence inspected here. Do not treat either message as approval of unresolved items.

---

## 1. Unresolved R24 Menu Workbook Rows (22 Dishes + 1 Base Exclusion)

Source: `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` (SHA-256 `9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971`).  
Full 64-row details: [`docs/r24-import-report.md`](r24-import-report.md).

### A. Duplicate SKUs (8 dish rows — `ERROR`)
| Row | SKU | Dish | Issue | Decision Required |
|---:|---|---|---|---|
| 9 | `BO102` | Paneer Makhani Rice Bowl | Duplicate SKU + prep `10-12` | Assign unique SKU & exact integer prep minutes |
| 10 | `BO102` | Thai Green Curry Bowl | Duplicate SKU | Assign unique SKU |
| 17 | `BO103` | Rajma Chawal Bowl | Duplicate SKU + prep `0:12` | Assign unique SKU & confirm prep minutes |
| 21 | `BO103` | Veg Mini Thali | Duplicate SKU | Assign unique SKU |
| 32 | `BO114` | Egg Curry Rice Bowl | Duplicate SKU | Assign unique SKU |
| 33 | `WR125` | Loaded Fries | Duplicate SKU + prep `10-12` | Assign unique SKU & exact integer prep minutes |
| 34 | `WR125` | Mushroom Pepper Wrap | Duplicate SKU + blank app prices | Assign unique SKU & Zomato/Swiggy prices |
| 35 | `BO114` | Cold Coffee | Duplicate SKU | Assign unique SKU |

### B. Ambiguous Prep Times (6 additional dish rows — `ERROR`)
| Row | SKU | Dish | Original Value | Additional Warning | Decision Required |
|---:|---|---|---|---|---|
| 6 | `DE135` | Butter Chicken Dabba | `0:12` | Blank packaging code | Confirm integer minutes + packaging code |
| 8 | `BO105` | Chicken Biryani Bowl | `0:12` | — | Confirm integer minutes |
| 11 | `WR127` | Peri Peri Fries | `10-12` | — | Confirm exact integer minutes |
| 36 | `WR117` | Paneer Tikka Wrap | `10-12` | Blank Zomato/Swiggy prices | Confirm minutes + app prices |
| 37 | `DE136` | Paneer Makhani Dabba | `10-12` | — | Confirm exact integer minutes |
| 40 | `DE134` | Dal Khichdi Dabba | `0:12` | Blank Zomato/Swiggy prices | Confirm minutes + app prices |

### C. Blank Packaging / App Price Warnings (8 dish rows — `WARNING`)
| Row | SKU | Dish | Warning | Decision Required |
|---:|---|---|---|---|
| 2 | `DE132` | Rajma Chawal Dabba | Missing packaging code | Provide store packaging code |
| 7 | `BO107` | Ghee Rice Chicken Sukka Bowl | Missing packaging code | Provide store packaging code |
| 13 | `WR123` | Peri Peri Chicken Wrap | Missing app prices + packaging code | Provide Zomato/Swiggy prices + packaging code |
| 19 | `DE137` | Curd Rice Dabba | Missing app prices + packaging code | Provide Zomato/Swiggy prices + packaging code |
| 23 | `BO113` | Kadai Chicken Bowl | Missing packaging code | Provide store packaging code |
| 27 | `WR118` | Chilli Paneer Wrap | Missing packaging code | Provide store packaging code |
| 31 | `BO101` | Butter Chicken Rice Bowl | Missing packaging code | Provide store packaging code |
| 39 | `WR121` | Aloo Tikki Wrap | Missing packaging code | Provide store packaging code |

### D. Confirmed Source Exclusion (`D-40`) & Veg/NV Check
- **`BASE_PREPS` row 16 — `Kadai masala`:** Explicitly **excluded** from less-oil Bowlful Fit scope (`D-40`). Preserved as `WARNING` without creating a less-oil variant.
- **`ALL_BRANDS` row 16 — `BO110` (*Chilli Paneer Bowl*):** Workbook carries a `Non-Veg` source flag while the dish is paneer-based. Confirm whether source flag should be updated to `Veg`.

---

## 2. Existing 16-User Mapping (`BLOCKED BY CLIENT`)

- Local `/tableturn` contains **16 existing `User` records** (15 `OPERATOR`, 1 `ADMIN`).
- No authoritative CSV, correspondence, or LogicVeda export specifying explicit `companyId`, `outletId`, `assignedStation`, or BRD §6 role assignments exists in the workspace.
- **Safety behavior implemented:** Legacy users with `companyId = null` fail closed (`[]` / `404`) when 2+ companies exist, preventing cross-company leaks without inventing assignments.
- **Required from client:** Signed mapping table (`email`, `company`, `outlet`, `role`, optional `station`).

---

## 3. Bowlful Fit (`D-40` / `D-41` / `D-42`) & Deferred Change Requests (`DEFERRED BY CLIENT`)

- **Kept strictly separate from January Release 1.0.**
- **`D-32` status:** **CLIENT ACCEPTED** (26 December 2026, 7:50 PM — Ananya Rao: timer start/stop & four Shift Lead outcomes accepted). **Removed from pending client blockers.**
- **BRD `R19` scope:** Requires lock + Shift Lead alert only; a 3-strike unlock procedure is **not** a missing BRD requirement.
- **BRD §15 (four open points):** Reconciled as **answered** across client messages.
- **Bowlful Fit (`D-41` / `D-42`):** Tracked separately in [`docs/d41-and-bowlful-fit-reply.md`](d41-and-bowlful-fit-reply.md); **`D-40` Kadai masala** excluded; **Combo Offers (`CR-001`)** deferred outside January Release 1.0.

---

## 4. Client clarification received 30 December 2026

| Item | Owner | Status | Next action |
|---|---|---|---|
| Numeric daily-limit enforcement | Team 14 (scope log); Ananya Rao if separately proposed | **Not decided; not part of Bowlful Fit.** | Do not implement or invent a cap/reset rule. If later raised as a separate Release 1.0 requirement, obtain written scope and acceptance criteria first. |
| Bowlful Fit January scope | Team 14 | **Not accepted; outside January 2027.** | Keep out of January implementation and publication. |
| Bowlful Fit effort estimate | Team 14 Delivery + Engineering (named individual owner not recorded) | **Open; 14/21/33 person-day figures conflict.** | Reconcile overlap and scope, then issue one defensible estimate with assumptions; do not present 33 as a validated commitment. |
| Bowlful Fit release date | Team 14 Delivery (named individual owner not recorded) | **No confirmed date.** | Reforecast only after owners, capacity and dependencies are validated; do not promise 2 Feb or 15 Feb. |
| Less-oil bases | Team 14 Product/Operations (named individual owner not recorded) | **No final client YES/NO.** | Keep all variants and nutrition values unpublished until explicit item-by-item approval and verified recipe/nutrition inputs. |

## 5. External / Operational Verifications Pending

**Do not re-open resolved decisions:** D-32 timer start/stop and four Shift Lead outcomes were accepted by Ananya on 26 Dec 2026 at 7:50 pm. Bowlful Fit remains explicitly not accepted and outside January Release 1.0. Combo Offers remain deferred.

1. **Live OTP inbox receipt confirmation:** `POST /api/v1/register` on Render staging returned `HTTP 202` with zero Gmail API errors in Render logs for the authorized test mailbox *(address redacted from client docs)*. Final recipient-side inbox confirmation (including rendered `From: TableTurn Team <...>`) requires checking the recipient inbox. *(Auth/OTP code was intentionally left untouched in this task.)*
2. **Staging `ENABLE_ORDER_WORKFLOWS` activation:** The variable key exists on Render staging (`https://tableturn-staging-8nf4.onrender.com`), but the safe environment audit exposes names only, not its value. Do not assume it is unset or enabled. Verify `/api/v1/health` reports `orderWorkflowsEnabled: false` and keep workflows disabled until written client authorization; `/api/v1/orders` and `/api/v1/kitchen/tickets` must remain gated with `404`.
3. **Production/staging DB migration approval:** Migration `20261226220000_release1_foundation` is verified in CI/disposable DBs; apply to Render staging only with explicit deployment/migration sign-off. Current live Render deploy is still commit `49404328`; current PR head is not live.
4. **Held / conditional dish images & native 4K upgrade:** `15` of `18` confirmed SKUs are generated and verified at `1344×756` JPEG (non-4K). `WR120`, `DE131`, and `WR122` are completed and wired. `BO110` and `DE133` remain held for source Veg/Non-Veg confirmation; `DE140` remains conditional because the workbook marks `LIVE = N`. Native `3840×2160` (4K) assets are not produced by the current image-generation model. See [`docs/menu-image-mapping.md`](menu-image-mapping.md).
