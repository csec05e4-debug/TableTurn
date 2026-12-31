# TableTurn — One-Page Kitchen Staff Guide

> **Scope:** Order Desk · Kitchen Stations · Packing & Printing · Rider Handover (Release 1.0)

## 1. Order Desk (`Orders → New order`)
1. Sign in with your individual account (never share logins).
2. Select **Outlet**, **Brand** (`Bowlful`, `WrapStreet`, `Desi Dabba`), and **Source** (`DIRECT`, `PHONE`, `ZOMATO`, `SWIGGY`).
3. For `ZOMATO` / `SWIGGY`, enter the exact **app order number** (duplicates are blocked automatically). If the app supplies a 4-digit handover code, enter it so TableTurn verifies the exact code.
4. Add items & quantities — totals and promised-ready times are calculated by the server (`+3 min` buffer for `DIRECT`/`PHONE`).
5. Share the **4-digit handover code** shown once on creation with the customer/direct rider. It is masked as `••xx` on bag labels and never shown again.

## 2. Kitchen Stations (`Orders → Shared kitchen station queue`)
- Check the status badge says **`Live`** (green). Station-assigned staff are automatically locked to their assigned station.
- Tickets are sorted by promised-ready time: **Green** (on track) · **Amber** (≤ 5 min) · **Red** (overdue).
- Click **`Print slips`** if a physical station slip is needed.
- Tap **`Mark ready`** when your part finishes. The order only moves to **Packing** after *every* station ticket for that order is marked ready.
- **If connection drops:** The badge switches to **`Reconnecting…`**. Do not re-enter orders — when it returns to **`Live`**, active tickets re-sync automatically with zero duplicates.

## 3. Packing & Printing (`Packing`)
1. Open **`Ready to pack`**.
2. Type/confirm the exact **order number** and select the matching **brand label** (`Bowlful`, `WrapStreet`, or `Desi Dabba`).
3. Tap **`Verify & pack`** for each item. Wrong order numbers or wrong brand labels are blocked.
4. Once all items are verified, the bag moves to **`Bag labels ready for rider handover`**. Click **`Print labels`** to print the brand label (shows order #, veg/non-veg, quantities, packed timestamp, packed-by name, and masked code `••xx`).

## 4. Rider Handover (`Handover`)
1. Ask the rider for the **4-digit handover code** (never read it off the label — only the last 2 digits are printed).
2. Enter the code and tap **`Verify & release`**.
3. **Three wrong attempts** automatically lock the order and alert the **Shift Lead** (`D-32` policy). Do **not** release a locked bag without Shift Lead instruction.

## 5. Sold-Out & Late-Rider Rules
- **Shared base sold out:** Toggle sold-out on the outlet switch-off page — all linked brands at *that outlet* are blocked immediately (other outlets remain open). Use the **Switch-off list** to pause matching items manually on Zomato/Swiggy.
- **Late rider (`D-32`):** Automatic reminders fire at **15 min** (re-heat check) and **30 min** (Shift Lead decision). The system never auto-cancels or auto-releases an order.
