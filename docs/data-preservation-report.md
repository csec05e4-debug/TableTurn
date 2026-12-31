# TableTurn Data Preservation Report

**Branch:** `release1/brd-completion`  
**Audit date:** 2026-12-27  
**Pre-migration backup:** `safety-backup/tableturn_pre_r1.sql` (`26,482` bytes; uncommitted, never uploaded or pushed).  
**Additive migration applied to local `/tableturn`:** `20261226220000_release1_foundation` (no destructive changes, no resets, no deletes, no re-seeds).

---

## 1. Local `/tableturn` Row Counts (Read-Only Verified 2026-12-27)

Queried directly from `tableturn-db-1` (`psql -U tableturn -d tableturn`):

| Table | Before Migration (baseline) | Current Verified Count | Status |
|---|---:|---:|---|
| `Base` | `1` (`Veg Mini`) | `1` | **Preserved** |
| `Brand` | `3` (`Bowlful`, `WrapStreet`, `Desi Dabba`) | `3` | **Preserved** |
| `BrandBase` | `3` | `3` | **Preserved** |
| `BrandOutletStatus` | *(new table)* | `0` | Additive schema only |
| `Company` | `1` (`Bowlful Kitchens Pvt. Ltd.`) | `1` | **Preserved** |
| `Dish` | *(new table)* | `0` | Additive schema only |
| `DishBase` | *(new table)* | `0` | Additive schema only |
| `EmailChallenge` | `3` | `3` | **Preserved** |
| `MenuImportBatch` | *(new table)* | `0` | Additive schema only |
| `MenuImportRow` | *(new table)* | `0` | Additive schema only |
| `Order` | `0` | `0` | **Preserved** |
| `OrderAuditEvent` | *(new table)* | `0` | Additive schema only |
| `OrderItem` | `0` | `0` | **Preserved** |
| `Outlet` | `2` (`HSR`, `Whitefield`) | `2` | **Preserved** |
| `OutletBaseStatus` | `2` | `2` | **Preserved** |
| `OutletDishPrice` | *(new table)* | `0` | Additive schema only |
| `Session` | `13` | `13` | **Preserved** |
| `Station` | *(new table)* | `0` | Additive schema only |
| `StationTicket` | `0` | `0` | **Preserved** |
| `User` | `16` | `16` | **Preserved** |
| `_prisma_migrations` | `8` | `9` | `+1` additive migration (`20261226220000_release1_foundation`) |

**Total tables:** `21` (13 pre-existing + 8 additive Release 1.0 tables).  
**Rows deleted, truncated, overwritten, or reset:** **`0`**.

---

## 2. Other Protected Assets Confirmed Untouched

- **Source workbook:** `docs/source/BOWLFUL_BRANDS_MENU_09DEC (1).xlsx` (`9,781` bytes, SHA-256 `9B035EF851D77695EDDC985A7BA3FCA1B678E6C1DB1107ECEFE44FB7CF3FE971`) — untouched; untracked locally, never committed.
- **Safety backups:** `safety-backup/` contains `tableturn_pre_r1.sql` (`26,482` bytes), `client-reply-draft.md` (`6,392` bytes), `decisions.md` (`7,922` bytes), and `week2-readiness.md` (`9,628` bytes) — untouched; never committed.
- **Disposable test infrastructure:** All R24/R25, D-32 recovery, burst load, `soak_v3`, CDP browser, and `pg_dump`/restore parity tests ran strictly on isolated `tableturn_test_*` PostgreSQL databases and disposable Redis containers — never on `/tableturn` or Render staging.
- **Backup/restore verification:** `pg_dump` from `tableturn_test_load` restored into `tableturn_test_restore` produced an exact **21-table row-count match** (`Order: 154`, `OrderItem: 155`, `StationTicket: 155`, `User: 4`, `_prisma_migrations: 9`).
- **Render staging DB & environment:** Untouched in this session; `ENABLE_ORDER_WORKFLOWS` remains unset on staging to preserve the default-off safety gate.
- **Git & branch protection:** No force-push, reset, stash, merge into `main`, or unapproved deployment performed.
