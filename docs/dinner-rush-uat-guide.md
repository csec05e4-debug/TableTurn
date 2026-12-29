# TableTurn — Five Dinner-Rush UAT Scenarios (`BRD §12 #9`)

> **Status:** `READY TO EXECUTE — CLIENT SIGN-OFF PENDING`  
> **Safety Gate:** Execute **only** in an approved UAT/staging environment with `ENABLE_ORDER_WORKFLOWS=true` and synthetic test accounts (never production or `/tableturn`). Do **not** record PASS until actually executed and signed off by Bowlful Kitchens.

---

## Pre-Conditions
1. Approved UAT database seeded with company (`Bowlful Kitchens Pvt. Ltd.`), outlets (`HSR`, `Whitefield`), shared brands (`Bowlful`, `WrapStreet`, `Desi Dabba`), shared base (`Veg Mini`), and approved test dishes.
2. Staff logins created for each UAT role (`ORDER_DESK`, `STATION`, `PACKER`, `SHIFT_LEAD`, `ADMIN`).
3. Two browser sessions (or tabs) open for real-time verification (`< 2s` target).

---

## Scenario 1 — Multi-Brand Order Entry & Duplicate App-Order Rejection (`R9`, `R10`, `R11`, `R12`)
1. As `ORDER_DESK` at `HSR`, enter a `DIRECT` Bowlful order (target: under 30 seconds).
   - **Expected:** `201 Created`, server computes `subtotalPaise`/`totalPaise` (ignoring tampered client totals), adds `+3` min buffer to `promisedAt`, returns 4-digit handover code once (masked `••xx` thereafter).
2. Enter a `ZOMATO` order with `appOrderNo: "UAT-ZOM-001"` and `appPromisedAt`.
   - **Expected:** `201 Created`, `appPromisedAt` honored.
3. Re-submit `ZOMATO` with the exact same `appOrderNo: "UAT-ZOM-001"`.
   - **Expected:** `409 Conflict` (duplicate rejected; zero duplicate rows created).
4. **Result:** `[ ] PASS  [ ] FAIL` · Tester / Timestamp: `________________`

---

## Scenario 2 — Shared Base Station Queue, Readiness & Brand Packing (`R5`, `R13`, `R14`, `R17`, `R18`)
1. Create two orders sharing `Veg Mini` across `Bowlful` and `WrapStreet` with different `promisedAt` times.
2. Open `GET /kitchen/tickets?station=Veg%20Mini%20Station` (or Station view) as `STATION`.
   - **Expected:** Both tickets appear grouped on `Veg Mini Station`, sorted earliest `promisedAt` first, delivered within `< 2s`.
3. Mark only one ticket ready on a multi-part order.
   - **Expected:** Order stays `IN_KITCHEN` until `remainingTickets === 0`, then transitions to `READY_TO_PACK`.
4. As `PACKER`, attempt to pack with a wrong order number or wrong brand.
   - **Expected:** `400 Bad Request`. Then pack with exact brand/dish match — label displays brand (`Bowlful` / `WrapStreet` / `Desi Dabba`) and packaging code.
5. **Result:** `[ ] PASS  [ ] FAIL` · Tester / Timestamp: `________________`

---

## Scenario 3 — Rider Handover Code, 3rd-Wrong Lockout & Shift Lead Alert (`R19`, `R20`)
1. On a `PACKED` order, submit a wrong 4-digit code twice as `ORDER_DESK`/`PACKER`.
   - **Expected:** `403 Forbidden` each time (`handoverAttempts` increments `1 → 2`).
2. Submit a wrong 4-digit code a third time.
   - **Expected:** `423 Locked` (`code: "HANDOVER_LOCKED"`), `OrderAuditEvent` persisted, alert emitted strictly to scoped `SHIFT_LEAD` room (`HSR`).
3. Verify on another `PACKED` order that submitting the **correct** 4-digit code succeeds (`200`), transitions to `HANDED_OVER`, and records `readyToHandoverSec`.
4. **Result:** `[ ] PASS  [ ] FAIL` · Tester / Timestamp: `________________`

---

## Scenario 4 — Sold-Out Shared Base Propagation & Switch-Off List (`R2`, `R8`, `R21`, `R22`)
1. Confirm a `Veg Mini` dish is visible on both `/public/outlets/{HSR}/menu` and `/public/outlets/{Whitefield}/menu`.
2. Mark `Veg Mini` sold out at `HSR` only (`PUT /outlets/{HSR}/veg-mini`).
   - **Expected:** Dish disappears from `HSR` guest menu immediately, **remains visible** on `Whitefield`, and appears on `HSR`'s `GET /outlets/{HSR}/switch-off-list` (with zero other-company dishes).
3. Stop `Bowlful` for the day at `HSR` (`PUT /outlets/{HSR}/brands/Bowlful/status`).
   - **Expected:** `Bowlful` hidden from `HSR` guest menu; new `Bowlful` orders at `HSR` return `409 Conflict`.
4. **Result:** `[ ] PASS  [ ] FAIL` · Tester / Timestamp: `________________`

---

## Scenario 5 — Late-Rider `D-32` Workflow & Mandatory-Note Order Cancellation (`R15`, `D-32`)
1. On an order waiting `>= 15` minutes past ready time, verify `GET /orders/{id}/delay-status` reports `needsReheat: true`.
2. As `PACKER`/`SHIFT_LEAD`, mark re-heat (`POST /orders/{id}/reheat`).
   - **Expected:** `200`, `D32_REHEAT_MARKED` audit event persisted.
3. On an order waiting `>= 30` minutes, verify `ORDER_DESK` receives `403` on `POST /orders/{id}/late-decision`, while `SHIFT_LEAD` succeeds (`200`, `HOLD`/`REMAKE_APPROVED`/`DISCARD_APPROVED`/`RELEASE_CONFIRMED`).
4. On another active order, verify `POST /orders/{id}/cancel` requires a non-empty note (`400` if blank), restricts role (`403` for `ORDER_DESK`), preserves all prior audit events, rejects repeat cancel (`409`), and suppresses future `D-32` reminders/actions (`409` on `reheat`/`late-decision`).
5. **Result:** `[ ] PASS  [ ] FAIL` · Tester / Timestamp: `________________`

---

## Client Sign-Off Block
- **Client Representative:** `___________________________`
- **Role / Date:** `_____________________________________`
- **Written Approval to Enable `ENABLE_ORDER_WORKFLOWS=true`:** `[ ] YES  [ ] NO`
