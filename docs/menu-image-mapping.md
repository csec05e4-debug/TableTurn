# TableTurn Menu Image Mapping Report

**Branch:** `release1/brd-completion`  
**Source catalog:** Confirmed `IMPORTED` dishes from `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` (`docs/r24-import-report.md`).  
**Frontend mapping file:** [`web/src/dishImages.ts`](../web/src/dishImages.ts)  
**Guest menu renderer:** [`web/src/release1.tsx`](../web/src/release1.tsx) (`GuestMenuPage`)  
**Fallback asset:** `/tableturn.svg`

---

## 1. Honest Resolution & Capacity Disclosures

> **Resolution limitation (NOT genuine 4K):**  
> The available `image-generator` model (`gemini-nano-banana-3`) outputs **`1344×756` JPEG (16:9)** assets. These are **NOT genuine 4K (`3840×2160`)** images and are explicitly labeled as `1344×756` in code and documentation. No image is upscaled or misrepresented as 4K.

> **Quota limitation (5 of 18 confirmed SKUs pending):**  
> Retrying the 9 earlier `HTTP 503` SKUs in smaller batches succeeded for 4 more dishes (`BO109`, `BO111`, `BO112`, `DE139`), bringing coverage to **13 of 18 confirmed `IMPORTED` SKUs**. Subsequently, `DE131` and `DE133` returned `HTTP 429 RESOURCE_EXHAUSTED` (`"You have exhausted your capacity on this model. Your quota will reset after 4h50m59s."`, reported at `2026-12-27T14:28:22Z`, earliest reset **`~2026-12-27T19:19:21Z` / `2026-12-28T00:49 IST`**). As of `20:02 IST`, the reset window has **not** yet elapsed, so `DE131`, `DE133`, `DE140`, `WR120`, and `WR122` remain safely wired to the `/tableturn.svg` fallback in `web/src/dishImages.ts`.

> **Legitimate high-resolution (≥4K) image source options investigated:**  
> Both **Unsplash** (Unsplash License) and **Pexels** (Pexels License) allow free commercial use without mandatory attribution (subject to avoiding identifiable third-party logos/trademarks and verifying non-AI authentic dishes). **Pexels** exposes an explicit **"Original"** download size that can provide true ≥`3840×2160` camera originals depending on the upload. No stock images have been downloaded or substituted yet without manual dish-accuracy and exact pixel-dimension review.

> **Unresolved row protection:**  
> **0 images** are attached to the **22 unresolved R24 dish rows** (`WARNING` / `ERROR` in `docs/r24-import-report.md`).

> **Source conflict note on `BO110`:**  
> Workbook `ALL_BRANDS` row 16 (`BO110`, *Chilli Paneer Bowl*) contains a `Non-Veg` source flag. Its local image (`chilli-paneer-bowl-bo110.jpg`, `1344×756`, `786,392` bytes) depicts vegetarian paneer cubes with no meat and is **intentionally kept untracked and excluded from `web/src/dishImages.ts` (`b36cfb9`)** until the client confirms its authoritative classification. `BO110` safely renders the centered espresso `/tableturn.svg` fallback.

---

## 2. Committed Local Assets (`12` of `18` Confirmed `IMPORTED` SKUs)

All `12` committed files are tracked in Git under `web/public/images/dishes/`, mapped in `web/src/dishImages.ts`, and copied to `web/dist/images/dishes/` during `npm run build`. Pixel dimensions were verified directly on disk via `System.Drawing.Image`.

