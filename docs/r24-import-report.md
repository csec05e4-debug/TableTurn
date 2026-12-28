# R24 Workbook Import & Row-Level Verification Report

- **Source file (preserved untouched):** `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx`
- **SHA-256:** `9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971` (`9,781` bytes)
- **Sheets verified:** `ALL_BRANDS` (41 rows incl. header = **40 dishes**), `BASE_PREPS` (25 rows incl. header = **24 bases**), `Notes` (3 rows)
- **Disposable DB used:** `tableturn_test_r24` (dev `/tableturn` and Render staging untouched)

## Summary Counts

- Total source rows staged: **64** (40 dishes + 24 base preps)
- Initial validation: **41 VALID**, **9 WARNING**, **14 ERROR**
- Commit #1: **41 imported**, **23 skipped**
- Commit #2 (same batch re-commit): **0 imported**, **64 skipped** (idempotent)
- Re-import batch #2 (full workbook re-staged & re-committed): dishes **18 → 18**, bases **24 → 24** (`23` imported `BASE_PREPS` rows + `1` seeded `Veg Mini`; `Kadai masala` row 16 remains `WARNING` and skipped per `D-40`) (**0 duplicates created**)

## Workbook Notes Sheet (verbatim)

- App prices are higher (commission). Some app prices not updated.
- Same gravy goes into bowls, wraps and dabbas.
- Packaging codes from the store list; some missing.

## Key Duplicate / Conflict Findings (Preserved — Never Auto-Corrected)

- **Duplicate SKUs detected:** `BO102`, `BO103`, `BO114`, `WR125` (8 dish rows blocked as `ERROR`).
- **Ambiguous/non-numeric prep times** (`0:12`, `10-12`): flagged as `ERROR` by `parsePrepMinutes` (requires client normalization decision).
- **Missing app prices (`PRICE_APPS` blank):** flagged as `WARNING` on `WR123`, `DE137`, `WR125` (Mushroom Pepper Wrap), `WR117`, `DE134`.
- **Missing packaging codes:** flagged as `WARNING` on rows with blank `PACKAGING`.
- **Unrecognized station aliases / incomplete base metadata:** flagged as `WARNING` for client confirmation (`Fry`, `Cold`, `Biryani`, `Wok`, `Grill`).
- **Kadai masala (D-40):** preserved with explicit exclusion warning for Bowlful Fit less-oil scope.

## Row-Level Report (All 64 Source Rows)

