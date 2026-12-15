# Warehouse Operations Demo Script

**Target length:** 5–6 minutes
**Frontend:** https://ga-warehouse-ops-t5ro.vercel.app/login
**Backend health:** https://ga-warehouse-ops.onrender.com/health

## Before recording

- Confirm the latest Vercel deployment is live and the API health check responds successfully.
- Sign in with the production admin account, but do not show or say the password in the recording.
- Use an order created specifically for the demo if you plan to change its status or cancel it.
- Avoid the **Add product** button and notification icon: those UI controls are not fully implemented.

## 0:00–0:30 — Introduce the project

**On screen:** Open the login page, then the dashboard.

**Say:**
“This is General Aeronautics Warehouse Operations, an inventory and order-management console for
an agri-drone warehouse. It gives operators a view of stock and orders, and gives administrators
tools to control order fulfillment.”

“The frontend is a React application hosted on Vercel. It calls an Express API hosted on Render,
which stores inventory and order data in PostgreSQL.”

## 0:30–1:15 — Dashboard

**On screen:** Point to the product, order, pending, and completed metrics; then the low-stock list
and revenue panel.

**Say:**
“The dashboard summarizes current inventory and order activity. Low stock is not one fixed quantity
for every item. Each product has its own reorder level, and the app treats it as low when stock is
less than or equal to that level. Revenue excludes cancelled orders.”

## 1:15–2:10 — Search and filter inventory

**On screen:** Open Products. Search for a recognizable SKU or product name, select a category, then
turn on **Low stock only**. If useful, show a second page.

**Say:**
“A SKU, or Stock Keeping Unit, is the identifier used to distinguish a product—for example,
`GA-MTR-4010`. Search matches the SKU or product name. Category is an exact category filter, and
Low stock only applies each product’s reorder level.”

“Search waits until I pause typing for 300 milliseconds before requesting results. That debounce
avoids sending an API request for every keystroke. The API does the filtering and returns a page of
20 products at a time.”

“Prices are stored as whole paise in the database, then displayed as rupees. Using integer currency
units avoids floating-point rounding in price calculations.”

**Optional interaction:** Press `/` or Ctrl+K in the top search to show the navigation command
palette. Explain that this searches app destinations, not product records.

## 2:10–3:10 — Create an order

**On screen:** Open Create. Enter a customer, search for a product by SKU or name, add a line, change
the quantity, and point out the live total. Submit if you have prepared safe demo data.

**Say:**
“The order form lets an operator select products and quantities. The displayed total is a preview;
the backend reads the authoritative product prices and checks inventory again when the order is
submitted.”

“Order creation and stock deduction happen in one database transaction. If an item is unavailable,
the request is rejected with a shortage response instead of allowing stock to go negative.”

## 3:10–4:00 — Track fulfillment

**On screen:** Open Orders, filter by status, and show the demo order. As an admin, move a demo
Pending order to Processing, then to Completed. If appropriate, show cancellation on a separate
eligible demo order.

**Say:**
“Orders follow a controlled lifecycle: Pending, Processing, then Completed. Pending or Processing
orders can be cancelled; cancelling restores their stock. A completed order cannot be cancelled
through this workflow.”

“Employees see and manage their own orders. Administrators can view all orders, advance statuses,
and cancel any eligible order.”

## 4:00–5:00 — Explain permissions and code structure

**On screen:** Briefly show the project structure or relevant files in the editor.

**Say:**
“The frontend hides actions that a role should not use, but that is only a usability measure. The
backend is the security boundary: it verifies the bearer token, reloads the user’s role from the
database, and checks permissions on protected API routes. It also checks order ownership, so an
employee cannot access another employee’s order by changing an ID.”

“The backend is organized into routes, request validation, controllers, services, and repositories.
Routes define the endpoint and access checks; controllers handle HTTP input and responses; services
enforce business rules; repositories run parameterized SQL against PostgreSQL.”

## 5:00–5:30 — Technical decisions and close

**On screen:** Show the API health endpoint or return to the dashboard.

**Say:**
“A few decisions protect data integrity: SQL parameters keep user input separate from query text;
transactions and row locks prevent concurrent orders from overselling the same item; and idempotency
keys help prevent duplicate orders when a request is retried.”

“The goal is to make stock and order status visible to the team while keeping inventory changes
consistent and permissions enforced by the API.”

## Technical reference for Q&A

- Product filters: case-insensitive name/SKU search, exact category ID, and
  `stock <= reorder_level`; paginated with SQL `LIMIT` and `OFFSET`.
- Dashboard: aggregate counts, non-cancelled revenue, and a low-stock list.
- Orders: status filtering; employee queries are scoped to the authenticated user.
- Order writes: lock affected product rows in a consistent order, validate stock, write order and
  stock movements, then commit together.
- Admin actions: product/category management, order status changes, and role changes are checked
  on the backend, not just hidden in the UI.