| SKU | Dish Name | Local Asset Path | Format / Verified Dimensions | Bytes | Status |
|---|---|---|---|---:|---|
| `BO104` | Chole Rice Bowl | `/images/dishes/chole-rice-bowl-bo104.jpg` | JPEG `1344×756` (16:9, non-4K) | `800,653` | Committed & wired |
| `BO106` | Veg Biryani Bowl | `/images/dishes/veg-biryani-bowl-bo106.jpg` | JPEG `1344×756` (16:9, non-4K) | `839,803` | Committed & wired |
| `BO109` | Schezwan Fried Rice Bowl | `/images/dishes/schezwan-fried-rice-bowl-bo109.jpg` | JPEG `1344×756` (16:9, non-4K) | `726,096` | Committed & wired |
| `BO111` | Dal Khichdi Bowl | `/images/dishes/dal-khichdi-bowl-bo111.jpg` | JPEG `1344×756` (16:9, non-4K) | `730,800` | Committed & wired |
| `BO112` | Curd Rice Bowl | `/images/dishes/curd-rice-bowl-bo112.jpg` | JPEG `1344×756` (16:9, non-4K) | `744,618` | Committed & wired |
| `BO115` | Mushroom Pepper Bowl | `/images/dishes/mushroom-pepper-bowl-bo115.jpg` | JPEG `1344×756` (16:9, non-4K) | `758,627` | Committed & wired |
| `DE130` | Veg Deluxe Thali | `/images/dishes/veg-deluxe-thali-de130.jpg` | JPEG `1344×756` (16:9, non-4K) | `828,819` | Committed & wired |
| `DE138` | Gulab Jamun (2) | `/images/dishes/gulab-jamun-de138.jpg` | JPEG `1344×756` (16:9, non-4K) | `676,460` | Committed & wired |
| `DE139` | Gajar Halwa | `/images/dishes/gajar-halwa-de139.jpg` | JPEG `1344×756` (16:9, non-4K) | `749,960` | Committed & wired |
| `WR116` | Butter Chicken Wrap | `/images/dishes/butter-chicken-wrap-wr116.jpg` | JPEG `1344×756` (16:9, non-4K) | `698,748` | Committed & wired |
| `WR119` | Chicken Sukka Wrap | `/images/dishes/chicken-sukka-wrap-wr119.jpg` | JPEG `1344×756` (16:9, non-4K) | `807,978` | Committed & wired |
| `WR124` | Kadai Chicken Wrap | `/images/dishes/kadai-chicken-wrap-wr124.jpg` | JPEG `1344×756` (16:9, non-4K) | `766,810` | Committed & wired |

### Held Untracked Asset (`1` of `18` Confirmed `IMPORTED` SKUs)
| SKU | Dish Name | Local File (Untracked) | Format / Verified Dimensions | Bytes | Status |
|---|---|---|---|---:|---|
| `BO110` | Chilli Paneer Bowl | `web/public/images/dishes/chilli-paneer-bowl-bo110.jpg` | JPEG `1344×756` (16:9, non-4K) | `786,392` | **Excluded from Git & `dishImages.ts` (`b36cfb9`)** — fallback active pending Veg/NV confirmation |

---

## 3. Pending Confirmed `IMPORTED` SKUs (`5` of `18` — Exact Workbook Rows & Prepared Prompts)

Source: `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx`, sheet `ALL_BRANDS`. **Do not attempt generation before quota reset (`~2026-12-28 00:49 IST`).** All 5 currently render the centered espresso `/tableturn.svg` fallback.

| SKU | Sheet & Row | Brand | Dish Name | `BASE_PREP` | `PACKAGING` | `VEG/NV` | `LIVE` | Source Note / Readiness |
|---|---|---|---|---|---|---|---|---|
| `WR120` | `ALL_BRANDS` #20 | `WrapStreet` | Egg Bhurji Wrap | `EGG BHURJI` | `foil+bag` | `NV` | `Y` | Clean — ready after quota reset |
| `DE131` | `ALL_BRANDS` #24 | `Desi Dabba` | Chicken Thali | `Thali assembly` | `DD-5CP` | `Non-Veg` | `Y` | Clean — ready after quota reset *(5-compartment thali; avoid inventing unconfirmed side names)* |
| `DE133` | `ALL_BRANDS` #29 | `Desi Dabba` | Chole Kulche Dabba | `Chole` | `DD-5CP` | **`Non-Veg`** | `Y` | **Source conflict found:** `Chole` base dish flagged `Non-Veg` in workbook column `J29` — hold image until client confirms Veg vs Non-Veg (like `BO110`) |
| `WR122` | `ALL_BRANDS` #30 | `WrapStreet` | Falafel Wrap | `Falafel` | `foil+bag` | `Veg` | `Y` | Clean — ready after quota reset |
| `DE140` | `ALL_BRANDS` #41 | `Desi Dabba` | Masala Chaas | `Beverage` | `BTL-300` | `Veg` | **`N`** | Clean — note marked `LIVE = N` in workbook |

