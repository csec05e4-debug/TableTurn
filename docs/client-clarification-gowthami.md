# TableTurn Release 1.0 — Final Consolidated Client Clarification Document

**Prepared for:** Gowthami Nimmagalla (LogicVeda Team 14) → Ananya Rao (Bowlful Kitchens Pvt. Ltd.)  
**Date:** 2026-12-27  
**Branch:** `release1/brd-completion`  
**Status:** Ready for client review — **zero values guessed, zero database records modified, zero passwords/secrets included.**

---

## Summary of Genuine Pending Release 1.0 Client Data

> **Before sending — duplicate-question check:** Confirm with Gowthami Nimmagalla whether this separate clarification list was already delivered and acknowledged via email/chat (local workspace contains no sent-mail log). **Do not send duplicate questions.**

| # | Section | Count / Scope | Status |
|---:|---|---|---|
| 1 | Unresolved R24 Menu Workbook Rows | **22 dishes** (`8` duplicate SKU, `6` ambiguous prep time, `8` blank packaging/app price) | **PENDING CLIENT DATA** |
| 2 | `BO110` Veg / Non-Veg Source Conflict | **1 dish** (`ALL_BRANDS` row 16) | **PENDING CLIENT DATA** |
| 3 | Official Client Staff Roster | **Not yet supplied** (local DB holds only developer test accounts — excluded from client questions) | **PENDING CLIENT DATA** |

