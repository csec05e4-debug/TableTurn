# Bowlful menu workbook — import reconciliation

**Source:** `BOWLFUL_BRANDS_MENU_09DEC(2).xlsx` (latest Library copy, uploaded 19 Dec 2026)  
**Sheets reviewed:** `ALL_BRANDS`, `BASE_PREPS`, `Notes`  
**Review status:** source audited; **no operational menu rows imported**. The workbook itself says the team must propose handling and obtain client agreement before loading. This document records facts and decisions required; it does not silently repair source data.

## Row counts and current source state

| Sheet / measure | Count |
|---|---:|
| ALL_BRANDS dish rows | 40 |
| Bowlful rows | 15 |
| WrapStreet rows | 13 |
| Desi Dabba rows | 12 |
| LIVE = Y | 25 |
| LIVE = N | 15 |
| BASE_PREPS rows | 24 |
| Missing PRICE_APPS | 5 |
| Missing PACKAGING | 9 |
| Duplicate SKU values | 4 codes |
| Dish STATION differs from BASE_PREPS station label | 22 rows |

The 24 base rows use these canonical stations from `BASE_PREPS`: Curry (8), Wok (4), Fry (3), Cold (3), Biryani (2), Tawa (2), Grill (2).

## Decisions required before import

1. **SKU duplicates and wrong prefixes.** Duplicate codes: `BO102` (Paneer Makhani Rice Bowl / Thai Green Curry Bowl), `BO103` (Rajma Chawal Bowl / Veg Mini Thali), `BO114` (Egg Curry Rice Bowl / Cold Coffee), and `WR125` (Loaded Fries / Mushroom Pepper Wrap). Prefix mismatches: Desi Dabba's Veg Mini Thali uses `BO103`; WrapStreet's Cold Coffee uses `BO114`. Confirm replacement SKUs or an approved compound key. Do not overwrite one dish with another.
2. **App prices.** Five rows have no `PRICE_APPS`: `WR123` Peri Peri Chicken Wrap, `DE137` Curd Rice Dabba, `WR125` Mushroom Pepper Wrap, `WR117` Paneer Tikka Wrap, `DE134` Dal Khichdi Dabba. No supplied app price exists to apply the higher-price rule to these rows. Harish's correction is still required.
3. **Packaging.** Nine rows have no packaging value: `DE132` Rajma Chawal Dabba, `DE135` Butter Chicken Dabba, `BO107` Ghee Rice Chicken Sukka Bowl, `WR123` Peri Peri Chicken Wrap, `DE137` Curd Rice Dabba, `BO113` Kadai Chicken Bowl, `WR118` Chilli Paneer Wrap, `BO101` Butter Chicken Rice Bowl, `WR121` Aloo Tikki Wrap. Confirm packaging codes; do not invent them.
4. **Station source of truth.** 22 dish rows use an alias or conflicting station label compared with the corresponding `BASE_PREPS.STATION`. The base sheet gives one canonical station per base. Proposed rule: use the base sheet's station for station routing and retain the dish sheet's original value as audit data. Client confirmation is needed before activation.
5. **Thali composition.** `DE130` Veg Deluxe Thali, `DE131` Chicken Thali and `BO103` Veg Mini Thali use the generic `Thali assembly` base. The BRD explicitly leaves thali base composition open. The separate Veg Mini clarification (dal, sabzi, rice, roti) must not be generalized to the other thalis.
6. **Veg / non-veg integrity.** The workbook has values `Veg`, `veg`, `Non-Veg`, `non veg`, `NV`. The base sheet contains no veg/non-veg classification. Conflicting examples include Chilli Paneer Bowl (`BO110`, Non-Veg) and Chilli Paneer Wrap (`WR118`, veg), both using Chilli paneer; other paneer dishes have mixed source labels. The BRD requires a dish to be veg only if every base is veg. A base classification and client-approved correction list are required before publishing.
7. **Prep-time formats.** Source formats include `12`, `12 min`, `12m`, `0:12`, `15 mins`, `18`, and `10-12`. Numeric and unit variants can be normalized, but the `10-12` range needs a client-approved rule. Conservative upper-bound parsing to 12 minutes is a proposal, not an approved value.
8. **Time slots, portions and choices.** The workbook has no explicit time-slot, portion-choice or add-on-choice columns. These cannot be inferred from batch size or holding time. Provide the required values or confirm that these fields are not required for this import.
9. **Live state.** Preserve `LIVE=Y/N` as supplied for the initial import; 25 rows are marked live and 15 inactive. Client must confirm whether any status changed since the workbook was issued.

## Duplicate SKU detail

| SKU | Source rows / dishes | Required action |
|---|---|---|
| BO102 | Paneer Makhani Rice Bowl; Thai Green Curry Bowl | Confirm distinct corrected SKU for one row |
| BO103 | Rajma Chawal Bowl; Veg Mini Thali | Confirm distinct corrected SKU for one row |
| BO114 | Egg Curry Rice Bowl; Cold Coffee | Confirm corrected SKU and brand prefix |
| WR125 | Loaded Fries; Mushroom Pepper Wrap | Confirm distinct corrected SKU for one row |

## Base preparation register (as supplied)

| Base | Canonical station |
|---|---|
| Aloo tikki | Fry |
| Beverage | Cold |
| Butter chicken gravy | Curry |
| Chicken biryani | Biryani |
| Chicken sukka | Tawa |
| Chilli paneer | Wok |
| Chole | Curry |
| Curd rice | Cold |
| Dal khichdi | Curry |
| Dessert | Cold |
| Egg bhurji | Tawa |
| Egg curry | Curry |
| Falafel | Fry |
| Fries | Fry |
| Kadai masala | Curry |
| Makhani gravy | Curry |
| Paneer tikka | Grill |
| Pepper masala | Wok |
| Peri peri chicken | Grill |
| Rajma | Curry |
| Schezwan sauce | Wok |
| Thai green curry | Wok |
| Thali assembly | Curry |
| Veg biryani | Biryani |

Batch size, holding time and owner values remain in the source workbook and must be preserved in the import audit. They are not substitutes for portion choices or staff permissions.

## Import gate

No active dish/base menu import should run until duplicate SKU handling, missing app prices, packaging codes, thali composition, base veg classification, station canonicalization, prep-time range handling and missing choices/portion/time-slot requirements are confirmed. The import must then report all 40 dish rows and 24 base rows, including rejected/held rows, and be repeatable without duplicates.

**Current outcome:** source audit completed; menu import remains blocked on the decisions above. No prices, packaging, SKU, recipe, station mapping or veg classification has been invented.
