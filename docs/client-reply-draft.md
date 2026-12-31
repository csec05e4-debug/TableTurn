# Draft Reply — Gowthami Nimmagalla to Ananya Rao

> **Status (reconciled 25 December 2026):** Unsent draft for review. Send through the agreed single point of contact (**Gowthami Nimmagalla → Ananya Rao**) only after authorization. All proposals and missing source documents are explicitly labeled. **Design Document v1.3 was not accepted/openable**, and **First Slice / Week 2 work remains on hold** pending directly accessible design documentation and written client approval.

**Subject:** TableTurn — Client Clarifications & Directly Accessible Documents (25 Dec 2026)

Hi Ananya,

Thank you for your review and questions. On behalf of LogicVeda Team 14, here is our factual, evidence-based update so we can close the open items cleanly before starting Week 2.

### 1. Less-Oil Bases (Bowlful Fit)
- **Exact list status:** **`Pending source confirmation.`** The original Bowlful Fit assessment is not committed in this Git repository and is not directly accessible here, so we will **not** assume that `Veg Mini` is the only less-oil base and will **not** invent base names. *(The menu workbook `BOWLFUL_BRANDS_MENU_09DEC.xlsx` is held externally in the ChatGPT Library for reference.)*
- **What is currently in the system:** Only the single canonical **`Veg Mini`** base (`["Dal", "Sabzi", "Rice", "Roti"]`) is loaded and linked to `Bowlful`, `WrapStreet`, and `Desi Dabba`.
- **Team 14 proposal (not yet confirmed):** Never duplicate or alter original canonical base records; store each approved less-oil variant as a separate controlled recipe version linked explicitly to Bowlful Fit dishes.
- **Needed from you:** Please share the original Bowlful Fit assessment and confirm the exact base names proposed for less-oil variants.

### 2. Calories and Protein (Nutrition Data)
To avoid publishing unverified values, here is our proposed model (none of these points are marked agreed yet):
1. **Proposed data supplier:** Bowlful Kitchens (or a designated nutrition reviewer).
2. **Required ingredient & recipe info:** Dish/SKU list, serving sizes, complete ingredient quantities and units, raw and cooked batch weights, oil quantities, retained-oil assumptions, substitutions, and cooking instructions.
3. **Calculation & verification process:** Calculate from approved ingredient nutrient data, recipe quantities, and cooked yield scaled to the served portion; recalculate/re-verify whenever inputs change. Missing values stay **pending** internally and are **withheld from guest pages**.
4. **Approval before publication:** Qualified nutrition reviewer sign-off (please confirm who owns final sign-off).
5. **Proposed submission deadline (*Team 14 proposal — NOT agreed*):** At least **10 business days before Bowlful Fit UAT begins**. Please confirm whether this works or share your preferred date, plus whether values should be shown per serving or per 100 g.

### 3. First Slice vs. Remaining Release 1.0 Scope
Multi-channel order work is **not** the only item outside the First Slice. Below is the exact breakdown separating **implementation status** from **client approval status**:

| Category | Items | Implementation Status | Client Approval Status |
|---|---|---|---|
| **First Slice (unchanged core)** | Companies (`Bowlful Kitchens Pvt. Ltd.`), Outlets (`HSR`, `Whitefield`), Auth/OTP/Password Reset/`OPERATOR` & `ADMIN` roles, single shared `Veg Mini` base linked to 3 brands, independent outlet-wise `Veg Mini` availability | Implemented in repo; staging gated | Historical 19 Dec confirmation preserved; **currently ON HOLD (25 Dec 2026 — Design Document v1.3 not accepted/openable)** |
| **Held order/packing/handover code** | Order desk entry (`DIRECT`/`PHONE`/`ZOMATO`/`SWIGGY`), duplicate app order rejection, promised ready times, shared `Veg Mini Station` queue, brand-specific Packing & bag labels, 4-digit Handover verification + 3-strike lock | Code exists in repo, **gated OFF (`404`) by default** unless `ENABLE_ORDER_WORKFLOWS=true` | **Outside First Slice — held pending separate written approval** |
| **Remaining BRD Release 1.0 requirements** | Multi-company tenant isolation, company/outlet membership, normalized stations (24 bases), granular BRD §6 staff roles, brand-day stop, dish/SKU/price/packaging catalog & 40/24 workbook import with row report, veg consistency checks, guest ordering pages, server-calculated totals, manual app switch-off list, day summaries/reports, real-time ≤2s updates (Socket.io/Redis/BullMQ), 15-min re-heat workflow | Not implemented / partial | Mandatory BRD Release 1.0 (held pending Design Doc v1.2 & data) |
| **Explicitly proposed for later release** | **Bowlful Fit** (18–28 person-days est.) and **Combo offers / CR-001** (15–25 person-days est.) | Not implemented | **Pending client approval** (not approved for January launch) |
| **Awaiting client decision** | **D-32** (Shift Lead post-30-min action & handover lock-release policy), workbook duplicate SKUs (`BO102`, `BO103`, `BO114`, `WR125`), blank prices/packaging, veg conflicts, station aliases, official brand logos/colors | Open / held | **Pending client decision** |

### 4. Five Assumptions (Original Bowlful Fit Assessment)
- **Status:** **`NOT VERIFIED — source document unavailable.`** The original Bowlful Fit assessment listing the exact verbatim five assumptions is not in our repository.
- We have **not** replaced them with newly invented assumptions and have **not** marked any assumption as client-confirmed.
- **Needed from you:** Please attach the original Bowlful Fit assessment/email so we can record all five verbatim assumptions with owners, rationale, and statuses in `docs/decisions.md`.

- **First Slice & 25 Dec hold note:** The historical 19 December 2026 email confirmations are preserved for record, but they **do not override** the latest **25 December 2026** communication: **Design Document v1.3 was not accepted/openable**, so **First Slice and Week 2 work remain on hold** until directly accessible design documentation (attached PDFs) and written client approval are provided. Order, Packing, and Handover workflows remain disabled by default (`ENABLE_ORDER_WORKFLOWS` unset).

### Decisions Needed to Proceed to Week 2
1. Provide written confirmation of the exact **Week 2 scope** (multi-company tenant isolation, company/outlet membership, outlet/kitchen access restrictions, stations, and BRD staff roles).
2. Share the missing source documents: **original Bowlful Fit assessment**, **Design Document v1.2**, complete **`D-01`–`D-39` log**, and **`BOWLFUL_BRANDS_MENU_09DEC.xlsx`** (with resolutions for duplicate SKUs `BO102`, `BO103`, `BO114`, `WR125`).
3. Confirm **D-32** (Shift Lead action after 30 minutes and handover lock-release authority).
4. Confirm whether **Bowlful Fit** and **Combo offers (`CR-001`)** remain **pending / deferred**, and confirm the proposed nutrition submission deadline (**10 business days before Bowlful Fit UAT**) if Fit is prioritized.

Best regards,

**Gowthami Nimmagalla**  
Single Point of Contact — LogicVeda Team 14 (TableTurn)