*(**Resolved — removed from pending questions:** **`D-32`** timer start/stop and four Shift Lead outcomes are **CLIENT ACCEPTED** per Ananya Rao's **26 December 2026, 7:50 PM** message; a 3-strike unlock workflow is **not** required by BRD `R19` [lock + Shift Lead alert only]. All four **BRD §15** open points are reconciled as answered. **Bowlful Fit / `D-40` / `D-41` / `D-42`** and **Combo Offers `CR-001`** remain strictly separate from January Release 1.0.)*

---

## 1. Unresolved R24 Menu Workbook Rows (22 Dishes)

**Source file:** `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx`  
**SHA-256:** `9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971` (`9,781` bytes)  
**Row-level evidence:** [`docs/r24-import-report.md`](r24-import-report.md)

### 1A. Duplicate / Conflicting SKUs (8 Rows — `ERROR`)

| Sheet & Row | Current SKU | Dish Name | Exact Error / Warning | Client Confirmed Value Needed |
|---|---:|---|---|---|
| `ALL_BRANDS` #9 | `BO102` | Paneer Makhani Rice Bowl | Duplicate SKU `BO102` in batch; Invalid prep time format: `"10-12"` | New unique SKU + exact integer prep minutes |
| `ALL_BRANDS` #10 | `BO102` | Thai Green Curry Bowl | Duplicate SKU `BO102` in batch | New unique SKU |
| `ALL_BRANDS` #17 | `BO103` | Rajma Chawal Bowl | Duplicate SKU `BO103` in batch; Invalid prep time format: `"0:12"` | New unique SKU + exact integer prep minutes |
| `ALL_BRANDS` #21 | `BO103` | Veg Mini Thali | Duplicate SKU `BO103` in batch | New unique SKU |
| `ALL_BRANDS` #32 | `BO114` | Egg Curry Rice Bowl | Duplicate SKU `BO114` in batch | New unique SKU |
| `ALL_BRANDS` #33 | `WR125` | Loaded Fries | Duplicate SKU `WR125` in batch; Invalid prep time format: `"10-12"` | New unique SKU + exact integer prep minutes |
| `ALL_BRANDS` #34 | `WR125` | Mushroom Pepper Wrap | Duplicate SKU `WR125` in batch; Missing Zomato & Swiggy app prices | New unique SKU + Zomato & Swiggy prices |
| `ALL_BRANDS` #35 | `BO114` | Cold Coffee | Duplicate SKU `BO114` in batch | New unique SKU |

### 1B. Ambiguous Prep-Time Formats (6 Additional Rows — `ERROR`)

| Sheet & Row | SKU | Dish Name | Exact Error / Warning | Client Confirmed Value Needed |
|---|---:|---|---|---|
| `ALL_BRANDS` #6 | `DE135` | Butter Chicken Dabba | Invalid prep time format: `"0:12"`; Missing packaging code | Exact integer prep minutes + store packaging code |
| `ALL_BRANDS` #8 | `BO105` | Chicken Biryani Bowl | Invalid prep time format: `"0:12"` | Exact integer prep minutes |
| `ALL_BRANDS` #11 | `WR127` | Peri Peri Fries | Invalid prep time format: `"10-12"` | Exact integer prep minutes |
| `ALL_BRANDS` #36 | `WR117` | Paneer Tikka Wrap | Invalid prep time format: `"10-12"`; Missing Zomato & Swiggy app prices | Exact integer prep minutes + Zomato & Swiggy prices |
| `ALL_BRANDS` #37 | `DE136` | Paneer Makhani Dabba | Invalid prep time format: `"10-12"` | Exact integer prep minutes |
| `ALL_BRANDS` #40 | `DE134` | Dal Khichdi Dabba | Invalid prep time format: `"0:12"`; Missing Zomato & Swiggy app prices | Exact integer prep minutes + Zomato & Swiggy prices |

### 1C. Missing Packaging Codes / App Prices (8 Rows — `WARNING`)

| Sheet & Row | SKU | Dish Name | Exact Warning | Client Confirmed Value Needed |
|---|---:|---|---|---|
| `ALL_BRANDS` #2 | `DE132` | Rajma Chawal Dabba | Missing packaging code | Store packaging code |
| `ALL_BRANDS` #7 | `BO107` | Ghee Rice Chicken Sukka Bowl | Missing packaging code | Store packaging code |
| `ALL_BRANDS` #13 | `WR123` | Peri Peri Chicken Wrap | Missing Zomato & Swiggy app prices; Missing packaging code | Zomato price + Swiggy price + packaging code |
| `ALL_BRANDS` #19 | `DE137` | Curd Rice Dabba | Missing Zomato & Swiggy app prices; Missing packaging code | Zomato price + Swiggy price + packaging code |
| `ALL_BRANDS` #23 | `BO113` | Kadai Chicken Bowl | Missing packaging code | Store packaging code |
| `ALL_BRANDS` #27 | `WR118` | Chilli Paneer Wrap | Missing packaging code | Store packaging code |
| `ALL_BRANDS` #31 | `BO101` | Butter Chicken Rice Bowl | Missing packaging code | Store packaging code |
| `ALL_BRANDS` #39 | `WR121` | Aloo Tikki Wrap | Missing packaging code | Store packaging code |

### 1D. Excluded Base Prep (`D-40` Reference)

| Sheet & Row | Base Name | Status | Note |
|---|---:|---|---|
| `BASE_PREPS` #16 | `Kadai masala` | **WARNING (Excluded)** | Excluded from less-oil Bowlful Fit scope (`D-40`). No less-oil variant created. |

---

## 2. `BO110` Veg / Non-Veg Source Conflict

- **Source reference:** `BOWLFUL_BRANDS_MENU_09DEC (1).xlsx`, sheet `ALL_BRANDS`, **Row 16**
- **SKU / Name:** `BO110` — **Chilli Paneer Bowl**
- **Observed conflict:** Source workbook marks `BO110` with a **`Non-Veg`** flag even though the dish name is paneer-based (`Chilli Paneer Bowl`).
- **Current handling:** Preserved as imported in `docs/r24-import-report.md`; guest-menu image (`web/public/images/dishes/chilli-paneer-bowl-bo110.jpg`) depicts vegetarian paneer cubes with bell peppers and rice (no meat). **Not silently overridden.**
- **Client decision requested:** Please confirm in writing whether `BO110` should be classified as **`Veg`** (and confirm all linked bases are vegetarian) or **`Non-Veg`** (and identify the non-veg ingredient/base).

---

## 3. Official Bowlful Kitchens Staff Roster Request

> **Provenance correction (27 Dec 2026):** A read-only audit confirmed that the **16 accounts currently in the local development `/tableturn` database** are **developer / QA / local-admin test accounts**, **not** confirmed Bowlful Kitchens client staff. They have been **removed** from this client clarification document so Ananya Rao is not asked to map developer test accounts.

Please supply Bowlful Kitchens' **official Release 1.0 staff roster** using the template below (via an approved private channel — do **not** send passwords):

Available BRD §6 roles: `ADMIN`, `HEAD_CHEF`, `SHIFT_LEAD`, `ORDER_DESK`, `STATION`, `PACKER`, `VIEWER`, `OPERATOR`.

| # | Staff Name | Official Email | Company | Outlet (`HSR` / `Whitefield`) | Station (if `STATION` role) | BRD Role |
|---:|---|---|---|---|---|---|
| 1 | *To be provided* | *To be provided* | `Bowlful Kitchens Pvt. Ltd.` | *HSR / Whitefield* | *Station name / N/A* | *Role* |

---

## 4. `D-32` & BRD `R19` Reconciliation Note *(No Question Sent — Already Accepted)*

- **`D-32` — `CLIENT ACCEPTED` (26 December 2026, 7:50 PM — Ananya Rao):** Timer start/stop and the four Shift Lead outcomes are marked **CLIENT ACCEPTED** and **removed from pending client blockers**. *(Original `.eml` archive is held externally outside `docs/source/`.)*
- **BRD `R19` scope clarification:** `R19` requires the 3rd-wrong handover **lock and Shift Lead alert** only; a 3-strike unlock workflow is **not** a missing BRD requirement.
- **No action needed from Ananya on `D-32` or `R19` unlock** unless the client requests an enhancement separately.

---

## 5. Additional Informational Note (No Action Needed Right Now)

- **5 confirmed dish images pending quota reset (`DE131`, `DE133`, `DE140`, `WR120`, `WR122`):** Generator quota resets `~2026-12-28T00:49 IST`; all 5 safely display the centered TableTurn emblem fallback until generated or supplied by the client.
- **Native 4K photography (`3840×2160`):** Current 13 verified dish images are `1344×756` JPEG (16:9, non-4K). Confirm if client photography will be supplied or if `1344×756` is acceptable for mobile/web guest menus.
- **Live inbox receipt check (authorized test mailbox):** Render staging accepted registration (`HTTP 202`); recipient-side check confirming `From: TableTurn Team <...>` is pending manual inbox review. *(Email address intentionally omitted from client document.)*
- *(Note: Bowlful Fit & `D-41` are tracked separately in [`docs/d41-and-bowlful-fit-reply.md`](d41-and-bowlful-fit-reply.md) to keep scopes cleanly separated.)*
