/**
 * ============================================================================
 * FARMX WAREHOUSE — ALL MOCK DATA (single file)
 * ============================================================================
 * Every number, name and list the panel shows while the backend is not wired.
 * Pages never import this file directly — they go through
 * `src/repositories/warehouse.repository.ts`, which returns this data in mock
 * mode and calls the API (`src/constants/api.ts`) once NEXT_PUBLIC_API_BASE_URL is set.
 */
import type {AllocationCandidate, OrderRegion, OrderStage, PickLine, SalesOrder, SalesOrderItem, Kpi, QrLabelItem, Receipt, RecvItem, Variance, ModulePage, Notification, Order, User, Warehouse} from '@/types';

export const MOCK_USER: User = {id: 'u1', name: 'Aisha', role: 'Warehouse Manager', email: 'aisha@farmx.in', initials: 'A'};

export const MOCK_DATE_RANGE = '01 Nov 2026 – 27 Nov 2026';

export const MOCK_WAREHOUSES: Warehouse[] = [
  {id: 'mother', name: 'Mother WH', short: 'Mother WH - Eluru', location: 'Eluru Mega Facility', zone: 'Zone A-F', totalStock: 52600, available: 46120, reserved: 4880, inToday: 5200, outToday: 3160, utilization: 88, share: 38.3, kind: 'mother'},
  {id: 'tanuku', name: 'Tanuku C&F', short: 'Tanuku C&F', location: 'Delta Hub', zone: 'Bay 1-4', totalStock: 18260, available: 16420, reserved: 1220, inToday: 2110, outToday: 1540, utilization: 74, share: 15.4, kind: 'cf'},
  {id: 'nuzvid', name: 'Nuzvid C&F', short: 'Nuzvid C&F', location: 'Horticulture Cluster', zone: 'Bay 1-2', totalStock: 17980, available: 15890, reserved: 1430, inToday: 1620, outToday: 1230, utilization: 69, share: 13.9, kind: 'cf'},
  {id: 'anaparthy', name: 'Anaparthy C&F', short: 'Anaparthy C&F', location: 'Feed & Aqua Terminal', zone: 'Bay 1-3', totalStock: 15740, available: 13960, reserved: 1240, inToday: 1250, outToday: 1060, utilization: 62, share: 12.2, kind: 'cf'},
  {id: 'gannavaram', name: 'Gannavaram C&F', short: 'Gannavaram C&F', location: 'Airport Cold Hub', zone: 'Bay 1', totalStock: 12880, available: 11930, reserved: 950, inToday: 1020, outToday: 860, utilization: 51, share: 11.1, kind: 'cf'},
  {id: 'bhimavaram', name: 'Bhimavaram C&F', short: 'Bhimavaram C&F', location: 'Coastal Aqua Hub', zone: 'Bay 1-2', totalStock: 11621, available: 10480, reserved: 820, inToday: 940, outToday: 790, utilization: 47, share: 9.0, kind: 'cf'},
];



































// ── Search & notifications ──────────────────────────────────────────────────
export const MOCK_SEARCH_FILTERS = [
  {id: 'order', label: 'Order', sub: 'PO / SO / Dispatch', icon: 'cart', tone: 'blue' as const},
  {id: 'consignment', label: 'Consignment', sub: 'CN / Waybill', icon: 'truck', tone: 'green' as const},
  {id: 'batch', label: 'Batch', sub: 'Lot & Formulation', icon: 'layers', tone: 'orange' as const},
  {id: 'qr', label: 'QR Code', sub: 'Unit & Pallet ID', icon: 'qr', tone: 'sky' as const},
  {id: 'vehicle', label: 'Vehicle', sub: 'Truck Plate & Bay', icon: 'truck2', tone: 'grey' as const},
  {id: 'invoice', label: 'Invoice', sub: 'GST / E-Way bill', icon: 'receipt', tone: 'purple' as const},
];

export const MOCK_NOTIFICATIONS: Notification[] = [
  {id: 'n1', title: 'Order ORD-10256 dispatched from Nuzvid C&F.', tag: 'Outbound', tone: 'green', time: '2 minutes ago', meta: ['Vehicle: AP-39-TG-8812', 'Carrier: GreenLogix FastFleet'], icon: 'check', unread: true},
  {id: 'n2', title: 'Low stock alert: Layer Feed 50 kg (LF-050) – 25 units left.', tag: 'Re-order Triggered', tone: 'amber', time: '15 minutes ago', meta: ['Location: Bay 04 - Shelf B', 'Threshold: 50 units'], icon: 'box', unread: true},
  {id: 'n3', title: 'Receipt completed: CN-2501000876 (Poultry Vaccine).', tag: 'Verified QC', tone: 'blue', time: '42 minutes ago', meta: ['Vendor: BioMed Agritech', 'Gross Wt: 3,420 kg'], icon: 'receipt'},
  {id: 'n4', title: 'Temperature excursion: IBD Vaccine (IBD-001) – 12.4°C.', tag: 'Critical SLA Breach', tone: 'red', time: '1 hour ago', meta: ['Chamber C-03 (Target 2°C - 8°C)', 'Action: Auto-Quarantine Initiated'], icon: 'warning', critical: true, action: 'Resolve QA'},
  {id: 'n5', title: 'Transfer TRF-0045 in transit to Tanuku C&F.', tag: 'Inter-Hub Stock', tone: 'purple', time: '1 hour ago', meta: ['ETA: 16:45 IST', 'Payload: 450 Bags Pellet Feed'], icon: 'swap'},
  {id: 'n6', title: 'Cycle count completed: Rack A-07 (98.6% match).', tag: 'Inventory', tone: 'blue', time: '2 hours ago', meta: ['Counted by: Ramesh', '3 variances logged'], icon: 'layers'},
  {id: 'n7', title: 'Gate pass issued: VetCare Pharma RTV, 1,240 units.', tag: 'Reverse Logistics', tone: 'purple', time: '3 hours ago', meta: ['Dock 4', 'Debit note DN-0091'], icon: 'swap'},
];

export const MOCK_ANNOUNCEMENTS: Notification[] = [
  {id: 'an1', title: 'Cold-chain SOP updated: dual sign-off for vaccine release.', tag: 'Policy', tone: 'blue', time: 'Today, 09:00', meta: ['Applies to: all C&F nodes'], icon: 'receipt'},
  {id: 'an2', title: 'Diwali dispatch freeze: 1–3 Nov (completed).', tag: 'Operations', tone: 'amber', time: 'Yesterday', meta: ['Resume normal waves'], icon: 'warning'},
  {id: 'an3', title: 'New Honeywell scanners rolled out at Mother WH.', tag: 'Equipment', tone: 'green', time: '2 days ago', meta: ['Pair from Settings → Devices'], icon: 'qr'},
];

/** Sample orders behind the mock search index. */
export const MOCK_ORDERS: Order[] = [
  {id: 'ORD-10256', customer: 'Sri Sai Farms', route: 'Route #8 - South Corridor', warehouse: 'Nuzvid C&F', skus: 4, detail: '1,250 kg broiler mash', status: 'Picking', eta: '5:00 PM'},
  {id: 'ORD-10257', customer: 'ABC Agro', route: 'Route #3 - Central Junction', warehouse: 'Mother WH', skus: 12, detail: '3,800 kg mineral pre-mix', status: 'Packing', eta: '5:30 PM'},
  {id: 'ORD-10258', customer: 'Green FarmX', route: 'Route #12 - Coastal Link', warehouse: 'Tanuku C&F', skus: 8, detail: '2,100 kg veterinary vials', status: 'Dispatched', eta: '6:15 PM'},
  {id: 'ORD-10259', customer: 'Lakshmi Hatcheries', route: 'Route #5 - Delta Belt', warehouse: 'Anaparthy C&F', skus: 6, detail: '900 kg layer feed', status: 'Allocated', eta: '6:40 PM'},
  {id: 'ORD-10260', customer: 'Venkata Layers', route: 'Route #2 - North Ring', warehouse: 'Mother WH', skus: 3, detail: '40 vials ND LaSota', status: 'New', eta: '7:10 PM'},
  {id: 'ORD-10261', customer: 'Krishna Broilers', route: 'Route #8 - South Corridor', warehouse: 'Nuzvid C&F', skus: 9, detail: '2,600 kg starter crumble', status: 'Picking', eta: '7:20 PM'},
  {id: 'ORD-10262', customer: 'Durga Poultry', route: 'Route #11 - Canal Road', warehouse: 'Gannavaram C&F', skus: 5, detail: '20 bottles Enrofloxacin', status: 'Exception', eta: '—'},
  {id: 'ORD-10263', customer: 'Annapurna Farms', route: 'Route #3 - Central Junction', warehouse: 'Mother WH', skus: 7, detail: '1,100 kg grower mash', status: 'Packing', eta: '7:45 PM'},
  {id: 'ORD-10264', customer: 'Sai Ram Farms', route: 'Route #12 - Coastal Link', warehouse: 'Tanuku C&F', skus: 4, detail: '600 kg vitamin premix', status: 'Delivered', eta: 'Done'},
  {id: 'ORD-10265', customer: 'Ganga Hatcheries', route: 'Route #9 - Bhimavaram', warehouse: 'Bhimavaram C&F', skus: 10, detail: '3,000 kg layer mash', status: 'Dispatched', eta: '8:05 PM'},
  {id: 'ORD-10266', customer: 'Sri Lakshmi Poultry', route: 'Route #5 - Delta Belt', warehouse: 'Anaparthy C&F', skus: 2, detail: '10 bags HVT diluent', status: 'Fulfilled', eta: 'Done'},
  {id: 'ORD-10267', customer: 'Venkateswara Agro', route: 'Route #2 - North Ring', warehouse: 'Mother WH', skus: 6, detail: '1,450 kg broiler finisher', status: 'Allocated', eta: '8:30 PM'},
];

/** Catalogue used by global search (order / CN / batch / vehicle / invoice). */
export const MOCK_SEARCH_INDEX = [
  ...MOCK_ORDERS.map(o => ({type: 'Order', code: o.id, title: `${o.customer} · ${o.warehouse}`, href: '/dashboard/orders'})),
  {type: 'Consignment', code: 'CN-2501000876', title: 'Poultry Vaccine · BioMed Agritech', href: '/receiving'},
  {type: 'Batch', code: 'B-44091', title: 'Layer Feed 50 kg · Bin A1-05', href: '/in-stock'},
  {type: 'Batch', code: 'VAC-9021', title: 'Poultry Vaccine 1000 doses · Bin B2-03', href: '/in-stock'},
  {type: 'Vehicle', code: 'AP 37 BC 2210', title: 'ABC feed ltd. · Gate blocked', href: '/alerts'},
  {type: 'Vehicle', code: 'AP-39-TG-8812', title: 'GreenLogix FastFleet · In transit', href: '/gate'},
  {type: 'Invoice', code: 'INV-26-11-0451', title: 'ABC Agro · ₹ 3,84,000', href: '/reports'},
  {type: 'QR Code', code: 'PLT-00981', title: 'Pallet · Rack B2 · 40 bags', href: '/qr-label'},
];

// ── Auth screens ────────────────────────────────────────────────────────────
export const MOCK_AUTH_STATS = [
  {value: '1,174', label: 'Units in flow'},
  {value: '14', label: 'Docks active'},
  {value: '4.6°C', label: 'Cold vault'},
];
/** Demo login (mock mode only). */

