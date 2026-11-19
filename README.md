# FarmX Warehouse Panel

Admin panel for FarmX warehouses and C&F nodes: dashboards, gate, receiving, stock, picking, dispatch, cold chain and SLA.
Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · zustand · next-themes · lucide icons. No chart or UI library: charts and illustrations are SVG.

```bash
cd warehousePanel
npm install
npm run dev        # http://localhost:3200
npm run build && npm start
```

Demo login (mock mode): `aisha@farmx.in` / `farmx@123` (the login page has a one-click "Demo mode" fill).

## Where things live

| What | File |
| --- | --- |
| **All mock / fake data** (one file) | `src/constants/mockData.ts` |
| Colours, fonts, text sizes, accents (JS) | `src/constants/theme.ts` |
| Colour tokens for light + dark (CSS) | `src/app/globals.css` (`:root` / `.dark`) |
| Sidebar + dashboard tab config | `src/constants/nav.ts` |
| API base URL + endpoints | `src/constants/api.ts` |
| Data access (mock ↔ API switch) | `src/repositories/warehouse.repository.ts` |
| Types | `src/types/index.ts` |
| Stores (settings, auth, warehouse scope, inbox, toasts) | `src/store/index.ts` |
| UI kit (Card, Badge, Button, Table, Tabs, states) | `src/components/ui/` |
| Charts (bars, donut, line/area, ring) | `src/components/charts/` |
| Illustrations (warehouse, trucks, forklift, rack, dock, worker) | `src/components/illustrations/` |
| Shell (sidebar, top bar, auth guard) | `src/components/layout/` |

## Screens

- `/login`, `/signup` — with validation and server-error states (Figma).
- `/dashboard` Overview · `/dashboard/stock` Real-time Stock · `/dashboard/orders` Order Fulfilment · `/dashboard/role` Role-based Home (role switch) · `/dashboard/ownership` Stock Ownership (vendor filter, sort, pagination, RTV) · `/dashboard/sla` SLA & Performance.
- `/alerts` (filters, CSV export, gate-blocked detail) and `/alerts/orders`.
- `/search` — global search with scope chips + notifications / announcements (mark read, critical-first, cold-chain only).
- **Gate & Weighbridge** — `/gate` (KPIs, entry status, activity, shipment table, 3-step Create Shipment, Gate-In confirmation; empty state for nodes with no traffic), `/gate/shipments/[id]` (details, document checklist, manifest, tracking + live route), `/gate/weighment` (tare → gross → net, slip print / PDF).
- **Receiving** — `/receiving` (Pending / Received / Variances, search, vendor filter, CSV), 3-step wizard (challan QR via camera or upload → verify qty, batch, MFG/EXP, damage photos, remarks → confirm, CN generated), `/receiving/[id]` receipt, `/receiving/variances/[id]`.
- **QR Label** — `/qr-label`: scannable QR labels (`qrcode`) per SKU from the latest receipt, printable sheet.
- **In Stock** — `/in-stock` overview, `/in-stock/products` (filters, New SKU, CSV), `/in-stock/products/[sku]` batches (print labels, delete), `/in-stock/reserved` (release reservation).
- **In-stock Management (W4.0x)** — tabbed module in packs per batch × warehouse: `/in-stock/overview` (W4.01), `/in-stock/all` (all filters, CSV), `/in-stock/batch/[id]` (W4.04: overview, QR units, COA & quality, movements), `/in-stock/reservations` (pick / release), `/in-stock/low-stock`, `/in-stock/restock`, `/in-stock/movements`, `/in-stock/ownership`, `/in-stock/stock-status`. Data in `ledger.repository.ts`.
- **Restock** — `/in-stock/low-stock` (Stock Depletion Alerts), `/in-stock/restock` (Monthly Restock List + submitted requests, approve / reject), `/in-stock/restock/request?records=…` (W4.08 form). `/in-stock/product/[sku]` Product Stock Details (warehouse stock, batches + unit QR, availability, movements).
- **Orders** — `/orders` New Order queue (tabs, payment / warehouse / PIN filters), `/orders/[id]/allocate` Warehouse Allocations (ranked candidates, region map, fallback policy), `/orders/[id]/task` Assign Fulfilment Task (W3.06, FEFO pick list, operator, priority, deadline, checklist). Data in `orders.repository.ts`.
- **Order Fulfilment operations** (sidebar group) — `/orders/fefo`, `/orders/processing`, `/orders/dispatched/[id]`, `/orders/delivered`, `/orders/fulfilled`, `/orders/exceptions`, `/orders/routing`, `/orders/atp`, `/orders/split`, `/orders/hold`, `/orders/compliance`, `/orders/scheduled`, `/orders/payments`, `/orders/bulk`. Each screen's data is one key of `MOCK_OPS` in `mockData.ts`, loaded / saved whole by `ops.repository.ts` (`GET / PUT /wms/ops/<key>`, hook `useOps(key)`). Shared UI in `components/ops/OpsKit.tsx`.
- **Stock Exceptions** — `/in-stock/exceptions`: type tabs, status filter, resolve / review / raise new exception, export log.
- Other sidebar modules: `/pick-pack`, `/storage`, `/dispatch`, `/transfer`, `/quarantine`, `/reports`, `/help` — KPIs, searchable / filterable table, CSV export and an "add" drawer (mock, kept in memory).
- `/settings` — theme (light / dark / system), **font family**, **text size**, **accent colour**, density, collapsed sidebar, reduce motion, profile, alert preferences. Saved per device and applied before first paint.

## Connecting the backend

1. Set `NEXT_PUBLIC_API_BASE_URL=https://api.example.com` in `.env.local`.
2. Make the endpoints in `src/constants/api.ts` return the same shapes as `mockData.ts` (types in `src/types`).
3. Gate, receiving and inventory live in `warehouse.repository.ts`, `receiving.repository.ts` and `inventory.repository.ts` (shared fetch helpers in `http.ts`). In mock mode their data is kept in `sessionStorage`, so demo edits survive a refresh in the same tab.
4. Nothing in the pages changes: every page calls `warehouseRepository`, which switches to `fetch` automatically. Requests send cookies (`credentials: 'include'`) — adjust in the repository if you use bearer tokens.

The auth guard is client-side (persisted user). With a real backend, also protect routes server-side (middleware / session cookie).