| Sheet | Row | SKU | Name | Outcome | Errors / Warnings |
|---|---:|---|---|---|---|
| ALL_BRANDS | 2 | DE132 | Rajma Chawal Dabba | **WARNING** | WARN: Missing packaging code. |
| ALL_BRANDS | 3 | DE138 | Gulab Jamun (2) | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 4 | DE130 | Veg Deluxe Thali | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 5 | WR124 | Kadai Chicken Wrap | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 6 | DE135 | Butter Chicken Dabba | **ERROR** | ERROR: Invalid prep time format: "0:12".; WARN: Missing packaging code. |
| ALL_BRANDS | 7 | BO107 | Ghee Rice Chicken Sukka Bowl | **WARNING** | WARN: Missing packaging code. |
| ALL_BRANDS | 8 | BO105 | Chicken Biryani Bowl | **ERROR** | ERROR: Invalid prep time format: "0:12". |
| ALL_BRANDS | 9 | BO102 | Paneer Makhani Rice Bowl | **ERROR** | ERROR: Duplicate/conflicting SKU "BO102" in batch.; ERROR: Invalid prep time format: "10-12". |
| ALL_BRANDS | 10 | BO102 | Thai Green Curry Bowl | **ERROR** | ERROR: Duplicate/conflicting SKU "BO102" in batch. |
| ALL_BRANDS | 11 | WR127 | Peri Peri Fries | **ERROR** | ERROR: Invalid prep time format: "10-12". |
| ALL_BRANDS | 12 | BO104 | Chole Rice Bowl | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 13 | WR123 | Peri Peri Chicken Wrap | **WARNING** | WARN: Missing Zomato app price.; WARN: Missing Swiggy app price.; WARN: Missing packaging code. |
| ALL_BRANDS | 14 | BO115 | Mushroom Pepper Bowl | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 15 | BO106 | Veg Biryani Bowl | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 16 | BO110 | Chilli Paneer Bowl | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 17 | BO103 | Rajma Chawal Bowl | **ERROR** | ERROR: Duplicate/conflicting SKU "BO103" in batch.; ERROR: Invalid prep time format: "0:12". |
| ALL_BRANDS | 18 | WR119 | Chicken Sukka Wrap | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 19 | DE137 | Curd Rice Dabba | **WARNING** | WARN: Missing Zomato app price.; WARN: Missing Swiggy app price.; WARN: Missing packaging code. |
| ALL_BRANDS | 20 | WR120 | Egg Bhurji Wrap | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 21 | BO103 | Veg Mini Thali | **ERROR** | ERROR: Duplicate/conflicting SKU "BO103" in batch. |
| ALL_BRANDS | 22 | BO109 | Schezwan Fried Rice Bowl | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 23 | BO113 | Kadai Chicken Bowl | **WARNING** | WARN: Missing packaging code. |
| ALL_BRANDS | 24 | DE131 | Chicken Thali | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 25 | WR116 | Butter Chicken Wrap | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 26 | DE139 | Gajar Halwa | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 27 | WR118 | Chilli Paneer Wrap | **WARNING** | WARN: Missing packaging code. |
| ALL_BRANDS | 28 | BO112 | Curd Rice Bowl | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 29 | DE133 | Chole Kulche Dabba | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 30 | WR122 | Falafel Wrap | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 31 | BO101 | Butter Chicken Rice Bowl | **WARNING** | WARN: Missing packaging code. |
| ALL_BRANDS | 32 | BO114 | Egg Curry Rice Bowl | **ERROR** | ERROR: Duplicate/conflicting SKU "BO114" in batch. |
| ALL_BRANDS | 33 | WR125 | Loaded Fries | **ERROR** | ERROR: Duplicate/conflicting SKU "WR125" in batch.; ERROR: Invalid prep time format: "10-12". |
| ALL_BRANDS | 34 | WR125 | Mushroom Pepper Wrap | **ERROR** | ERROR: Duplicate/conflicting SKU "WR125" in batch.; WARN: Missing Zomato app price.; WARN: Missing Swiggy app price. |
| ALL_BRANDS | 35 | BO114 | Cold Coffee | **ERROR** | ERROR: Duplicate/conflicting SKU "BO114" in batch. |
| ALL_BRANDS | 36 | WR117 | Paneer Tikka Wrap | **ERROR** | ERROR: Invalid prep time format: "10-12".; WARN: Missing Zomato app price.; WARN: Missing Swiggy app price. |
| ALL_BRANDS | 37 | DE136 | Paneer Makhani Dabba | **ERROR** | ERROR: Invalid prep time format: "10-12". |
| ALL_BRANDS | 38 | BO111 | Dal Khichdi Bowl | **IMPORTED** | Clean — valid |
| ALL_BRANDS | 39 | WR121 | Aloo Tikki Wrap | **WARNING** | WARN: Missing packaging code. |
| ALL_BRANDS | 40 | DE134 | Dal Khichdi Dabba | **ERROR** | ERROR: Invalid prep time format: "0:12".; WARN: Missing Zomato app price.; WARN: Missing Swiggy app price. |
| ALL_BRANDS | 41 | DE140 | Masala Chaas | **IMPORTED** | Clean — valid |
| BASE_PREPS | 2 | — | Aloo tikki | **IMPORTED** | Clean — valid |
| BASE_PREPS | 3 | — | Beverage | **IMPORTED** | Clean — valid |
| BASE_PREPS | 4 | — | Butter chicken gravy | **IMPORTED** | Clean — valid |
| BASE_PREPS | 5 | — | Chicken biryani | **IMPORTED** | Clean — valid |
| BASE_PREPS | 6 | — | Chicken sukka | **IMPORTED** | Clean — valid |
| BASE_PREPS | 7 | — | Chilli paneer | **IMPORTED** | Clean — valid |
| BASE_PREPS | 8 | — | Chole | **IMPORTED** | Clean — valid |
| BASE_PREPS | 9 | — | Curd rice | **IMPORTED** | Clean — valid |
| BASE_PREPS | 10 | — | Dal khichdi | **IMPORTED** | Clean — valid |
| BASE_PREPS | 11 | — | Dessert | **IMPORTED** | Clean — valid |
| BASE_PREPS | 12 | — | Egg bhurji | **IMPORTED** | Clean — valid |
| BASE_PREPS | 13 | — | Egg curry | **IMPORTED** | Clean — valid |
| BASE_PREPS | 14 | — | Falafel | **IMPORTED** | Clean — valid |
| BASE_PREPS | 15 | — | Fries | **IMPORTED** | Clean — valid |
| BASE_PREPS | 16 | — | Kadai masala | **WARNING** | WARN: Kadai masala is excluded from less-oil Bowlful Fit scope. |
| BASE_PREPS | 17 | — | Makhani gravy | **IMPORTED** | Clean — valid |
| BASE_PREPS | 18 | — | Paneer tikka | **IMPORTED** | Clean — valid |
| BASE_PREPS | 19 | — | Pepper masala | **IMPORTED** | Clean — valid |
| BASE_PREPS | 20 | — | Peri peri chicken | **IMPORTED** | Clean — valid |
| BASE_PREPS | 21 | — | Rajma | **IMPORTED** | Clean — valid |
| BASE_PREPS | 22 | — | Schezwan sauce | **IMPORTED** | Clean — valid |
| BASE_PREPS | 23 | — | Thai green curry | **IMPORTED** | Clean — valid |
| BASE_PREPS | 24 | — | Thali assembly | **IMPORTED** | Clean — valid |
| BASE_PREPS | 25 | — | Veg biryani | **IMPORTED** | Clean — valid |
