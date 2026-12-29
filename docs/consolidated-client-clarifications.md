# TableTurn Release 1.0 — Consolidated Client Clarifications (Forward-Ready)

**Prepared for:** Gowthami Nimmagalla (LogicVeda Team 14) → Ananya Rao (Bowlful Kitchens Pvt. Ltd.)  
**Date:** 2026-12-29  
**Branch:** `release1/brd-completion` (engineering code head verified before this documentation refresh: `2a2bb85`; see PR #4 for current head)  
**Source Workbook:** `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` — sheet `ALL_BRANDS` (`40` rows, SHA-256 `9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971`)  
**Privacy note:** **Zero personal/test email addresses, passwords, hashes, tokens, or secrets.** Local developer test accounts are excluded and never treated as client staff.

---

## Status Classification Key

- **BRD Requirement:** Mandatory Release 1.0 rule from `Bowlful BRD v1.0, LV/DEL/BRD/2026-144` (14 Dec 2026).
- **Client-Confirmed Decision:** Already answered/accepted — **no question asked here.**
- **Unresolved Client Confirmation:** Needs written confirmation from Bowlful Kitchens before import or live menu publication.
- **Deferred / Out-of-Scope Item:** Excluded from January Release 1.0 — tracked separately.

---

## 1. Workbook-Wide `VEG/NV` & `LIVE` Confirmation (`15` Committed + `3` Pending/Held Image SKUs)

**Why confirmation is needed:** BRD `R6` requires every dish's Veg/Non-Veg classification to match all linked bases, and `R8` controls which approved dishes appear on live guest menus. Multiple vegetarian-named dishes carry `Non-Veg`/`NV` flags in column `J` of `ALL_BRANDS`, and several rows carry `LIVE = N` in column `K`.  
**What is blocked:** Live guest-menu publication, vegetarian validation, and image activation for held SKUs (`BO110`, `DE133`, `DE140`).

### 1A. `15` Committed Image SKUs (`ALL_BRANDS` — exact original cell values)

| Row | SKU | Brand | Dish | `BASE_PREP` | Site / App (₹) | `PREP_TIME` | `PACKAGING` | Orig `VEG/NV` | Orig `LIVE` | Confirmation Needed |
|---:|---|---|---|---|---|---|---|---|---|---|
| 3 | `DE138` | Desi Dabba | Gulab Jamun (2) | `Dessert` | `79` / `89` | `12` | `DD-3CP` | **`Non-Veg`** | `Y` | Confirm `Veg` vs `Non-Veg` (dessert flagged `Non-Veg`) |
| 4 | `DE130` | Desi Dabba | Veg Deluxe Thali | `Thali assembly` | `279` / `293` | `18` | `DD-5CP` | **`NV`** | **`N`** | Confirm `Veg` vs `Non-Veg` + confirm `LIVE = N` |
| 5 | `WR124` | WrapStreet | Kadai Chicken Wrap | `Kadai masala` | `209` / `219` | `12` | `WS-FOIL` | `Non-Veg` | `Y` | Clean (no conflict) |
| 12 | `BO104` | Bowlful | Chole Rice Bowl | `CHOLE` | `189` / `198` | `12 min` | `BWL-750` | **`Non-Veg`** | `Y` | Confirm `Veg` vs `Non-Veg` (`CHOLE` flagged `Non-Veg`) |
| 14 | `BO115` | Bowlful | Mushroom Pepper Bowl | `PEPPER MASALA` | `219` / `229` | `15 mins` | `BWL750` | `veg` | **`N`** | Confirm whether `LIVE = N` should remain hidden |
| 15 | `BO106` | Bowlful | Veg Biryani Bowl | `Veg biryani` | `219` / `230` | `12 min` | `BWL-750` | **`NV`** | **`N`** | Confirm `Veg` vs `Non-Veg` + confirm `LIVE = N` |
| 18 | `WR119` | WrapStreet | Chicken Sukka Wrap | `Chicken sukka` | `209` / `219` | `12` | `WS-BOX` | `Non-Veg` | `Y` | Clean (no conflict) |
| 20 | `WR120` | WrapStreet | Egg Bhurji Wrap | `EGG BHURJI` | `149` / `149` | `12` | `foil+bag` | `NV` | `Y` | Clean (`NV` matches egg) |
| 22 | `BO109` | Bowlful | Schezwan Fried Rice Bowl | `Schezwan sauce` | `209` / `209` | `12 min` | `BWL750` | **`NV`** | `Y` | Confirm `Veg` vs `Non-Veg` (fried rice flagged `NV`) |
| 24 | `DE131` | Desi Dabba | Chicken Thali | `Thali assembly` | `319` / `329` | `18` | `DD-5CP` | `Non-Veg` | `Y` | Clean (no conflict) |
| 25 | `WR116` | WrapStreet | Butter Chicken Wrap | `Butter chicken gravy` | `199` / `209` | `12` | `foil+bag` | `Non-Veg` | **`N`** | Confirm whether `LIVE = N` should remain hidden |
| 26 | `DE139` | Desi Dabba | Gajar Halwa | `Dessert` | `109` / `119` | `12 min` | `DD-3CP` | **`NV`** | **`N`** | Confirm `Veg` vs `Non-Veg` (dessert flagged `NV`) + `LIVE = N` |
| 28 | `BO112` | Bowlful | Curd Rice Bowl | `Curd rice` | `139` / `149` | `12m` | `bowl 750ml` | `Veg` | `Y` | Clean (no conflict) |
| 30 | `WR122` | WrapStreet | Falafel Wrap | `Falafel` | `179` / `189` | `12m` | `foil+bag` | `Veg` | `Y` | Clean (no conflict) |
| 38 | `BO111` | Bowlful | Dal Khichdi Bowl | `DAL KHICHDI` | `169` / `179` | `12m` | `BWL-750` | `veg` | `Y` | Clean (no conflict) |

### 1B. `3` Pending / Held Image SKUs (`ALL_BRANDS` — exact original cell values)

| Row | SKU | Brand | Dish | `BASE_PREP` | Site / App (₹) | `PREP_TIME` | `PACKAGING` | Orig `VEG/NV` | Orig `LIVE` | Confirmation / Action Needed |
|---:|---|---|---|---|---|---|---|---|---|---|
| 16 | `BO110` | Bowlful | Chilli Paneer Bowl | `Chilli paneer` | `229` / `240` | `15 mins` | `BWL750` | **`Non-Veg`** | **`N`** | **Image held untracked.** Confirm `Veg` vs `Non-Veg` + `LIVE = N` |
| 20 | `WR120` | WrapStreet | Egg Bhurji Wrap | `EGG BHURJI` | `149` / `149` | `12` | `foil+bag` | `NV` | `Y` | Clean (`NV` matches egg) — image pending quota reset |
| 24 | `DE131` | Desi Dabba | Chicken Thali | `Thali assembly` | `319` / `329` | `18` | `DD-5CP` | `Non-Veg` | `Y` | Clean — image pending quota reset |
| 29 | `DE133` | Desi Dabba | Chole Kulche Dabba | `Chole` | `189` / `198` | `12m` | `DD-5CP` | **`Non-Veg`** | `Y` | **Image held.** Confirm `Veg` vs `Non-Veg` (`Chole` flagged `Non-Veg`) |
| 41 | `DE140` | Desi Dabba | Masala Chaas | `Beverage` | `59` / `69` | `12m` | `BTL-300` | `Veg` | **`N`** | **Conditional asset only:** confirm whether `DE140` should be live on guest menu |

---

## 2. All `22` Unresolved R24 Menu Rows (`ALL_BRANDS`)

**Why confirmation is needed:** BRD `R4`, `R6`, `R7`, `R17`, and `R24` require unique SKUs, valid integer prep times, approved app prices, packaging codes, and consistent Veg/Non-Veg flags.  
**What is blocked:** Importing these `22` rows into the Release 1.0 catalog (never auto-corrected or guessed).

| Row | SKU | Brand | Dish | Site / App (₹) | `PREP_TIME` | `PACKAGING` | `VEG/NV` | `LIVE` | Issue Category | Exact Confirmation Needed |
|---:|---|---|---|---|---|---|---|---|---|---|
| 2 | `DE132` | Desi Dabba | Rajma Chawal Dabba | `179` / `188` | `12` | *(blank)* | **`Non-Veg`** | `N` | Missing packaging + `VEG/NV` | Packaging code + confirm `Veg` vs `Non-Veg` + `LIVE` |
| 6 | `DE135` | Desi Dabba | Butter Chicken Dabba | `269` / `279` | **`0:12`** | *(blank)* | `non veg` | `Y` | Prep format + missing packaging | Integer prep minutes + packaging code |
| 7 | `BO107` | Bowlful | Ghee Rice Chicken Sukka Bowl | `279` / `289` | `12 min` | *(blank)* | `non veg` | `N` | Missing packaging | Packaging code + confirm `LIVE` |
| 8 | `BO105` | Bowlful | Chicken Biryani Bowl | `269` / `282` | **`0:12`** | `bowl 750ml` | `non veg` | `Y` | Prep format | Integer prep minutes |
| 9 | **`BO102`** | Bowlful | Paneer Makhani Rice Bowl | `229` / `239` | **`10-12`** | `BWL750` | `veg` | `Y` | **Duplicate SKU** + prep format | Unique SKU + integer prep minutes |
| 10 | **`BO102`** | Bowlful | Thai Green Curry Bowl | `259` / `269` | `12 min` | `bowl 750ml` | **`NV`** | `Y` | **Duplicate SKU** + `VEG/NV` | Unique SKU + confirm `Veg` vs `Non-Veg` |
| 11 | `WR127` | WrapStreet | Peri Peri Fries | `129` / `139` | **`10-12`** | `box` | `veg` | `Y` | Prep format | Integer prep minutes |
| 13 | `WR123` | WrapStreet | Peri Peri Chicken Wrap | `219` / *(blank)* | `15 mins` | *(blank)* | `NV` | `N` | Blank app price + missing packaging | Zomato/Swiggy app prices + packaging code + `LIVE` |
| 17 | **`BO103`** | Bowlful | Rajma Chawal Bowl | `189` / `199` | **`0:12`** | `bowl 750ml` | `veg` | `N` | **Duplicate SKU** + prep format | Unique SKU + integer prep minutes + `LIVE` |
| 19 | `DE137` | Desi Dabba | Curd Rice Dabba | `129` / *(blank)* | `12m` | *(blank)* | **`NV`** | `Y` | Blank app price + missing packaging + `VEG/NV` | App prices + packaging code + confirm `Veg` vs `Non-Veg` |
| 21 | **`BO103`** | Desi Dabba | Veg Mini Thali | `199` / `209` | `18` | `3 comp tray` | **`Non-Veg`** | `Y` | **Duplicate SKU** + `VEG/NV` | Unique SKU + confirm `Veg` vs `Non-Veg` |
| 23 | `BO113` | Bowlful | Kadai Chicken Bowl | `259` / `272` | `12 min` | *(blank)* | `Non-Veg` | `Y` | Missing packaging | Packaging code |
| 27 | `WR118` | WrapStreet | Chilli Paneer Wrap | `189` / `189` | `12 min` | *(blank)* | `veg` | `N` | Missing packaging | Packaging code + confirm `LIVE` |
| 31 | `BO101` | Bowlful | Butter Chicken Rice Bowl | `249` / `261` | `12` | *(blank)* | `non veg` | `Y` | Missing packaging | Packaging code |
| 32 | **`BO114`** | Bowlful | Egg Curry Rice Bowl | `199` / `209` | `15 mins` | `BWL-750` | `NV` | `Y` | **Duplicate SKU** | Unique SKU |
| 33 | **`WR125`** | WrapStreet | Loaded Fries | `149` / `149` | **`10-12`** | `box` | **`Non-Veg`** | `Y` | **Duplicate SKU** + prep + `VEG/NV` | Unique SKU + integer prep minutes + confirm `Veg` vs `Non-Veg` |
| 34 | **`WR125`** | WrapStreet | Mushroom Pepper Wrap | `179` / *(blank)* | `12m` | `WS-BOX` | **`Non-Veg`** | `N` | **Duplicate SKU** + blank app price + `VEG/NV` | Unique SKU + app prices + confirm `Veg` vs `Non-Veg` + `LIVE` |
| 35 | **`BO114`** | WrapStreet | Cold Coffee | `119` / `129` | `15 mins` | `BTL-300` | **`Non-Veg`** | `Y` | **Duplicate SKU** + `VEG/NV` | Unique SKU + confirm `Veg` vs `Non-Veg` (beverage flagged `Non-Veg`) |
| 36 | `WR117` | WrapStreet | Paneer Tikka Wrap | `189` / *(blank)* | **`10-12`** | `foil+bag` | `Veg` | `N` | Blank app price + prep format | App prices + integer prep minutes + `LIVE` |
| 37 | `DE136` | Desi Dabba | Paneer Makhani Dabba | `249` / `249` | **`10-12`** | `DD-3CP` | `Veg` | `N` | Prep format | Integer prep minutes + confirm `LIVE` |
| 39 | `WR121` | WrapStreet | Aloo Tikki Wrap | `139` / `149` | `12 min` | *(blank)* | `Veg` | `Y` | Missing packaging | Packaging code |
| 40 | `DE134` | Desi Dabba | Dal Khichdi Dabba | `159` / *(blank)* | **`0:12`** | `DD-5CP` | **`Non-Veg`** | `Y` | Blank app price + prep + `VEG/NV` | App prices + integer prep minutes + confirm `Veg` vs `Non-Veg` |

---

## 3. Other Unresolved Client-Only Inputs

### 3A. Official Bowlful Kitchens Staff Roster (*Unresolved Client Confirmation*)
- **Why needed:** BRD `R1` & `R3` require individual login accounts tied to the correct company, outlet (`HSR` / `Whitefield`), role (`ADMIN`, `HEAD_CHEF`, `SHIFT_LEAD`, `ORDER_DESK`, `STATION`, `PACKER`, `VIEWER`, `OPERATOR`), and station (if `STATION`).
- **What is blocked:** Assigning real production roles/outlets (local `/tableturn` holds only developer/QA test accounts — **excluded here**).
- **Please supply via an approved private channel (no passwords):**

| # | Staff Name | Official Email | Company | Outlet | Station (if applicable) | BRD Role |
|---:|---|---|---|---|---|---|
| 1 | *To be provided* | *To be provided* | `Bowlful Kitchens Pvt. Ltd.` | *HSR / Whitefield* | *Station / N/A* | *Role* |

### 3B. Five Dinner-Rush UAT Scenarios (`BRD §12 #9` — *Unresolved Client Decision*)
- **Why needed:** BRD §12 #9 requires client UAT acceptance of five dinner-rush scenarios before final Release 1.0 sign-off.
- **What is blocked:** Final Release 1.0 acceptance signature.
- **Confirmation needed:** Preferred UAT date, outlet(s), participating staff, and explicit written sign-off authorizing `ENABLE_ORDER_WORKFLOWS=true` in UAT/staging.

---

## 4. Technical / Internal Tasks *(NOT Client Questions)*

- `15/18` imported dish SKUs now have committed `1344×756` images; the remaining held/conditional assets are `BO110`, `DE133`, and `DE140` pending the client decisions in §1B.
- Optional native 4K (`3840×2160`) photography replacement (current `12` committed JPEGs are `1344×756`, non-4K).
- Recipient-side manual inbox check confirming `From: TableTurn Team <...>` and OTP delivery on registration & forgot-password.
- Confirm GitHub Actions run status on PR #4 in GitHub UI.

---

## 5. Already Resolved & Deferred Items *(No Questions Sent Here)*

- **`D-32` (`Client-Confirmed Decision` — 26 Dec 2026, 7:50 PM):** Timer start/stop and four Shift Lead outcomes accepted; removed from pending blockers.
- **BRD `R19` (`Client-Confirmed Scope`):** Lock + Shift Lead alert only (3-strike unlock workflow is not a missing BRD requirement).
- **BRD §15 (`Client-Confirmed`):** Four open points reconciled as answered.
- **Bowlful Fit (`D-40` / `D-41` / `D-42`) & Combo Offers (`CR-001`) (`Deferred / Out-of-Scope`):** Kept strictly **outside January Release 1.0**; tracked separately in [`docs/d41-and-bowlful-fit-reply.md`](d41-and-bowlful-fit-reply.md).
- **Before forwarding:** Confirm with Gowthami whether an earlier copy of `docs/client-clarification-gowthami.md` was already delivered so no duplicate questions are sent.