### Prepared Source-Grounded Prompts (No Invented Ingredients or Branding)
- **`WR120` (*Egg Bhurji Wrap* — `WrapStreet`):** Photorealistic 16:9 restaurant photograph of a freshly rolled Indian Egg Bhurji Wrap, sliced cleanly to show spiced scrambled egg filling inside a flatbread wrap on parchment paper over a dark-wood table, natural studio lighting, shallow depth of field, no text, no watermark, no logos.
- **`DE131` (*Chicken Thali* — `Desi Dabba`):** Photorealistic 16:9 restaurant photograph of an Indian Chicken Thali served in a neat 5-compartment meal tray (spiced chicken curry centerpiece with simple accompanying thali portions and flatbread), dark-wood table, natural studio lighting, shallow depth of field, no text, no watermark, no logos.
- **`DE133` (*Chole Kulche Dabba* — `Desi Dabba`, *hold until `VEG/NV` confirmed*):** Photorealistic 16:9 restaurant photograph of Chole Kulche Dabba featuring chickpea curry (chole) and flatbread (kulche) in a neat 5-compartment meal tray on a dark-wood table, natural studio lighting, shallow depth of field, no text, no watermark, no logos.
- **`WR122` (*Falafel Wrap* — `WrapStreet`):** Photorealistic 16:9 restaurant photograph of a vegetarian Falafel Wrap, sliced cleanly to show golden falafel inside a flatbread wrap on parchment paper over a dark-wood table, natural studio lighting, shallow depth of field, no text, no watermark, no logos.
- **`DE140` (*Masala Chaas* — `Desi Dabba`, `LIVE = N`):** Photorealistic 16:9 restaurant photograph of chilled Indian Masala Chaas (spiced buttermilk) in a clean transparent glass bottle/glass beside subtle whole cumin/herb accents on a dark-wood table, natural studio lighting, shallow depth of field, no text, no watermark, no logos.

---

## 4. Excluded Unresolved Rows (22 Dishes — Zero Images Attached)

Per hard project constraints, **no images** are generated or mapped for any of the 22 held `WARNING` / `ERROR` dish rows in `docs/r24-import-report.md`:

- **Duplicate SKUs (8 rows):** `BO102` (rows 9, 10), `BO103` (rows 17, 21), `BO114` (rows 32, 35), `WR125` (rows 33, 34).
- **Ambiguous prep times (rows not already in duplicate list):** `DE135` (row 6), `BO105` (row 8), `WR127` (row 11), `WR117` (row 36), `DE136` (row 37), `DE134` (row 40).
- **Missing packaging / app price warnings (8 rows):** `DE132` (row 2), `BO107` (row 7), `WR123` (row 13), `DE137` (row 19), `BO113` (row 23), `WR118` (row 27), `BO101` (row 31), `WR121` (row 39).
- **Excluded base prep (`D-40`):** `Kadai masala` (`BASE_PREPS` row 16) — no image attached.

---

## 5. Frontend Integration Details

`GuestMenuPage` in `web/src/release1.tsx` uses `dishImageForSku(dish.sku)` with:
- `loading="lazy"` and `decoding="async"` for performance.
- `objectFit: "cover"` inside a responsive card thumbnail container.
- Accessible `alt` text describing each dish.
- `onError` handler falling back cleanly to `DISH_IMAGE_FALLBACK` (`/tableturn.svg`).
