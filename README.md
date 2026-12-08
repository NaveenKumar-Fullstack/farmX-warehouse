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
| **All mock / fake data** | `src/constants/mockData.ts`, plus `src/mocks/` (new Figma dashboards, new modules) |
| Figma images in `public/` (one map) | `src/constants/assets.ts` → `<AssetImage name="…" />` |
| Data for the new dashboards | `src/repositories/dashboard.repository.ts` |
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
- `/dashboard/reconciliation` "01 · Warehouse Command Center" (physical vs accounting, switch warehouse, review variance) · `/dashboard/shipments` Warehouse Dashboard with shipment hero, driver card, change dock, active trucks · `/dashboard/smart` Smart Warehouse dashboard. Both use their own top pill nav instead of the top bar.
- Empty state "No Warehouse Activity Today": Overview with **Mother WH - Eluru** + date range **Today** (rule in `MOCK_IDLE_TODAY`).
- New sidebar modules `/returns`, `/vendors`, `/team` (generic module page, data in `src/mocks/modules.mock.ts`).
- `/dashboard` Overview · `/dashboard/stock` Real-time Stock · `/dashboard/orders` Order Fulfilment · `/dashboard/role` Role-based Home (role switch) · `/dashboard/ownership` Stock Ownership (vendor filter, sort, pagination, RTV) · `/dashboard/sla` SLA & Performance.
- `/alerts` (filters, CSV export, gate-blocked detail) and `/alerts/orders`.
- `/search` — global search with scope chips + notifications / announcements (mark read, critical-first, cold-chain only).
- **Gate & Weighbridge** — `/gate` (KPIs, entry status, activity, shipment table, 3-step Create Shipment, Gate-In confirmation; empty state for nodes with no traffic), `/gate/shipments/[id]` (details, document checklist, manifest, tracking + live route), `/gate/weighment` (tare → gross → net, slip print / PDF).
- **Receiving** — `/receiving` (Pending / Received / Variances, search, vendor filter, CSV), 3-step wizard (challan QR via camera or upload → verify qty, batch, MFG/EXP, damage photos, remarks → confirm, CN generated), `/receiving/[id]` receipt, `/receiving/variances/[id]`.
- **Inbound Operations (Figma 02 / W5–W8)** — data in `src/mocks/inbound.mock.ts` via `src/repositories/inbound.repository.ts` (session-persisted in mock mode), shared parts in `components/inbound/`. `/inbound` Inbound Receiving & GRN (+ Vendor ASN review modal) · `/gate/asn` Vendor ASN W5.12 (match PO, create shipment) · `/gate/entry` Gate Entry W5.05 (validation, net weight) · `/gate/documents` Document Verification W5.06 (verify, preview, block / approve) · `/gate/pass` Gate Pass W5.07 (print, PDF) · `/gate/security` security log · `/gate/weighbridge` Weighbridge Integration W5.10 (live gross / tare, tolerance select, breach check, authorized manual capture, save reading, exit weighment) · gate modal flow in `components/gate/GateFlow.tsx` (document preview, final approval, block entry → entry blocked, inward pass → receiving handover → exit tare, net reconciliation → outward pass → gate exit), opened from the shipment drawer on `/gate` and from W5.10 · `/gate/dock` Dock Appointment Scheduling W5.11 (book, view, reschedule) · Gate filters, Match ASN, Shipment created, Weight tolerance breach and Manual weighment override modals (`components/gate/FieldModal.tsx`) · `/receiving/verify/[id]` Receiving verification + GRN modal · `/receiving/quality` Inbound Quality Inspection W6.10 · `/receiving/blind` Blind Receiving & Staging W6.11 · `/receiving/debit-note` Vendor Debit Note W6.12 · `/receiving/scorecard` Vendor Scorecard W6.13 · receiving wizard step 3 is the Figma Receipt Summary (accepted qty, variance summary, quarantine bay) · `/put-away` filter, assign, manual QR, scan success and invalid QR modals · QR label module (`src/mocks/qr.mock.ts` via `src/repositories/qr.repository.ts`, parts in `components/qr/QrParts.tsx`): `/qr-label/queue` W7.01 (KPIs, filters, selection bar, Import CN) · `/qr-label/hierarchy` W7.02 (levels, validation, preview, save) · `/qr-label/labels` W7.05 (real QR codes, tabs, filters, manifest CSV) · `/qr-label/printed` W7.06 (scan & validate, invalid / confirm reprint / reprinted / history dialogs, log CSV and PDF) · `/qr-label/gs1` W7.08 (add / deactivate mappings) · `/qr-label/relabel` W7.09 (relabel and repack) · generate page success modal · `/qr-label` All QR Labels are Completed empty state.
- **QR Label (W7)** — `/qr-label` queue (Pending / Generated / Printed) · `/qr-label/generate` Generate QR W7.03 (duplicate-batch check, regenerate) · `/qr-label/print` Print Preview W7.04 (real QR + barcode, printer settings, simulated print job with a paper-out error and retry, browser print) · `/qr-label/complete` Label Completion.
- **Put-away (W8)** — `/put-away` queue, task details, 5-step wizard (scan product QR, allocate bin, verify bin, confirm) and Stock available modal.
- **Put-away modals (W8.03–W8.05)** — `/put-away` wizard: Choose another compatible bin, Request allocation override → Override approved, Bin scan successful / Bin mismatch, Request permitted deviation, Confirm put-away → Put-away successful → Quality release (approve / keep on hold → Quality hold / rejection), and the alternative path (Review alternative movement → Alternative put-away saved → Release alternate stock → Alternate stock available). Repository methods in `putawayQueueRepository` (requestOverride, verifyBin, requestDeviation, storePutaway, releasePutaway, holdPutaway); tasks go Ready → QC hold → Stored or On hold.
- **Storage Grid (W8.06–W8.10)** — data in `src/mocks/storage.mock.ts` via `src/repositories/storage.repository.ts` (session-persisted in mock mode), parts in `components/storage/StorageParts.tsx`. `/storage` W8.06 (zone filter, search, 5 racks × 11 bins, selected bin, Raise bin exception → Exception submitted, Start put Away queue modal, Bin transfer; replaces the generic module page) · `/storage/bin/[code]` W8.07 Bin Details (batches, Batch details, Bin audit history, Transfer Stock) · `/storage/capacity?bin=` W8.08 Bin Capacity (units / weight / volume, Edit bin capacity → Capacity updated; cannot go below stored stock) · `/storage/rules` W8.09 Put-away Strategy Rules (add / edit / enable, unique priorities, mandatory zone rule, Confirm strategy changes → Rules saved) · `/storage/replenishment?task=` W8.10 Replenishment Move (Scan reserve source, Scan pick destination, Confirm replenishment → Replenishment complete) · `/storage/transfer?task=` W8.11 Bin-to-bin Transfer (Scan source bin, Scan destination bin with Scan mismatch, Transfer validation failed → Retry destination, Confirm bin transfer → Transfer complete; `transferTaskRepository`, task BT-0048 into reserve bin C1-R03-S1-B06). The grid's Bin transfer button opens W8.11; Storage grid sits under Inbound Operations in the sidebar.
- **Receiving & Inbound Management** — `/inbound/dashboard` (Inbound pill of the top nav, sidebar Inbound Operations landing): KPIs, Inbound Operations hero (`public/Inbound operations hero.png`, the artwork supplied with the Figma), Receiving Schedule, Dock Appointments, Receiving Progress donut, Inbound Trend, Incoming Shipments (status tabs, pagination, view modal), Top Suppliers. Data in `src/mocks/inboundDashboard.mock.ts` via `src/repositories/inboundDashboard.repository.ts` (scaled by warehouse and day).
- **In Stock** — `/in-stock` overview, `/in-stock/products` (filters, New SKU, CSV), `/in-stock/products/[sku]` batches (print labels, delete), `/in-stock/reserved` (release reservation).
- **In-stock Management (W4.0x)** — tabbed module in packs per batch × warehouse: `/in-stock/overview` (W4.01), `/in-stock/all` (all filters, CSV), `/in-stock/batch/[id]` (W4.04: overview, QR units, COA & quality, movements), `/in-stock/reservations` (pick / release), `/in-stock/low-stock`, `/in-stock/restock`, `/in-stock/movements`, `/in-stock/ownership`, `/in-stock/stock-status`. Data in `ledger.repository.ts`.
- **Restock** — `/in-stock/low-stock` (Stock Depletion Alerts), `/in-stock/restock` (Monthly Restock List + submitted requests, approve / reject), `/in-stock/restock/request?records=…` (W4.08 form). `/in-stock/product/[sku]` Product Stock Details (warehouse stock, batches + unit QR, availability, movements).
- **Orders** — `/orders` New Order queue (tabs, payment / warehouse / PIN filters), `/orders/[id]/allocate` Warehouse Allocations (ranked candidates, region map, fallback policy), `/orders/[id]/task` Assign Fulfilment Task (W3.06, FEFO pick list, operator, priority, deadline, checklist). Data in `orders.repository.ts`.
- **Order Fulfilment operations** (sidebar group) — `/orders/fefo`, `/orders/processing`, `/orders/dispatched/[id]`, `/orders/delivered`, `/orders/fulfilled`, `/orders/exceptions`, `/orders/routing`, `/orders/atp`, `/orders/split`, `/orders/hold`, `/orders/compliance`, `/orders/scheduled`, `/orders/payments`, `/orders/bulk`. Each screen's data is one key of `MOCK_OPS` in `mockData.ts`, loaded / saved whole by `ops.repository.ts` (`GET / PUT /wms/ops/<key>`, hook `useOps(key)`). Shared UI in `components/ops/OpsKit.tsx`.
- **Stock Exceptions** — `/in-stock/exceptions`: type tabs, status filter, resolve / review / raise new exception, export log.
- Other sidebar modules: `/pick-pack`, `/dispatch`, `/transfer`, `/quarantine`, `/reports`, `/help` — KPIs, searchable / filterable table, CSV export and an "add" drawer (mock, kept in memory).
- `/settings` — theme (light / dark / system), **font family**, **text size**, **accent colour**, density, collapsed sidebar, reduce motion, profile, alert preferences. Saved per device and applied before first paint.

## Connecting the backend

1. Set `NEXT_PUBLIC_API_BASE_URL=https://api.example.com` in `.env.local`.
2. Make the endpoints in `src/constants/api.ts` return the same shapes as `mockData.ts` (types in `src/types`).
3. Gate, receiving and inventory live in `warehouse.repository.ts`, `receiving.repository.ts` and `inventory.repository.ts` (shared fetch helpers in `http.ts`). In mock mode their data is kept in `sessionStorage`, so demo edits survive a refresh in the same tab.
4. Nothing in the pages changes: every page calls `warehouseRepository`, which switches to `fetch` automatically. Requests send cookies (`credentials: 'include'`) — adjust in the repository if you use bearer tokens.

The auth guard is client-side (persisted user). With a real backend, also protect routes server-side (middleware / session cookie).