// ── Sidebar modules (generic module pages) ──────────────────────────────────
const k = (id: string, label: string, value: string, tone: Kpi['tone'], icon: string, hint?: string): Kpi => ({id, label, value, tone, icon, hint});

export const MOCK_MODULES: ModulePage[] = [
  {
    slug: 'pick-pack', title: 'Pick & Pack', subtitle: 'FEFO pick waves, tote tracking and pack QC.', icon: 'hand', primaryAction: 'Release wave',
    kpis: [k('w', 'Active waves', '6', 'blue', 'layers'), k('p', 'Picking', '258', 'orange', 'hand'), k('c', 'Complete', '62%', 'green', 'check'), k('m', 'Mispicks today', '0', 'green', 'scan')],
    columns: [{key: 'wave', label: 'Wave'}, {key: 'orders', label: 'Orders', align: 'right'}, {key: 'picker', label: 'Picker'}, {key: 'zone', label: 'Zone'}, {key: 'progress', label: 'Progress', align: 'right'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {wave: 'WV-2711-01', orders: 24, picker: 'Ramesh', zone: 'A & B', progress: '67%', status: 'Picking'},
      {wave: 'WV-2711-02', orders: 18, picker: 'Suresh', zone: 'Cold C', progress: '40%', status: 'Picking'},
      {wave: 'WV-2711-03', orders: 12, picker: 'Lakshmi', zone: 'D', progress: '100%', status: 'Packing'},
      {wave: 'WV-2711-04', orders: 30, picker: '—', zone: 'A', progress: '0%', status: 'Queued'},
    ],
  },
  {
    slug: 'storage', title: 'Storage Grid', subtitle: 'Rack, bin and cold-room occupancy across zones.', icon: 'grid', primaryAction: 'Re-slot bins',
    kpis: [k('o', 'Bin occupancy', '74%', 'orange', 'grid'), k('f', 'Free bins', '412', 'green', 'check'), k('c', 'Cold rooms', '3 / 3 OK', 'blue', 'snow'), k('r', 'Blocked bins', '7', 'red', 'warning')],
    columns: [{key: 'zone', label: 'Zone'}, {key: 'type', label: 'Type'}, {key: 'bins', label: 'Bins', align: 'right'}, {key: 'used', label: 'Used', align: 'right'}, {key: 'temp', label: 'Temp'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {zone: 'Zone A', type: 'Dry racks', bins: 480, used: '88%', temp: 'Ambient', status: 'Near Full'},
      {zone: 'Zone B', type: 'Dry racks', bins: 420, used: '71%', temp: 'Ambient', status: 'Healthy'},
      {zone: 'Cold C', type: 'Cold room 2–8°C', bins: 160, used: '64%', temp: '4.6°C', status: 'Healthy'},
      {zone: 'Zone D', type: 'Bulk floor', bins: 90, used: '52%', temp: 'Ambient', status: 'Healthy'},
      {zone: 'Quarantine Q', type: 'Hold area', bins: 40, used: '30%', temp: 'Ambient', status: 'Restricted'},
    ],
  },
  {
    slug: 'dispatch', title: 'Packing & Dispatch', subtitle: 'Staging, vehicle loading and gate-out with POD.', icon: 'package', primaryAction: 'Plan dispatch',
    kpis: [k('d', 'Docks in use', '3 / 5', 'blue', 'truck'), k('r', 'Ready to load', '12', 'green', 'check'), k('t', 'In transit', '8 trucks', 'orange', 'truck'), k('c', 'Cold shipments', '04', 'sky', 'snow')],
    columns: [{key: 'id', label: 'Shipment'}, {key: 'to', label: 'Destination'}, {key: 'vehicle', label: 'Vehicle'}, {key: 'orders', label: 'Orders', align: 'right'}, {key: 'dock', label: 'Dock'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {id: 'SHP-2026-1842', to: 'Tanuku C&F', vehicle: 'AP 39 TG 8812', orders: 6, dock: 'D-04', status: 'Ready'},
      {id: 'SHP-2026-1864', to: 'Nuzvid C&F', vehicle: 'AP 05 TT 1180', orders: 4, dock: '—', status: 'In Transit'},
      {id: 'SHP-2026-1888', to: 'Vijayawada hub', vehicle: '—', orders: 9, dock: '—', status: 'Draft'},
      {id: 'SHP-2026-1890', to: 'Gannavaram C&F', vehicle: 'AP 16 CK 0909', orders: 3, dock: 'D-06', status: 'Loading'},
    ],
  },
  {
    slug: 'transfer', title: 'Transfer & Count', subtitle: 'Inter-hub transfers and cycle counts.', icon: 'swap', primaryAction: 'New transfer',
    kpis: [k('t', 'Transfers in transit', '5', 'purple', 'swap'), k('c', 'Counts due', '3', 'amber', 'clipboard'), k('a', 'Count accuracy', '98.6%', 'green', 'check'), k('v', 'Variances', '3', 'red', 'warning')],
    columns: [{key: 'id', label: 'Reference'}, {key: 'kind', label: 'Kind'}, {key: 'from', label: 'From'}, {key: 'to', label: 'To / Area'}, {key: 'payload', label: 'Payload'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {id: 'TRF-0045', kind: 'Transfer', from: 'Mother WH', to: 'Tanuku C&F', payload: '450 bags pellet feed', status: 'In Transit'},
      {id: 'TRF-0046', kind: 'Transfer', from: 'Nuzvid C&F', to: 'Mother WH', payload: '120 vials ND', status: 'Draft'},
      {id: 'CC-A07', kind: 'Cycle count', from: 'Mother WH', to: 'Rack A-07', payload: '84 bins', status: 'Due'},
      {id: 'CC-B02', kind: 'Cycle count', from: 'Mother WH', to: 'Rack B-02', payload: '60 bins', status: 'Completed'},
    ],
  },
  {
    slug: 'quarantine', title: 'Quarantine & Expiry', subtitle: 'Held lots, QC decisions and near-expiry clearance.', icon: 'history', primaryAction: 'Release lot',
    kpis: [k('q', 'In quarantine', '3 lots', 'red', 'warning'), k('e', 'Near expiry', '12', 'amber', 'calendar'), k('x', 'Expired', '0', 'green', 'check'), k('r', 'RTV due', '1,240 u', 'purple', 'swap')],
    columns: [{key: 'lot', label: 'Lot'}, {key: 'item', label: 'Item'}, {key: 'reason', label: 'Reason'}, {key: 'qty', label: 'Qty', align: 'right'}, {key: 'since', label: 'Since'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {lot: 'IBD-001', item: 'IBD Vaccine', reason: 'Temperature excursion 12.4°C', qty: '120 vials', since: '27 Nov', status: 'Quarantine'},
      {lot: 'CN-2501000876', item: 'Poultry Vaccine', reason: 'Missing COA', qty: '3,420 kg', since: '27 Nov', status: 'Quarantine'},
      {lot: 'D0714', item: 'Marek’s HVT diluent', reason: 'Expires 05 Dec', qty: '62 bags', since: '20 Nov', status: 'Near Expiry'},
      {lot: 'B24-901', item: 'Poultry Vaccine PV-210', reason: 'Expires 12 Dec', qty: '410 vials', since: '18 Nov', status: 'Near Expiry'},
    ],
  },
  {
    slug: 'reports', title: 'Reports', subtitle: 'Scheduled and on-demand warehouse reports.', icon: 'chart', primaryAction: 'New report',
    kpis: [k('s', 'Scheduled', '9', 'blue', 'calendar'), k('g', 'Generated today', '14', 'green', 'check'), k('f', 'Failed', '0', 'green', 'check'), k('d', 'Downloads', '62', 'orange', 'download')],
    columns: [{key: 'name', label: 'Report'}, {key: 'scope', label: 'Scope'}, {key: 'freq', label: 'Frequency'}, {key: 'last', label: 'Last run'}, {key: 'format', label: 'Format'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {name: 'Stock ledger', scope: 'All warehouses', freq: 'Daily 06:00', last: '27 Nov 06:00', format: 'XLSX', status: 'Ready'},
      {name: 'FEFO compliance', scope: 'Mother WH', freq: 'Weekly Mon', last: '24 Nov 06:00', format: 'PDF', status: 'Ready'},
      {name: 'SLA & OTIF', scope: 'All hubs', freq: 'Daily 07:00', last: '27 Nov 07:00', format: 'PDF', status: 'Ready'},
      {name: 'Vendor SOR ageing', scope: 'All vendors', freq: 'Monthly', last: '01 Nov 06:00', format: 'XLSX', status: 'Ready'},
    ],
  },
  {
    slug: 'help', title: 'Help & Support', subtitle: 'Guides, SOPs and the warehouse support desk.', icon: 'help', primaryAction: 'Raise ticket',
    kpis: [k('o', 'Open tickets', '2', 'amber', 'clipboard'), k('r', 'Resolved (7d)', '11', 'green', 'check'), k('t', 'Avg. response', '18 min', 'blue', 'timer'), k('s', 'SOP guides', '24', 'purple', 'book')],
    columns: [{key: 'id', label: 'Ticket'}, {key: 'subject', label: 'Subject'}, {key: 'area', label: 'Area'}, {key: 'opened', label: 'Opened'}, {key: 'owner', label: 'Owner'}, {key: 'status', label: 'Status', badge: true}],
    rows: [
      {id: 'WH-TK-219', subject: 'Zebra ZD421 not printing cold labels', area: 'QR Label', opened: '27 Nov', owner: 'IT desk', status: 'Open'},
      {id: 'WH-TK-214', subject: 'Weighbridge sync delay', area: 'Gate', opened: '26 Nov', owner: 'Ops support', status: 'In Progress'},
      {id: 'WH-TK-201', subject: 'Scanner pairing EDA51', area: 'Devices', opened: '22 Nov', owner: 'IT desk', status: 'Resolved'},
    ],
  },
];


// ── Receiving ───────────────────────────────────────────────────────────────
const RX_ITEMS: RecvItem[] = [
  {sku: 'PAR-500', name: 'Paracetamol 500mg', form: 'Tablets', expected: 500, received: 500, batch: 'B24001', mfg: '2025-01-01', exp: '2027-01-01', icon: 'pill'},
  {sku: 'AMO-250', name: 'Amoxicillin 250mg', form: 'Capsules', expected: 300, received: 300, batch: 'A24011', mfg: '2025-01-01', exp: '2027-01-01', icon: 'syringe'},
  {sku: 'OME-220', name: 'Omeprazole 20mg', form: 'Capsules', expected: 200, received: 200, batch: 'C24007', mfg: '2025-01-01', exp: '2027-01-01', icon: 'flask'},
];
const RX_BASE = [
  {vendor: 'ABC Feeds', product: 'Poultry Feed Mix (50kg bags)', vehicle: 'AP 07 TA 8841'},
  {vendor: 'NutriCare', product: 'Vitamin Mineral Premix', vehicle: 'AP 39 TG 1120'},
  {vendor: 'AgroLife', product: 'Organic Fertilizer Concentrate', vehicle: 'TS 08 UB 4471'},
  {vendor: 'Green Feed', product: 'Silage Bales Grade A', vehicle: 'AP 16 CK 0909'},
];
const rxItems = (total: number): RecvItem[] => {
  const split = [0.5, 0.3, 0.2];
  return RX_ITEMS.map((it, i) => ({...it, expected: Math.round(total * split[i]!), received: 0, batch: '', mfg: '', exp: ''}));
};
const RX_QTY = [1000, 500, 2000, 1500];

export const MOCK_RECEIPTS: Receipt[] = [
  ...Array.from({length: 12}, (_, i): Receipt => {
    const b = RX_BASE[i % 4]!;
    return {id: `SHP-2026-${String(i + 1).padStart(3, '0')}`, ...b, po: `PO-${4578 + i + (i > 1 ? 1 : 0)}`, gateArrival: `${10 + Math.floor(i / 3)}:${String(42 - i * 3).padStart(2, '0')} AM`, status: 'Approved', items: rxItems(RX_QTY[i % 4]!)};
  }),
  ...Array.from({length: 48}, (_, i): Receipt => {
    const b = RX_BASE[i % 4]!;
    const total = RX_QTY[i % 4]!;
    return {
      id: `SHP-2026-${String(101 + i)}`, ...b, po: `PO-${4578 + (i % 4) + (i % 4 > 1 ? 1 : 0)}`, gateArrival: '09:30 AM', status: 'Received',
      cn: `CN-25010${String(876 + i).padStart(5, '0')}`, receiptDate: `${String(26 - Math.floor(i / 6)).padStart(2, '0')} Nov 2026`, damaged: 0,
      items: rxItems(total).map((x, j) => ({...x, received: x.expected, batch: RX_ITEMS[j]!.batch, mfg: RX_ITEMS[j]!.mfg, exp: RX_ITEMS[j]!.exp})),
    };
  }),
];

export const MOCK_VARIANCES: Variance[] = [
  {id: 'VAR-201', shipmentId: 'SHP-2026-201', vendor: 'ABC Feeds', product: 'Poultry Feed Mix (50kg bags)', po: 'PO-4680', sku: 'PAR-500', skuName: 'Paracetamol 500mg', expected: 500, received: 480, shortage: 20, excess: 0, damaged: 0, kind: 'short', remarks: '20 qty short as per counting. Packaging found OK.', photos: [{id: 'p1', name: 'Carton_Puncture_01.jpg', art: 'carton'}, {id: 'p2', name: 'Blister_Strip_Rip.jpg', art: 'blister'}]},
  {id: 'VAR-202', shipmentId: 'SHP-2026-202', vendor: 'ABC Feeds', product: 'Poultry Feed Mix (50kg bags)', po: 'PO-4578', sku: 'LF-050', skuName: 'Layer Feed 50kg', expected: 1000, received: 1000, shortage: 0, excess: 0, damaged: 4, kind: 'damaged', remarks: '4 bags torn at the stitching, contents spilled. Segregated to quarantine.', photos: [{id: 'p3', name: 'Carton_Puncture_02.jpg', art: 'carton'}]},
  {id: 'VAR-203', shipmentId: 'SHP-2026-203', vendor: 'NutriCare', product: 'Vitamin Mineral Premix', po: 'PO-4579', sku: 'BMP-020', skuName: 'Broiler Mineral Premix', expected: 500, received: 488, shortage: 12, excess: 0, damaged: 0, kind: 'short', remarks: 'Short 12 drums against challan DC-55102. Vendor informed.', photos: []},
  {id: 'VAR-204', shipmentId: 'SHP-2026-204', vendor: 'AgroLife', product: 'Organic Fertilizer Concentrate', po: 'PO-4581', sku: 'DCP-025', skuName: 'Dicalcium Phosphate', expected: 2000, received: 2040, shortage: 0, excess: 40, damaged: 0, kind: 'excess', remarks: '40 extra bags received. Held pending vendor credit note.', photos: []},
  {id: 'VAR-205', shipmentId: 'SHP-2026-205', vendor: 'Green Feed', product: 'Silage Bales Grade A', po: 'PO-4582', sku: 'SIL-A', skuName: 'Silage Bales Grade A', expected: 1500, received: 1500, shortage: 0, excess: 0, damaged: 0, kind: 'matched', remarks: 'Recount matched the challan after re-weighing.', photos: []},
];

/** Quarantine bay that damaged units are auto-routed to on receipt (Figma Receipt Summary). */
export const MOCK_QUARANTINE_BAY = 'Bay Q-04';
export const MOCK_RECEIVING_STEPS = ['Step 1: Queue', 'Step 2: Scan / Upload', 'Step 3: Verification'];

/** Last confirmed receipt waiting for labels (QR Label queue). */
export const MOCK_QR_QUEUE = {
  cn: 'CN-2501000876',
  items: [
    {sku: 'PAR-500', name: 'Paracetamol 500mg', batch: 'B24001', qty: 480, exp: '2027-01-01'},
    {sku: 'AMO-250', name: 'Amoxicillin 250mg', batch: 'A24011', qty: 300, exp: '2027-01-01'},
    {sku: 'OME-220', name: 'Omeprazole 20mg', batch: 'C24007', qty: 200, exp: '2027-01-01'},
  ] as QrLabelItem[],
};

// ── Sales orders (New Order list) ───────────────────────────────────────────
const ORDER_CUSTOMERS = [
  {customer: 'Shivam Dairy Farm', place: 'Meerut', state: 'Uttar Pradesh', pin: '250001'},
  {customer: 'Gokul Cattle Farm', place: 'Hapur', state: 'Uttar Pradesh', pin: '245101'},
  {customer: 'Shree Ram Dairy', place: 'Bulandshahr', state: 'Uttar Pradesh', pin: '203001'},
  {customer: 'Kisan Dairy Farm', place: 'Aligarh', state: 'Uttar Pradesh', pin: '202001'},
  {customer: 'Nandini Gaushala', place: 'Mathura', state: 'Uttar Pradesh', pin: '281001'},
  {customer: 'Anand Dairy Farm', place: 'Vrindavan', state: 'Uttar Pradesh', pin: '281121'},
];
const ORDER_PRODUCTS = [
  {product: 'Cattle Feed (Nutri Plus)', pack: '50 kg Bag', tone: '#16a34a', sku: 'CF-050'},
  {product: 'Cattle Feed (Milk Rich)', pack: '50 kg Bag', tone: '#0ea5e9', sku: 'CF-051'},
  {product: 'Calf Starter Feed', pack: '25 kg Bag', tone: '#a855f7', sku: 'CS-025'},
  {product: 'Cattle Feed (Growth Mix)', pack: '50 kg Bag', tone: '#65a30d', sku: 'CF-052'},
  {product: 'Mineral Mix (Cattle)', pack: '25 kg Bag', tone: '#ca8a04', sku: 'MM-025'},
];
const ORDER_WAREHOUSES = ['Central Warehouse (CW01)', 'C&F – Delhi NCR (DF01)', 'C&F – Aligarh (AL01)', 'C&F – Mathura (MT01)'];
const ORDER_QTY = [100, 60, 40, 75, 20, 50];
const EXTRA_ITEMS: SalesOrderItem[] = [
  {sku: 'MM-005', name: 'Mineral Mix – 5 kg', qty: 30, unit: 'Bag', icon: 'flask'},
  {sku: 'CP-001', name: 'Calcium Powder – 1 kg', qty: 20, unit: 'Pack', icon: 'vitamin'},
];

/** 135 orders: 64 New, 52 Paid, 11 Pending payment, 8 Unassigned (exclusive queues). */
const buildOrders = (): SalesOrder[] => {
  const plan: [OrderStage, number][] = [
    ['New', 64],
    ['Paid', 52],
    ['Pending', 11],
    ['Unassigned', 8],
  ];
  const out: SalesOrder[] = [];
  let n = 0;
  for (const [stage, count] of plan)
    for (let i = 0; i < count; i++, n++) {
      const c = ORDER_CUSTOMERS[n % 6]!;
      const p = ORDER_PRODUCTS[[0, 1, 2, 3, 4, 0][n % 6]!]!;
      const qty = ORDER_QTY[n % 6]!;
      const payment: SalesOrder['payment'] = stage === 'Pending' || (stage === 'New' && (n % 6 === 2 || n % 6 === 4)) ? 'Pending' : 'Paid';
      const assigned = stage === 'Paid' || (stage === 'New' && payment === 'Paid') || (stage === 'Pending' && i % 2 === 0);
      const day = 27 - Math.floor(n / 9);
      out.push({
        id: `FX-ORD-${10248 - n}`, ...c, region: 'UP', product: p.product, pack: p.pack, productTone: p.tone, qty, unit: 'Bags', payment,
        warehouse: assigned ? ORDER_WAREHOUSES[n % 4] : undefined, stage, date: `2026-11-${String(Math.max(day, 1)).padStart(2, '0')}T${String(9 + (n % 8)).padStart(2, '0')}:${String((n * 7) % 60).padStart(2, '0')}`,
        items: [{sku: p.sku, name: `${p.product} – ${p.pack.replace(' Bag', '')}`, qty, unit: 'Bag', icon: 'sack'}, ...EXTRA_ITEMS], deliveryType: n % 5 === 0 ? 'Express Delivery' : 'Normal Delivery',
      });
    }
  return out;
};
/** The Figma allocation example (Indore, MP). */
export const MOCK_FEATURED_ORDER: SalesOrder = {
  id: 'FX-ORD-48291', customer: 'Rajesh Dairy Farm', place: 'Indore', state: 'Madhya Pradesh', region: 'MP', pin: '450001', product: 'Cattle Feed', pack: '50 kg Bag', productTone: '#16a34a',
  qty: 100, unit: 'Bags', payment: 'Paid', stage: 'New', date: '2026-11-24T10:24', deliveryType: 'Normal Delivery',
  items: [{sku: 'CF-050', name: 'Cattle Feed – 50 kg', qty: 100, unit: 'Bag', icon: 'sack'}, ...EXTRA_ITEMS],
};
export const MOCK_SALES_ORDERS: SalesOrder[] = [MOCK_FEATURED_ORDER, ...buildOrders().slice(1)];

// ── Warehouse allocation ────────────────────────────────────────────────────
export const MOCK_ALLOC_CANDIDATES: Record<OrderRegion, AllocationCandidate[]> = {
  MP: [
    {code: 'IDR01', name: 'Indore C&F', type: 'C&F Warehouse', stock: 'All items available', distanceKm: 18, eta: 'Same day', etaHint: '(4–6 hrs)', sameDay: true, area: 'Indore, Dewas, Ujjain', cold: true, x: 32, y: 62},
    {code: 'BPL01', name: 'Bhopal C&F', type: 'C&F Warehouse', stock: 'All items available', distanceKm: 195, eta: 'Next day', etaHint: '(12–18 hrs)', sameDay: false, area: 'Bhopal, Sehore, Raisen', cold: true, x: 70, y: 38},
    {code: 'CW01', name: 'Central WH', type: 'C&F Warehouse', stock: 'All items available', distanceKm: 245, eta: 'Next day', etaHint: '(18–24 hrs)', sameDay: false, area: 'MP (All Districts)', cold: true, x: 84, y: 60},
  ],
  UP: [
    {code: 'MT01', name: 'C&F – Mathura', type: 'C&F Warehouse', stock: 'All items available', distanceKm: 22, eta: 'Same day', etaHint: '(4–6 hrs)', sameDay: true, area: 'Mathura, Vrindavan, Agra', cold: true, x: 38, y: 64},
    {code: 'AL01', name: 'C&F – Aligarh', type: 'C&F Warehouse', stock: 'All items available', distanceKm: 64, eta: 'Same day', etaHint: '(6–8 hrs)', sameDay: true, area: 'Aligarh, Hathras, Bulandshahr', cold: false, x: 58, y: 46},
    {code: 'DF01', name: 'C&F – Delhi NCR', type: 'C&F Warehouse', stock: 'Partial stock', distanceKm: 118, eta: 'Next day', etaHint: '(12–18 hrs)', sameDay: false, area: 'Meerut, Hapur, Ghaziabad', cold: true, x: 50, y: 18},
    {code: 'CW01', name: 'Central Warehouse', type: 'Central Warehouse', stock: 'All items available', distanceKm: 210, eta: 'Next day', etaHint: '(18–24 hrs)', sameDay: false, area: 'UP (All Districts)', cold: true, x: 82, y: 70},
  ],
};
export const MOCK_FALLBACK_POLICY = [
  'Auto-check next nearest warehouse with active stock.',
  'Allow partial allocation across multiple regional nodes.',
  'Create instant backorder if inventory is unavailable globally.',
];
export const MOCK_ALLOCATION_RULES = [
  {title: 'Match PIN', body: 'Find warehouses serving the delivery PIN', icon: 'target'},
  {title: 'Check Stock', body: 'Ensure full or partial availability', icon: 'clipboard'},
  {title: 'Distance & Time', body: 'Pick nearest with fastest dispatch', icon: 'truck'},
  {title: 'Cold Storage', body: 'Match product ambient & chill rules', icon: 'snow'},
  {title: 'Recommend', body: 'Prompt best option & one-click assign', icon: 'badge'},
];

// ── Fulfilment task (FEFO pick list) ────────────────────────────────────────
export const MOCK_OPERATORS = ['Rahul Kumar (Picker)', 'Sunita Devi (Picker)', 'Imran Khan (Packer)', 'Vikas Yadav (Supervisor)'];
export const MOCK_TASK_CHECKLIST = ['Pick items from assigned bins (as per list)', 'Check batch & expiry (FEFO)', 'Pack items with proper label', 'Mark as Packed in the system', 'Move to Dispatch Area'];
export const MOCK_PICK_BATCHES: Record<string, Omit<PickLine, 'pickQty' | 'name' | 'sku' | 'unit'>> = {
  'CF-050': {batch: 'BCH-7821', expiry: '2026-12-15', bin: 'A-01-03', available: 120, tone: '#16a34a'},
  'CF-051': {batch: 'BCH-7840', expiry: '2027-01-20', bin: 'A-01-05', available: 140, tone: '#0ea5e9'},
  'CF-052': {batch: 'BCH-7852', expiry: '2027-02-02', bin: 'A-02-01', available: 160, tone: '#65a30d'},
  'CS-025': {batch: 'BCH-7861', expiry: '2027-01-08', bin: 'A-03-02', available: 90, tone: '#a855f7'},
  'MM-025': {batch: 'BCH-8860', expiry: '2027-03-12', bin: 'B-01-02', available: 110, tone: '#ca8a04'},
  'MM-005': {batch: 'BCH-8875', expiry: '2027-01-20', bin: 'B-02-01', available: 200, tone: '#2563eb'},
  'CP-001': {batch: 'BCH-9093', expiry: '2027-02-10', bin: 'B-02-04', available: 90, tone: '#64748b'},
};
export const MOCK_ORDER_SLA_HOURS = 6;

// ════════════════════════════════════════════════════════════════════════════
// ORDER FULFILMENT OPERATIONS (W3.x screens) — one object, one key per screen.
// The ops repository loads / saves each key whole (GET / PUT /wms/ops/<key>).
// ════════════════════════════════════════════════════════════════════════════
const opsAt = <T,>(a: readonly T[], i: number): T => a[i % a.length]!;
const opsPad = (n: number, l = 2) => String(n).padStart(l, '0');
const opsClock = (min: number) => {
  const h = Math.floor(min / 60) % 24;
  return `${opsPad(((h + 11) % 12) + 1)}:${opsPad(min % 60)} ${h < 12 ? 'AM' : 'PM'}`;
};
const OPS_FARMS = [
  ['Green Valley Farm', 'Medchal, Hyd'], ['Sunrise Dairy', 'Kompally, Hyd'], ['Sai Poultry Farm', 'Shamirpet'], ['Krishna Feeds', 'Kukatpally'],
  ['Lakshmi Farms', 'Medchal Sector 4'], ['Ranga Poultry', 'Shamirpet Outpost'], ['Shree Dairy', 'Kompally Cold Storage'], ['Anil Feeds', 'Bowenpally Market Yard'],
  ['Venkatesh Dairy', 'Gajwel Agricultural Cluster'], ['Ramesh Dairy', 'Zaheerabad Express Lane'], ['Patel Agro Supplies', 'Nizamabad Hub'], ['Raju Poultry Farms', 'Siddipet'],
] as const;
// ── W3.08 FEFO stock allocation ─────────────────────────────────────────────
const fefoBatch = (batch: string, expiry: string, bin: string, available: number, reserve: number) => ({batch, expiry, bin, available, reserve});
const fefoItems = [
  {sku: 'CF-20KG', name: 'Cattle Feed 20 Kg', ordered: 200, tone: '#16a34a', batches: [fefoBatch('CF240901', '2025-03-15', 'A-01-02', 120, 120), fefoBatch('CF240902', '2025-03-25', 'A-01-03', 100, 80), fefoBatch('CF240903', '2025-04-10', 'A-01-04', 300, 0)]},
  {sku: 'MM-5KG', name: 'Mineral Mixture 5 Kg', ordered: 100, tone: '#ca8a04', batches: [fefoBatch('MM240811', '2025-02-28', 'B-02-01', 60, 60), fefoBatch('MM240812', '2025-03-30', 'B-02-02', 80, 40), fefoBatch('MM240901', '2025-05-12', 'B-02-05', 150, 0)]},
  {sku: 'CT-1L', name: 'Cattle Tonic 1 L', ordered: 50, tone: '#0ea5e9', batches: [fefoBatch('CT240710', '2025-03-05', 'C-01-01', 70, 50), fefoBatch('CT240802', '2025-04-18', 'C-01-02', 90, 0)]},
];

// ── W3.09 order processing ──────────────────────────────────────────────────
const OPS_OPERATORS: Record<string, [string, string][]> = {
  Picking: [['Ravi K.', 'Zone Lead (North)'], ['Kiran M.', 'Picker · Zone B']],
  Packing: [['Meena S.', 'Station 02 Packer'], ['Farida B.', 'Station 04 Packer']],
  QC: [['Ajay P.', 'Quality Auditor'], ['Neha R.', 'QC Inspector']],
  'Ready to Dispatch': [['Sanjay V.', 'Dock Marshall'], ['Arif S.', 'Dock Lead']],
};
const procRow = (id: string, tag: string, min: number, bay: string, customer: string, place: string, skus: number, stage: string, progress: number, note: string, operator: string, role: string, warehouse: string) => ({id, tag, time: opsClock(min), bay, customer, place, skus, stage, progress, note, operator, role, warehouse, date: 'Today'});
const procNote = (stage: string, skus: number, p: number) => (stage === 'Picking' ? `${Math.round((skus * p) / 100)} of ${skus} picked` : stage === 'Packing' ? (p >= 100 ? 'Box 2/2 sealed' : 'Box 1/2 sealed') : stage === 'QC' ? 'Weight OK, Seal pass' : 'Staged Bay 03');
const buildProcessing = () => {
  const rows = [
    procRow('ORD-25011846', 'Standard', 624, 'A4', 'Green Valley Farm', 'Medchal, Hyd • Tier 1 Hub', 5, 'Picking', 60, '3 of 5 picked', 'Ravi K.', 'Zone Lead (North)', 'CW01 Central'),
    procRow('ORD-25011847', 'Priority', 648, 'B2', 'Sunrise Dairy', 'Kompally, Hyd • Cold Chain', 8, 'Packing', 100, 'Box 2/2 sealed', 'Meena S.', 'Station 02 Packer', 'CW01 Central'),
    procRow('ORD-25011848', 'Batch', 675, 'C1', 'Sai Poultry Farm', 'Shamirpet • Feed Bulk', 4, 'QC', 75, 'Weight OK, Seal pass', 'Ajay P.', 'Quality Auditor', 'CW01 Central'),
    procRow('ORD-25011849', 'Standard', 700, 'A1', 'Krishna Feeds', 'Kukatpally • Retail Wholesaler', 10, 'Ready to Dispatch', 100, 'Staged Bay 03', 'Sanjay V.', 'Dock Marshall', 'CW01 Central'),
  ];
  const plan: [string, number][] = [['Picking', 25], ['Packing', 17], ['QC', 11], ['Ready to Dispatch', 11]];
  let n = 0;
  for (const [stage, count] of plan)
    for (let i = 0; i < count; i++, n++) {
      const [customer, place] = opsAt(OPS_FARMS, n + 4);
      const skus = 3 + (n % 9);
      const p = stage === 'Picking' ? 20 + ((n * 13) % 70) : stage === 'QC' ? 25 + ((n * 17) % 70) : stage === 'Packing' ? (n % 2 ? 50 : 100) : 100;
      const [op, role] = opsAt(OPS_OPERATORS[stage]!, n);
      rows.push(procRow(`ORD-${25011850 + n}`, opsAt(['Standard', 'Priority', 'Batch', 'Standard'], n), 710 + n * 7, `${opsAt(['A', 'B', 'C'], n)}${1 + (n % 6)}`, customer, `${place} • ${opsAt(['Feed Bulk', 'Cold Chain', 'Retail', 'Tier 1 Hub'], n)}`, skus, stage, p, procNote(stage, skus, p), op, role, n % 3 === 2 ? 'WH02 Medchal' : 'CW01 Central'));
    }
  return rows;
};

// ── W3.11 delivered orders ──────────────────────────────────────────────────
const delRow = (id: string, route: string, customer: string, place: string, qty: number, otp: string, date: string, time: string, onTime: boolean, warehouse: string) => ({id, route, customer, place, delivered: qty, ordered: qty, otp, date, time, onTime, status: 'Delivered', warehouse, receiver: `${customer.split(' ')[0]} (Farm Manager)`, weightKg: qty * 50});
const buildDelivered = () => {
  const rows = [
    delRow('ORD-25011841', 'Route #HYD-MED-04', 'Lakshmi Farms', 'Medchal Sector 4, Hyderabad', 5, '4821', '2025-01-16', '04:30 PM', true, 'Central Warehouse'),
    delRow('ORD-25011842', 'Route #HYD-SHP-01', 'Ranga Poultry', 'Shamirpet Outpost, Rangareddy', 8, '7705', '2025-01-16', '03:45 PM', true, 'Central Warehouse'),
    delRow('ORD-25011843', 'Route #HYD-KMP-02', 'Shree Dairy', 'Kompally Cold Storage Unit 3', 10, '6628', '2025-01-16', '02:15 PM', true, 'Central Warehouse'),
    delRow('ORD-25011844', 'Route #HYD-BPT-06', 'Anil Feeds', 'Bowenpally Market Yard Gate 2', 6, '9153', '2025-01-16', '01:10 PM', true, 'Central Warehouse'),
    delRow('ORD-25011845', 'Route #HYD-GJW-05', 'Venkatesh Dairy', 'Gajwel Agricultural Cluster', 12, '5291', '2025-01-16', '11:40 AM', true, 'Central Warehouse'),
  ];
  for (let n = 0; n < 79; n++) {
    const [customer, place] = opsAt(OPS_FARMS, n);
    rows.push(delRow(`ORD-${25011840 - n}`, `Route #HYD-${opsAt(['MED', 'SHP', 'KMP', 'BPT', 'GJW'], n)}-${opsPad(1 + (n % 9))}`, customer, `${place}, Hyderabad`, 4 + (n % 10), String(1000 + ((n * 7919) % 9000)), `2025-01-${opsPad(16 + Math.floor(n / 10))}`, opsClock(540 + ((n * 37) % 540)), n % 23 !== 5, n % 4 === 3 ? 'Medchal Hub' : 'Central Warehouse'));
  }
  return rows;
};

// ── W3.12 fulfilled orders (settlement) ─────────────────────────────────────
const fulRow = (id: string, ref: string, customer: string, place: string, tons: number, value: number, method: string, status: string, date: string, time: string, overdue: boolean, type: string) => ({id, ref, customer, place, tons, value, method, status, date, time, overdue, type});
const buildFulfilled = () => {
  const rows = [
    fulRow('ORD-25011790', 'INV-88219 • CW01-D4', 'Green Valley Farm', 'Medchal Cluster #14 • Tier 1', 5, 24000, 'NEFT • Verified', 'Settled', '2025-01-17', '14:22 IST', false, 'Bank transfer'),
    fulRow('ORD-25011791', 'INV-88220 • CW01-D2', 'Sunrise Dairy', 'Gajwel Agro Park • Direct', 8, 39500, 'UPI Auto-Debit', 'Settled', '2025-01-17', '11:05 IST', false, 'UPI'),
    fulRow('ORD-25011792', 'PENDING-DISCREPANCY', 'Sai Poultry Farm', 'Secunderabad Ring • Bay 7', 10, 16800, 'Awaiting Driver Reciept', 'Pending', '2025-01-17', '09:40 IST', true, 'Credit'),
    fulRow('ORD-25011793', 'INV-88212 • CW01-D1', 'Krishna Feeds', 'Shadnagar Industrial Belt', 6, 31200, 'Reconciled • RTGS', 'Settled', '2025-01-16', '18:45 IST', false, 'Bank transfer'),
    fulRow('ORD-25011794', 'INV-88208 • CW01-D6', 'Ramesh Dairy', 'Zaheerabad Express Lane', 15, 48000, 'Paid In Advance', 'Settled', '2025-01-16', '15:10 IST', false, 'Advance'),
  ];
  const methods: [string, string][] = [['NEFT • Verified', 'Bank transfer'], ['UPI Auto-Debit', 'UPI'], ['Reconciled • RTGS', 'Bank transfer'], ['Paid In Advance', 'Advance']];
  for (let n = 0; n < 357; n++) {
    const [customer, place] = opsAt(OPS_FARMS, n + 2);
    const pending = n < 43;
    const [method, type] = pending ? [opsAt(['Awaiting Driver Reciept', 'Credit check', 'OTP lock'], n), 'Credit'] : opsAt(methods, n);
    rows.push(fulRow(`ORD-${25011789 - n}`, pending ? 'PENDING-SETTLEMENT' : `INV-${88200 - n} • CW01-D${1 + (n % 6)}`, customer, place, 2 + (n % 14), 8000 + ((n * 1373) % 52000), method, pending ? 'Pending' : 'Settled', `2025-01-${opsPad(17 - Math.floor(n / 25))}`, `${opsPad(8 + (n % 11))}:${opsPad((n * 7) % 60)} IST`, pending && n < 11, type));
  }
  return rows;
};

// ── W3.10 order exceptions ──────────────────────────────────────────────────
const exRow = (id: string, po: string, units: string, customer: string, place: string, type: string, title: string, detail: string, progress: number, date: string, time: string, status: string, critical: boolean) => ({id, po, units, customer, place, type, title, detail, progress, date, time, status, critical});
const buildExceptions = () => {
  const rows = [
    exRow('ORD-25011832', 'PO-8849201', '8 Pallets', 'Green Valley Farm', 'Rangareddy Dist, TG', 'Shortage', 'SKU: FEED-001 (-2 Qty)', 'Required: 10 Qty • Available: 8 Qty in CW01', 0, '18 Jan 2025', '09:15 AM (Dock 03)', 'Open', true),
    exRow('ORD-25011835', 'PO-8849288', '10 Bags', 'Sunrise Dairy Corp', 'Medchal Node, TG', 'Partial', '6 of 10 fulfilled', 'Balance 4 waiting on batch B-442', 60, '18 Jan 2025', '08:42 AM (Gate 01)', 'In Review', false),
    exRow('ORD-25011836', 'PO-8849102', '2 Drums', 'Raju Poultry Farms', 'Siddipet, TG', 'Cancellation', 'Customer requested cancel', 'Staged at Bay 4. Requires return to bin.', 0, '17 Jan 2025', '05:20 PM', 'Closed', false),
    exRow('ORD-25011837', 'PO-8849411', '15 Casks', 'Shakti Feeds Ltd', 'Hyderabad Outer Ring', 'Allocation Issue', 'Zero stock at assigned WH', 'Propose route transfer: CW01 → WH-02', 0, '17 Jan 2025', '03:10 PM', 'Open', true),
    exRow('ORD-25011838', 'PO-8849774', '400 Ltr', 'Patel Agro Supplies', 'Nizamabad Hub', 'Shortage', 'Cold limit breached (+8.4°C)', 'Lot L-902 quarantined • Need replenishment', 0, '16 Jan 2025', '11:05 AM', 'Open', false),
  ];
  const plan: [string, number][] = [['Shortage', 10], ['Partial', 7], ['Cancellation', 3], ['Allocation Issue', 5]];
  let n = 0;
  for (const [type, count] of plan)
    for (let i = 0; i < count; i++, n++) {
      const [customer, place] = opsAt(OPS_FARMS, n);
      const q = 4 + (n % 9);
      const title = type === 'Shortage' ? `SKU: FEED-00${1 + (n % 5)} (-${1 + (n % 4)} Qty)` : type === 'Partial' ? `${q - 3} of ${q} fulfilled` : type === 'Cancellation' ? 'Customer requested cancel' : 'Zero stock at assigned WH';
      const detail = type === 'Shortage' ? `Required: ${q} Qty • Available: ${q - 1 - (n % 4)} Qty in CW01` : type === 'Partial' ? `Balance 3 waiting on batch B-${440 + n}` : type === 'Cancellation' ? 'Staged at dock. Requires return to bin.' : `Propose route transfer: CW01 → WH-0${2 + (n % 2)}`;
      rows.push(exRow(`ORD-${25011831 - n}`, `PO-88${49000 + n * 17}`, `${q} ${opsAt(['Bags', 'Pallets', 'Drums', 'Cans'], n)}`, customer, `${place}, TG`, type, title, detail, type === 'Partial' ? Math.round(((q - 3) / q) * 100) : 0, `${opsPad(16 - Math.floor(n / 9))} Jan 2025`, opsClock(480 + ((n * 41) % 540)), type === 'Cancellation' ? 'Closed' : n % 5 === 1 ? 'In Review' : 'Open', n % 6 === 0));
    }
  return rows;
};

// ── W3.13 available-to-promise ──────────────────────────────────────────────
const atpRow = (sku: string, name: string, lot: string, icon: string, category: string, hub: string, zone: string, onHand: number, reserved: number, safety: number, pipeline: number, qc: number, sync: string) => ({id: sku, sku, name, lot, icon, category, hub, zone, onHand, reserved, safety, pipeline, qc, sync});
const buildAtp = () => {
  const rows = [
    atpRow('FEED-001', 'Cattle Feed High-Protein (50kg)', 'LOT-CW-8841', 'sack', 'Cattle Feed', 'CW01 - Central', 'Bay 04 • Ambient Palletized', 8000, 1200, 500, 300, 0, 'Live'),
    atpRow('FEED-002', 'Broiler Finisher Feed (25kg)', 'LOT-CW-9012', 'sack', 'Poultry Premix', 'CW01 - Central', 'Bay 02 • Ambient Silo Pack', 6000, 900, 300, 250, 50, 'Live'),
    atpRow('RAW-005', 'Maize Grain Premium Grade 1 (Bulk)', 'LOT-RAW-4410', 'boxes', 'Raw Grains', 'CW01 - Central', 'Silo Tower A • Aerated', 10000, 2000, 400, 500, 130, 'Live'),
    atpRow('MED-012', 'Bovine Immunoglob Booster (1L)', 'LOT-COLD-121', 'flask', 'Cold Vaccines', 'Medchal Hub', 'Cold Room CH-01 (4°C)', 3200, 450, 150, 100, 20, 'Live'),
    atpRow('VACC-004', 'Newcastle Live Vaccine (100ml)', 'EXP: 28-MAR-2025', 'snow', 'Cold Vaccines', 'Medchal Hub', 'Freezer Vault -20°C', 850, 120, 50, 80, 10, 'Throttled'),
  ];
  const names: [string, string, string][] = [['Layer Mash Crumble (50kg)', 'Poultry Premix', 'sack'], ['Silage Bales Grade A', 'Raw Grains', 'boxes'], ['Calcium Liquid Feed (5L)', 'Cattle Feed', 'flask'], ['Mineral Mix Cattle (10kg)', 'Cattle Feed', 'vitamin'], ['IBD Gumboro Vaccine (1000d)', 'Cold Vaccines', 'syringe'], ['Soybean Meal 48% (Bulk)', 'Raw Grains', 'boxes']];
  for (let n = 0; n < 137; n++) {
    const [name, category, icon] = opsAt(names, n);
    const onHand = 400 + ((n * 211) % 3600);
    const hub = n % 3 === 2 ? 'Vijayawada Depot' : n % 3 === 1 ? 'Medchal Hub' : 'CW01 - Central';
    rows.push(atpRow(`SKU-${opsPad(100 + n, 3)}`, name, `LOT-${opsAt(['CW', 'MH', 'VJ'], n)}-${5000 + n * 13}`, icon, category, hub, `Bay ${opsPad(1 + (n % 8))}`, onHand, Math.round(onHand * (0.08 + (n % 7) * 0.03)), 40 + (n % 6) * 25, (n % 4) * 60, (n % 9) * 6, n % 11 === 3 ? 'Throttled' : 'Live'));
  }
  return rows;
};

// ── W3.18 payment & credit ──────────────────────────────────────────────────
const payRow = (id: string, inv: string, at: string, customer: string, custId: string, tier: string, amount: number, advance: number, kind: string, terms: string, termNote: string, util: number, limit: number, status: string, refund: boolean) => ({id, inv, at, customer, custId, tier, amount, advance, kind, terms, termNote, util, limit, status, refund});
const buildPayments = () => {
  const rows = [
    payRow('ORD-25011846', 'INV-9912', '18 Jan, 10:45 AM', 'Hyderabad Rural Agri Co-op', 'FARMX-CUST-8021', 'Tier 2', 12400, 12400, 'Prepaid', 'Prepaid (Razorpay/UPI)', '', 0, 0, 'Cleared', false),
    payRow('ORD-25011847', 'INV-9913', '18 Jan, 11:15 AM', 'Krishna Feeds Wholesaler', 'FARMX-CUST-3104', 'Tier 1 Dealer', 85000, 0, 'Locked', 'Credit 30-Day', 'Exceeds limit by ₹15,000', 107.5, 200000, 'Hold', false),
    payRow('ORD-25011848', 'INV-9914', '18 Jan, 11:40 AM', 'Ranga Dairy Network', 'FARMX-CUST-4918', 'Tier 2', 36500, 0, 'Credit', 'Credit 15-Day', 'Due: 02 Feb 2025', 62, 100000, 'Approved', false),
    payRow('ORD-25011849', 'INV-9915', '18 Jan, 12:05 PM', 'Lakshmi Poultry Farms', 'FARMX-CUST-9122', 'Tier 2', 120000, 60000, 'Split', 'Split (50% Adv + COD)', 'Pending Delivery OTP', 40, 150000, 'Partial', false),
    payRow('ORD-25011850', 'INV-9916', '18 Jan, 12:40 PM', 'Venkatesh Dairy Producers', 'FARMX-CUST-7741', 'Tier 1', 48000, 0, 'Credit', 'Credit 30-Day', 'Due: 17 Feb 2025', 85, 300000, 'Approved', false),
  ];
  const plan: [string, number][] = [['Prepaid', 55], ['Credit', 26], ['Split', 11], ['Locked', 7]];
  let n = 0;
  for (const [kind, count] of plan)
    for (let i = 0; i < count; i++, n++) {
      const [customer] = opsAt(OPS_FARMS, n);
      const limit = opsAt([100000, 150000, 200000, 300000], n);
      const amount = 6000 + ((n * 2311) % 90000);
      const util = kind === 'Prepaid' ? 0 : kind === 'Locked' ? 101 + (n % 12) : 20 + ((n * 7) % 70);
      rows.push(payRow(`ORD-${25011851 + n}`, `INV-${9917 + n}`, `${opsPad(18 - Math.floor(n / 20))} Jan, ${opsClock(540 + ((n * 23) % 480))}`, customer, `FARMX-CUST-${1000 + ((n * 97) % 9000)}`, opsAt(['Tier 1', 'Tier 2', 'Tier 1 Dealer'], n), amount, kind === 'Prepaid' ? amount : kind === 'Split' ? Math.round(amount / 2) : 0, kind, kind === 'Prepaid' ? 'Prepaid (Razorpay/UPI)' : kind === 'Split' ? 'Split (50% Adv + COD)' : `Credit ${opsAt(['15', '30'], n)}-Day`, kind === 'Locked' ? 'Exceeds limit' : kind === 'Split' ? 'Pending Delivery OTP' : kind === 'Credit' ? `Due: ${opsPad(1 + (n % 27))} Feb 2025` : '', util, kind === 'Prepaid' ? 0 : limit, kind === 'Prepaid' ? 'Cleared' : kind === 'Locked' ? 'Hold' : kind === 'Split' ? 'Partial' : 'Approved', kind === 'Prepaid' && n < 2));
    }
  return rows;
};

// ── W3.17 scheduled & repeat orders ─────────────────────────────────────────
const schRow = (id: string, customer: string, sub: string, node: string, product: string, qty: string, tons: number, recurrence: string, recurNote: string, next: string, nextNote: string, soon: boolean, payment: string, state: string, kind: string) => ({id, customer, sub, node, product, qty, tons, recurrence, recurNote, next, nextNote, soon, payment, state, kind});
const buildScheduled = () => {
  const rows = [
    schRow('SCH-00123', 'Green Valley Farm', 'Zone 4 • Dairy Milk Run #12', 'Central WH CW01', 'Cattle Feed High Protein', '100 Bags', 5, 'Monthly', '(Every 1st)', '01 Feb 2025', 'T-5 Days', false, 'Auto-Debit NACH', 'Active', 'scheduled'),
    schRow('SCH-00124', 'Lakshmi Dairy Cluster #14', 'Direct Bulk Tanker Line', 'Medchal Hub WH02', 'Silage Bales & Hay', '50 Bales', 3.2, 'Weekly', '(Mon)', '25 Jan 2025', 'Upcoming (24h)', true, 'Pre-approved Credit', 'Active', 'scheduled'),
    schRow('SCH-00125', 'Krishna Feeds Co-op', 'North Corridor Hub #09', 'Central WH CW01', 'Mineral Booster Premix', '20 Bags', 1, 'Fortnightly', '(1st & 15th)', '01 Feb 2025', 'Scheduled', false, 'Auto-Debit NACH', 'Paused', 'scheduled'),
    schRow('SCH-00126', 'Ranga Poultry Mega-Farm', 'Medak Broiler Complex', 'Shamshabad Depot', 'Broiler Starter Mash #01', '200 Bags', 10, '10-Day Cycle', '(Buffer Replenish)', '28 Jan 2025', 'T-3 Days', false, 'Pre-approved Credit', 'Active', 'scheduled'),
    schRow('SCH-00127', 'Godavari Cattle Herd Co.', 'East Delta Section B', 'Central WH CW01', 'Lactation Pellet Blend', '80 Bags', 4, 'Weekly', '(Wed)', '29 Jan 2025', 'T-4 Days', false, 'Wallet Pre-funded', 'Active', 'scheduled'),
  ];
  const plan: [string, number][] = [['scheduled', 19], ['subscription', 18], ['history', 6]];
  let n = 0;
  for (const [kind, count] of plan)
    for (let i = 0; i < count; i++, n++) {
      const [customer, place] = opsAt(OPS_FARMS, n);
      const bags = 20 + ((n * 15) % 180);
      rows.push(schRow(`SCH-${opsPad(128 + n, 5)}`, customer, place, opsAt(['Central WH CW01', 'Medchal Hub WH02', 'Shamshabad Depot'], n), opsAt(['Cattle Feed High Protein', 'Layer Mash Crumble', 'Mineral Booster Premix', 'Broiler Starter Mash'], n), `${bags} Bags`, Math.round(bags * 0.05 * 10) / 10, opsAt(['Weekly', 'Monthly', 'Fortnightly', '10-Day Cycle'], n), opsAt(['(Mon)', '(Every 1st)', '(1st & 15th)', '(Buffer Replenish)'], n), `${opsPad(26 + (n % 6))} Jan 2025`, `T-${1 + (n % 6)} Days`, n % 7 === 0, opsAt(['Auto-Debit NACH', 'Pre-approved Credit', 'Wallet Pre-funded'], n), kind === 'history' ? opsAt(['Paused', 'Completed'], n) : 'Active', kind));
    }
  return rows;
};

// ── W3.19 bulk & direct-to-farm ─────────────────────────────────────────────
const bulkRow = (id: string, slot: string, gate: string, farm: string, place: string, product: string, grade: string, tons: number, trucks: string, vehicle: string, carrier: string, loading: string, loadingNote: string, status: string, kind: string) => ({id, slot, gate, farm, place, product, grade, tons, trucks, vehicle, carrier, loading, loadingNote, status, kind});
const buildBulk = () => {
  const rows = [
    bulkRow('BLK-2501007', '08:30', 'Gate 03', 'Sri Reddy Cattle Mega-Farms', 'Medchal Sector 4, TG', 'Maize Grain', 'Grade A Raw Bulk (Silage)', 30, '1 Multi-axle (30T)', 'AP 16 TX 8841', 'Balaji Heavy Haulers', 'Bay 04 Scale', 'Net: 30.12 T Verified', 'Dispatched', 'bulk'),
    bulkRow('BLK-2501008', '09:15', 'Gate 01', 'Venkatesh Feeds Cooperative', 'Suryapet Direct Hub', 'Cattle Feed Mash', 'High Protein 24% (Pelletized)', 25, '1 Tipper (25T)', 'TS 08 UB 9920', 'Dedicated FarmX Fleet', 'Bay 01 Hopper', 'Telemetry Active (64 km/h)', 'In Transit', 'bulk'),
    bulkRow('BLK-2501009', '11:00', 'Heavy Bay 02', 'Omega Dairy Agro-Complex', 'Nizamabad Dairy Corridor', 'Poultry Mash Pellets', 'Bulk Breeder Diet (Grade B)', 40, '2 Trucks (20T + 20T)', 'TS 07 UA 4410', 'Truck 2: Awaiting Driver', 'Bay 02 Conveyor', 'Tare: 14.20 T • Loading 60%', 'Pending Loading', 'bulk'),
    bulkRow('BLK-2501010', '13:30', 'Unscheduled', 'Godavari Silo Facility', 'Rajahmundry East Hub', 'Soy Meal Extraction', 'Bulk De-oiled Cake 48%', 50, '2 Large Rakes (25T)', '', '', 'Awaiting Vehicle Entry', 'Tare unrecorded', 'Allocating Vehicle', 'bulk'),
    bulkRow('BLK-2501011', '14:00', 'Weighbridge 01', 'Coastal Aqua Feeds Unit', 'Bhimavaram Coastal Line', 'Fish Meal Powder', 'Special Bulk Marine Mix', 20, '1 Multi-axle (20T)', 'AP 39 V 1109', 'Delta Express Fleet', 'Bay 03 Active Scale', 'Gross: 34.40 T Finalizing', 'Dispatched', 'bulk'),
  ];
  const plan: [string, number][] = [['bulk', 31], ['direct', 12], ['plan', 8]];
  let n = 0;
  for (const [kind, count] of plan)
    for (let i = 0; i < count; i++, n++) {
      const [farm, place] = opsAt(OPS_FARMS, n);
      const tons = opsAt([20, 25, 30, 40, 15], n);
      const status = opsAt(['Dispatched', 'In Transit', 'Pending Loading', 'Allocating Vehicle', 'Dispatched'], n);
      const assigned = status !== 'Allocating Vehicle';
      rows.push(bulkRow(`BLK-${2501012 + n}`, `${opsPad(8 + (n % 9))}:${opsAt(['00', '15', '30', '45'], n)}`, opsAt(['Gate 01', 'Gate 03', 'Heavy Bay 02', 'Weighbridge 01'], n), farm, `${place}, TG`, opsAt(['Maize Grain', 'Cattle Feed Mash', 'Soy Meal Extraction', 'Rice Bran'], n), opsAt(['Grade A Raw Bulk', 'High Protein 24%', 'Bulk De-oiled Cake 48%', 'Grade B'], n), tons, `1 ${opsAt(['Multi-axle', 'Tipper'], n)} (${tons}T)`, assigned ? `TS ${opsPad(5 + (n % 9))} UB ${4000 + n * 37}` : '', assigned ? opsAt(['Balaji Heavy Haulers', 'Dedicated FarmX Fleet', 'Delta Express Fleet'], n) : '', assigned ? `Bay 0${1 + (n % 4)} Scale` : 'Awaiting Vehicle Entry', assigned ? `Net: ${tons}.0${n % 9} T` : 'Tare unrecorded', status, kind));
    }
  return rows;
};

// ── W3.16 compliance ────────────────────────────────────────────────────────
const compCheck = (type: string, law: string, rule: string, detail: string, status: string, doc: string) => ({type, law, rule, detail, status, doc});
const compOrder = (id: string, client: string, place: string, account: string, skus: number, units: number, restricted: number, value: number, tag: string, status: string, cutoff: string, checks: ReturnType<typeof compCheck>[]) => ({id, client, place, account, skus, units, restricted, value, tag, status, cutoff, checks, note: ''});
const COMP_TEMPLATE = [
  compCheck('Veterinary Prescription', 'Drugs & Cosmetics Act (Sch. H1)', 'Antibiotic & Hormone Injections', 'Rx: R-VET-889104 by Dr. K. Rao • State Reg #TS-VET-2018 • Valid till 25 Feb 2025', 'Verified', 'Rx PDF'),
  compCheck('Retailer Drug Licence', 'Form 20B / Form 21B Wholesale', 'Wholesale Drug Distribution Permit', 'Licence: DL-HYD-2022-9912 • Verified on State Drugs Portal • Valid: Dec 2027', 'Verified Auto', 'License'),
  compCheck('Restricted Agrochemical Permit', 'Insecticide Act • Schedule 1 Compound', 'Organophosphate Sheep Dip (Diazinon 20%)', 'Quantity: 5 Litres (High Toxicity) • Mandatory Farmer End-User Declaration Missing', 'Pending Upload', 'Declaration'),
  compCheck('Certificate of Analysis (COA)', 'Quality Assurance Lab Batch Clearance', 'Batch B24001 Potency & Heavy Metals', 'Report #QA-88201 • Clearance: 99.4% Purity • Tested by FarmX Central QC Labs • Passed', 'Cleared', 'COA'),
];

export const MOCK_OPS = {
  fefo: {order: {id: 'FX-ORD-10456', status: 'New', customer: 'Ramesh Dairy Farm', pin: '411057', date: '26 Jan 2025', from: 'Central Warehouse (CW01)'}, reserved: false, items: fefoItems},
  processing: {batch: 'Batch #B-9024 Live', rows: buildProcessing(), kpis: {velocity: '14.2 min', velocityDelta: '18% vs target', bayLoad: '82%', bayNote: 'Bays 01-04 active', pallets: '12 pallets awaiting morning fleet', qc: '99.4%', qcHold: 0}},
  dispatch: {
    id: 'ORD-25011847', status: 'Dispatched', picked: 'CW01 - Bay 4', gross: '12,480 kg', destination: 'Medchal Hub Node', partner: 'FarmX Logistics', driver: 'Ramesh Kumar', kyc: 'KYC PASS', phone: '+91 98765 43210', vehicle: 'TS 09 AB 4587',
    config: '5 Ton Closed Container (Refrigerated)', assigned: '02:15 PM', assignedDate: '18 Jan 2025', gateOut: '02:35 PM', eta: '18 Jan 2025, 06:00 PM', speed: 42, remainingKm: 18, totalKm: 32, etaMins: 45,
    corridor: 'NH-44 Express Corridor', route: ['HYD Central', 'Medchal Bypass', 'Gajwel Receiving Node'], routeIndex: 1, milestones: ['Medchal Toll Plaza', 'Medchal Node', 'Gajwel Receiving Node'], milestoneIndex: 0, milestoneMins: 12,
    drivers: [['Ramesh Kumar', '+91 98765 43210', 'TS 09 AB 4587'], ['Suresh Yadav', '+91 99490 22118', 'TS 08 UB 9920'], ['Imran Pasha', '+91 90003 55721', 'AP 16 TX 8841']], log: [] as string[],
  },
  delivered: {rows: buildDelivered(), kpis: {today: 18, todayDelta: '+12% vs y’day', sla: '98.4%', slaTarget: 'Target: 95%', slaNote: '17/18 On- Schedule', pod: '100%', podNote: '18/18 Complete', otp: '100%', otpNote: 'Secure Handover'}},
  fulfilled: {rows: buildFulfilled(), kpis: {processed: 362, processedToday: '+14 today', valuation: 8450000, pending: 924500}},
  exceptions: {rows: buildExceptions(), sop: {title: 'Shortage Protocol FEFO-2025', body: 'Items reporting inventory deficits exceeding 15% must automatically trigger stock reallocation from North Satellite Node (WH-02) within a 45-minute dispatch SLA.', version: 'Protocol v3.4 Active'}, kpis: {shortageQty: '1,420 kg', shortageNew: '+3 since 08:00', partialAvg: '68% Avg', partialReady: '6 Ready to split', cancelRestock: '4 Orders', reroutes: 'WH-02 / WH-03'}},
  routing: {
    routed: '99.84%',
    rules: [
      {id: 'r1', name: 'PIN Based Allocation 1', tag: 'GEO-CORE', desc: 'Urban Hyderabad metro radial clusters', icon: 'target', conditions: ['PIN: 500001 – 500099', 'Radius ≤ 25 km'], primary: 'HYD-Central (CW01)', fallback: 'Next Nearest Node (WH-02)', enabled: true, pin: [500001, 500099], cold: false, minTons: 0},
      {id: 'r2', name: 'Stock & SLA Rule', tag: 'TIME-CRITICAL', desc: 'Guaranteed same-day poultry & live animal feeds', icon: 'timer', conditions: ['Stock ≥ Order Qty', 'SLA ≤ 24h'], primary: 'Medchal Hub (WH-02)', fallback: 'Alternate Regional Hub', enabled: true, pin: [0, 0], cold: false, minTons: 0},
      {id: 'r3', name: 'Cost Optimized Multi-Drop', tag: 'EXPENSE-CAP', desc: 'Automated freight cost bracket optimization', icon: 'receipt', conditions: ['Min Logistics Cost Target', 'Order Value < ₹50,000'], primary: 'Shamshabad Depot (WH-03)', fallback: 'Backup Node (WH-04)', enabled: true, pin: [0, 0], cold: false, minTons: 0},
      {id: 'r4', name: 'Cold Chain Rule', tag: 'TEMP-CONTROL', desc: 'Vaccines, biological inoculants & frozen bovine semen', icon: 'snow', conditions: ['Cold Required = Yes', 'Temp Spec: 2°C – 8°C'], primary: 'Cold Hub Patancheru (CH-01)', fallback: 'Medchal Bio-Vault (BV-02)', enabled: true, pin: [0, 0], cold: true, minTons: 0},
      {id: 'r5', name: 'Bulk-Feeds Direct Dispatch', tag: 'HEAVY-FREIGHT', desc: 'Concentrated cattle mash and maize silage bulk consignments', icon: 'truck', conditions: ['Consignment Load ≥ 1.0 Ton', 'Dock Type = Heavy Weighbridge'], primary: 'Central WH (Heavy Bay B)', fallback: 'Direct Mill Dispatch (FM-01)', enabled: true, pin: [0, 0], cold: false, minTons: 1},
      {id: 'r6', name: 'Medchal-Agri Belt', tag: 'CLUSTER', desc: 'Specialized agrochemical & fertilizer retail shops', icon: 'grid', conditions: ['PIN: 501401 – 501450', 'Category: AgroChem'], primary: 'Medchal Agri-Hub (WH-02)', fallback: 'Central WH (CW01)', enabled: true, pin: [501401, 501450], cold: false, minTons: 0},
      {id: 'r7', name: 'South Coastal Secondary Link', tag: 'DRAFT', desc: 'Vijayawada backup corridor test pilot', icon: 'swap', conditions: ['PIN: 520001 – 520015'], primary: 'Coastal WH-06', fallback: 'None (Quarantine Order)', enabled: false, pin: [520001, 520015], cold: false, minTons: 0},
      {id: 'r8', name: 'Festival Surge Overflow', tag: 'DRAFT', desc: 'Sankranti peak overflow to satellite node', icon: 'chart', conditions: ['Daily Orders > 1,500'], primary: 'Shamshabad Depot (WH-03)', fallback: 'Central WH (CW01)', enabled: false, pin: [0, 0], cold: false, minTons: 0},
    ],
    nodes: [
      {name: 'CW01 – Hyderabad Central', pct: 78, note: '1,240 pkts', tone: 'orange'},
      {name: 'WH02 – Medchal Agri-Hub', pct: 54, note: '820 pkts', tone: 'blue'},
      {name: 'WH03 – Shamshabad South', pct: 32, note: '410 pkts', tone: 'blue'},
      {name: 'CH01 – Patancheru Cold Vault', pct: 89, note: 'Cold Saturated', tone: 'red'},
    ],
    steps: [
      {n: '01', title: 'PIN Code Filter', body: 'Validates destination radial delivery zone', foot: 'STEP 1 PASSES', icon: 'target'},
      {n: '02', title: 'Stock Check', body: 'On-hand ATP ≥ ordered item units', foot: 'STOCK ALLOCATED', icon: 'archive'},
      {n: '03', title: 'SLA & Transit', body: 'Cut-off windows & vehicle turnaround', foot: 'TIME MATCH', icon: 'clock'},
      {n: '04', title: 'Cold / Hazmat', body: 'Reefer truck availability & dock cold seal', foot: 'CAPABILITY VERIFIED', icon: 'snow'},
      {n: '05', title: 'Optimal WH Node', body: 'Generates automated Pick-List manifest', foot: 'PICK RELEASED', icon: 'check'},
    ],
    fallback: [
      {when: 'Primary node stock < order qty', then: 'Route to next nearest node with full ATP', node: 'WH-02 Medchal'},
      {when: 'Cold node saturated (> 85%)', then: 'Divert to bio-vault with reefer pickup', node: 'BV-02 Medchal'},
      {when: 'No rule matches the PIN', then: 'Zero-failure default node', node: 'CW01 Central'},
      {when: 'All nodes short', then: 'Create backorder & notify customer', node: 'Backorder queue'},
    ],
    history: [
      {at: '18 Jan 2025, 09:12', by: 'FM FarmX Admin', change: 'Cold Chain Rule fallback set to Medchal Bio-Vault (BV-02)'},
      {at: '16 Jan 2025, 17:40', by: 'Ops Supervisor', change: 'South Coastal Secondary Link disabled (pilot paused)'},
      {at: '12 Jan 2025, 11:05', by: 'FM FarmX Admin', change: 'Bulk-Feeds Direct Dispatch threshold lowered to 1.0 Ton'},
    ],
  },
  split: {
    order: {id: 'ORD-25011848', po: 'PO-8849201', customer: 'Kiran Poultry Farm', place: 'Shamirpet Hub, Rangared', sku: 'Cattle Feed 50kg', skuCode: 'FEED-001 • Grade A Pelletized', qty: 100, sla: '20-21 Jan 2025'},
    strategy: 'Least Cost Multi-Hub', executed: false,
    nodes: [
      {code: 'CW01', name: 'CW01 – Central Warehouse (Main)', onHand: 60, distance: 'Origin', km: 0},
      {code: 'WH02', name: 'WH-02 – Medchal Agri-Hub', onHand: 75, distance: '18 km from destination', km: 18},
      {code: 'WH03', name: 'WH-03 – Shamshabad Depot', onHand: 120, distance: '46 km from destination', km: 46},
    ],
    legs: [
      {id: 'L1', node: 'CW01', qty: 60, window: 'Immediate Same-Day', dispatch: '20 Jan 2025 • 02:00 PM Slot', slotNote: 'Slot Confirmed', fleet: 'FarmX Fleet (Truck TS 09 AB 4587)', dock: 'Dock Bay 04 • Driver: Ramesh K.', state: 'Ready to Pick', locked: false},
      {id: 'L2', node: 'WH02', qty: 40, window: 'Next-Day Scheduled', dispatch: '21 Jan 2025 • 10:00 AM Slot', slotNote: 'ETA +18h', fleet: 'Regional Logistics Partner (3PL)', dock: 'Vehicle auto-dispatch on confirmation', state: 'Route Proposed', locked: false},
    ],
    checklist: [
      {label: 'Min consignment threshold (≥ 1.0 MT) met', done: true},
      {label: 'Farmer tele-consent logged for split drop', done: true},
      {label: 'Batch FEFO integrity preserved across hubs', done: true},
    ],
    partial: Array.from({length: 8}, (_, i) => ({id: `ORD-${25011860 + i}`, customer: opsAt(OPS_FARMS, i)[0], shipped: 4 + i, ordered: 10 + i, status: i % 3 ? 'Awaiting balance' : 'Ready to split'})),
    backorder: Array.from({length: 14}, (_, i) => ({id: `ORD-${25011880 + i}`, customer: opsAt(OPS_FARMS, i + 3)[0], sku: opsAt(['FEED-001', 'FEED-002', 'MIN-010', 'VACC-004'], i), qty: 10 + ((i * 7) % 40), eta: `${opsPad(21 + (i % 6))} Jan 2025`})),
  },
  atp: {rows: buildAtp(), synced: '2 mins ago', cartLeaseMins: 15, floorPct: 5, nodes: [{name: 'Central Warehouse (CW01)', sub: 'Primary Mother Hub', units: 15240, tone: '#c2410c'}, {name: 'Medchal Cold Hub (WH02)', sub: 'Specialized Pharma & Biotech', units: 6145, tone: '#2563eb'}, {name: 'Vijayawada Depo (WH03)', sub: 'Delta Coastal Feeder', units: 3195, tone: '#f59e0b'}]},
  compliance: {
    approvedArchive: 260, auditSla: '14m avg', portal: 'Live (TS-VET-REG)', active: 'ORD-25011846',
    inspector: {name: 'Dr. Aisha Sheikh', title: 'Chief Regulatory Pharmacist', reg: 'Govt Reg: VET-HYD-0418', notes: 'Prescription verified with state veterinary registry (Dr. K. Rao confirmed validity). Organophosphate Schedule 1 declaration still awaited from the farm.'},
    ledger: [{name: 'Ivermectin 10mg / ml Inj (50ml)', qty: '12 Vials', lot: 'Lot: B24001 • Exp: Nov 2026', state: 'Rx Cleared'}, {name: 'Diazinon 20% EC Dip Concentrated', qty: '6 Cans (5L)', lot: 'Lot: DZ-902 • Exp: Aug 2025', state: 'Permit Req'}],
    queue: [
      compOrder('ORD-25011846', 'Sri Sai Veterinary Care & Dairy Farm', 'Medchal Rural Hub', 'CL-7729', 4, 18, 2, 48200, 'ACTIVE CHECK', 'Pending', '18:30 Today', COMP_TEMPLATE),
      compOrder('ORD-25011848', 'Godavari Agro Clinic', 'Rajahmundry', 'CL-5521', 6, 24, 1, 112500, 'RX VERIFIED', 'Pending', '19:00 Today', COMP_TEMPLATE.map((c, i) => ({...c, status: i === 2 ? 'Pending Upload' : c.status}))),
      compOrder('ORD-25011851', 'Nagarjuna Animal Feed Hub', 'Guntur', 'CL-6610', 3, 9, 1, 32450, 'PERMIT EXPIRED', 'Pending', '20:00 Today', COMP_TEMPLATE.map((c, i) => ({...c, status: i === 1 ? 'Rejected' : i === 2 ? 'Pending Upload' : c.status, detail: i === 1 ? 'Licence DL-GNT-2019-1102 expired on 30 Dec 2024' : c.detail}))),
      compOrder('ORD-25011853', 'Kavitha Dairy Co-op', 'Siddipet', 'CL-8803', 8, 30, 2, 64300, 'ACTIVE CHECK', 'Pending', '21:00 Today', COMP_TEMPLATE),
      ...Array.from({length: 10}, (_, i) => compOrder(`ORD-${25011860 + i}`, opsAt(OPS_FARMS, i)[0], opsAt(OPS_FARMS, i)[1], `CL-${7000 + i * 31}`, 2 + (i % 5), 6 + i, i % 3 ? 1 : 0, 15000 + i * 4300, i % 3 ? 'ACTIVE CHECK' : 'RX VERIFIED', 'Pending', 'Tomorrow 10:00', COMP_TEMPLATE)),
      ...Array.from({length: 6}, (_, i) => compOrder(`ORD-${25011800 + i}`, opsAt(OPS_FARMS, i + 4)[0], opsAt(OPS_FARMS, i + 4)[1], `CL-${6000 + i * 17}`, 3, 10, 1, 20000 + i * 2500, 'APPROVED', 'Approved', 'Released', COMP_TEMPLATE.map(c => ({...c, status: 'Verified'})))),
      ...Array.from({length: 6}, (_, i) => compOrder(`ORD-${25011780 + i}`, opsAt(OPS_FARMS, i + 1)[0], opsAt(OPS_FARMS, i + 1)[1], `CL-${5000 + i * 23}`, 2, 6, 1, 9000 + i * 1800, 'FLAGGED', 'Rejected', 'Quarantined', COMP_TEMPLATE.map((c, j) => ({...c, status: j === 2 ? 'Rejected' : c.status})))),
    ],
  },
  hold: {
    id: 'ORD-25011852', po: 'PO-9912048', status: 'On Hold', reason: 'Customer Request', placed: '19 Jan 2025, 10:14 AM', hub: 'Central Warehouse (CW01)', client: 'Ranga Poultry Farms, Shamirpet', pickState: 'Locked',
    customer: 'Ranga Poultry Farms', phone: '+91 98765 43210', address: 'Sy No. 124, Shamirpet Outpost, Rangareddy Dist, Telangana - 500078', landmark: 'Gate #2, Near Bio-Security Tank', postal: '500078', reschedule: '2025-01-22',
    items: [
      {sku: 'LF-050', name: 'Layer Feed 50kg', hsn: '230990', price: 1250, qty: 20, atp: 140},
      {sku: 'MM-010', name: 'Mineral Mix Cattle 10kg', hsn: '230910', price: 650, qty: 10, atp: 85},
      {sku: 'CL-005', name: 'Calcium Liquid Feed 5L', hsn: '300420', price: 850, qty: 5, atp: 32},
    ],
    catalogue: [
      {sku: 'BS-040', name: 'Broiler Starter Crumble 40kg', hsn: '230990', price: 1480, qty: 1, atp: 60},
      {sku: 'DCP-025', name: 'Dicalcium Phosphate 25kg', hsn: '283525', price: 920, qty: 1, atp: 74},
      {sku: 'VP-010', name: 'Vitamin Premix 10kg', hsn: '230990', price: 2150, qty: 1, atp: 0},
    ],
    gstPct: 5, holdBy: 'FM FarmX Admin', holdAt: '19 Jan 2025, 11:30 AM', release: 'Auto: 21 Jan, 08:00 AM', holdExpiry: '2025-01-21T08:00', holdNote: 'Delivery date due to farm silo cleaning.',
    audit: [
      {title: 'Order status set to ON HOLD', by: 'By FM FarmX Admin • Reason: Silo Maintenance', at: '19 Jan, 11:30 AM', tone: 'amber'},
      {title: 'Payment Confirmed', by: 'HDFC NetBanking (₹37,537.50) • Ref #TXN-99182', at: '19 Jan, 10:20 AM', tone: 'green'},
      {title: 'Order Ingested', by: 'Placed via FarmX Partner Portal (WH CW01)', at: '19 Jan, 10:14 AM', tone: 'blue'},
    ],
  },
  scheduled: {
    rows: buildScheduled(), autoGen: '98.2%', tonnage: 142, tonnageMix: 'Dairy (68%) • Poultry (32%)', valuation48h: 214000,
    demand: [{day: 'Mon', tons: 14}, {day: 'Tue', tons: 12}, {day: 'Wed', tons: 18}, {day: 'Thu', tons: 10}, {day: 'Fri', tons: 16}, {day: 'Sat', tons: 9}, {day: 'Sun', tons: 17}],
    capacity: '64% utilisation for Bay D1-D4', nextRun: 'Today at 23:59 IST',
    rules: [
      {id: 'prehold', title: 'T-48h Inventory Pre-Hold', body: 'FEFO batch allocation auto-reserves stock to avoid storefront stockouts.', badge: 'Enabled', on: true},
      {id: 'nach', title: 'Auto-Debit NACH Fallback', body: 'If pre-debit fails, trigger SMS alert + 12h grace window before dispatch halt.', badge: 'Auto', on: true},
      {id: 'cluster', title: 'Cluster Route Aggregation', body: 'Merge deliveries under same PIN cluster into dedicated 5-Ton vehicles.', badge: 'Smart', on: true},
    ],
  },
  bulk: {
    rows: buildBulk(), kpis: {active: 36, activeNote: '+8 orders from 06:00', slot: '100% On-Slot', gross: 820, trucks: '41 Multi-axle / Tippers', target: 950, dispatched: 540, fulfilledPct: 65.8, trips: '27 Trips Active', pending: 280, unassigned: '14 Truckloads Unassigned'},
    bays: [
      {name: 'Bay 01 (Hopper A)', pct: 90, note: 'TS 08 UB 9920 • Discharging', state: ''},
      {name: 'Bay 02 (Conveyor)', pct: 85, note: 'TS 07 UA 4410 • Loading 20T', state: ''},
      {name: 'Bay 03 (Scale 1)', pct: 0, note: 'Available for next slot (11:30)', state: 'Free'},
      {name: 'Bay 04 (Weighbridge)', pct: 100, note: 'AP 16 TX 8841 • Tare Recorded', state: 'Active Scale'},
    ],
    carriers: ['Balaji Heavy Haulers', 'Dedicated FarmX Fleet', 'Delta Express Fleet', 'Godavari Roadlines'],
    corridor: {name: 'NH-44 Bypass Express', eta: '-12 min (No Toll Jam)', total: '420 km Total Transit', convoys: 3},
  },
  payments: {
    rows: buildPayments(), period: 'Jan 2025 (FY24-25 Q4)', node: 'WH-01 Node',
    kpis: {prepaid: 1840000, credit: 2480000, avgCredit: '68.4%', split: 412000, locked: 685000},
    sla: [['Prepaid Webhook Clearance', '< 3 mins'], ['Credit Check Engine Latency', '180 ms'], ['Daily Settlement Batch', 'Scheduled 23:30 IST']],
    guarantee: {id: 'SBI Bank Guarantee #BG-88219', collateral: 500000},
  },
};
