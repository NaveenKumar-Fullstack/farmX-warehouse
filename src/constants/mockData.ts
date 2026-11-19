/**
 * ============================================================================
 * FARMX WAREHOUSE — ALL MOCK DATA (single file)
 * ============================================================================
 * Every number, name and list the panel shows while the backend is not wired.
 * Pages never import this file directly — they go through
 * `src/repositories/warehouse.repository.ts`, which returns this data in mock
 * mode and calls the API (`src/constants/api.ts`) once NEXT_PUBLIC_API_BASE_URL is set.
 */
import type {StatusTransition, AlertRow, AllocationCandidate, OrderRegion, OrderStage, PickLine, SalesOrder, SalesOrderItem, Batch, CoaParam, OrderReservation, StockException, StockMovement, StockRecord, GateActivity, GateDoc, GateDraft, GateItem, GateKpi, GateShipment, GateTrackStep, GateVehicle, Kpi, QrLabelItem, Receipt, RecvItem, Reservation, Sku, Variance, ModulePage, Notification, OpsTile, Order, PickTask, SeriesPoint, Slice, User, Vendor, Warehouse} from '@/types';

export const MOCK_USER: User = {id: 'u1', name: 'Aisha', role: 'Warehouse Manager', email: 'aisha@farmx.in', initials: 'A'};

export const MOCK_LAST_UPDATED = '27 Nov 2026, 10:42 AM';
export const MOCK_DATE_RANGE = '01 Nov 2026 – 27 Nov 2026';

export const MOCK_WAREHOUSES: Warehouse[] = [
  {id: 'mother', name: 'Mother WH', short: 'Mother WH - Eluru', location: 'Eluru Mega Facility', zone: 'Zone A-F', totalStock: 52600, available: 46120, reserved: 4880, inToday: 5200, outToday: 3160, utilization: 88, share: 38.3, kind: 'mother'},
  {id: 'tanuku', name: 'Tanuku C&F', short: 'Tanuku C&F', location: 'Delta Hub', zone: 'Bay 1-4', totalStock: 18260, available: 16420, reserved: 1220, inToday: 2110, outToday: 1540, utilization: 74, share: 15.4, kind: 'cf'},
  {id: 'nuzvid', name: 'Nuzvid C&F', short: 'Nuzvid C&F', location: 'Horticulture Cluster', zone: 'Bay 1-2', totalStock: 17980, available: 15890, reserved: 1430, inToday: 1620, outToday: 1230, utilization: 69, share: 13.9, kind: 'cf'},
  {id: 'anaparthy', name: 'Anaparthy C&F', short: 'Anaparthy C&F', location: 'Feed & Aqua Terminal', zone: 'Bay 1-3', totalStock: 15740, available: 13960, reserved: 1240, inToday: 1250, outToday: 1060, utilization: 62, share: 12.2, kind: 'cf'},
  {id: 'gannavaram', name: 'Gannavaram C&F', short: 'Gannavaram C&F', location: 'Airport Cold Hub', zone: 'Bay 1', totalStock: 12880, available: 11930, reserved: 950, inToday: 1020, outToday: 860, utilization: 51, share: 11.1, kind: 'cf'},
  {id: 'bhimavaram', name: 'Bhimavaram C&F', short: 'Bhimavaram C&F', location: 'Coastal Aqua Hub', zone: 'Bay 1-2', totalStock: 11621, available: 10480, reserved: 820, inToday: 940, outToday: 790, utilization: 47, share: 9.0, kind: 'cf'},
];

/** "Stock by Warehouse" (Overview) — figures from the Figma. */
export const MOCK_STOCK_BY_WAREHOUSE = [
  {name: 'Central Warehouse', units: 492430, share: 38.3},
  {name: 'Tanuku C&F', units: 198220, share: 15.4},
  {name: 'Nuzvid C&F', units: 178560, share: 13.9},
  {name: 'Anaparthy C&F', units: 156340, share: 12.2},
  {name: 'Eluru C&F', units: 142800, share: 11.1},
  {name: 'Bhimavaram C&F', units: 116210, share: 9.0},
];

// ── Overview ────────────────────────────────────────────────────────────────
export const MOCK_OVERVIEW_KPIS: Kpi[] = [
  {id: 'new', label: 'New Order', value: '1,276', unit: 'Units', delta: '+6.2%', deltaTone: 'green', hint: 'vs yesterday', icon: 'truck', tone: 'red', href: '/dashboard/orders'},
  {id: 'available', label: 'Available Stock', value: '11,02,340', delta: '+3.1%', deltaTone: 'green', hint: 'vs last 7 days', icon: 'check', tone: 'green', href: '/dashboard/stock'},
  {id: 'onhand', label: 'Stock on Hand', value: '12,84,560', unit: 'Units', delta: '+2.8%', deltaTone: 'green', hint: 'vs last 7 days', icon: 'cube', tone: 'green', href: '/dashboard/stock'},
  {id: 'reserved', label: 'Reserved Stock', value: '1,82,220', unit: 'Units', delta: '+1.4%', deltaTone: 'green', hint: 'vs last 7 days', icon: 'reserve', tone: 'purple', href: '/dashboard/stock'},
  {id: 'pending', label: 'Pending Tasks', value: '348', extra: 'Pick: 162 | Pack: 98', delta: '+1.4%', deltaTone: 'green', hint: 'vs last 7 days', icon: 'warning', tone: 'amber', href: '/dashboard/role'},
  {id: 'alerts', label: 'Alerts', value: '46', extra: 'Low: 12 | Exp: 18', delta: '+1.4%', deltaTone: 'green', hint: 'vs last 7 days', icon: 'alert', tone: 'blue', href: '/alerts'},
];

export const MOCK_INBOUND_OUTBOUND: SeriesPoint[] = [
  {label: '21 Nov', a: 1.05, b: 0.98},
  {label: '22 Nov', a: 1.12, b: 1.02},
  {label: '23 Nov', a: 1.08, b: 0.96},
  {label: '24 Nov', a: 1.28, b: 1.16},
  {label: '25 Nov', a: 1.32, b: 1.2},
  {label: '26 Nov', a: 1.4, b: 1.26},
  {label: '27 Nov', a: 1.98, b: 1.72},
];

export const MOCK_ORDER_STATUS: Slice[] = [
  {label: 'Fulfilled', value: 812, tone: 'green'},
  {label: 'Processing', value: 214, tone: 'orange'},
  {label: 'Allocated', value: 106, tone: 'blue'},
  {label: 'Dispatched', value: 88, tone: 'purple'},
  {label: 'Others', value: 56, tone: 'grey'},
];

export const MOCK_OPS_TILES: OpsTile[] = [
  {id: 'gate', title: 'Inbound & Gate', subtitle: 'Vehicles and dock arrivals', stats: [{value: '2', label: 'In Queue'}, {value: '1', label: 'Blocked', tone: 'red'}], art: 'truck', live: true, href: '/gate'},
  {id: 'putaway', title: 'Put-away', subtitle: 'Completed vs Pending', stats: [{value: '312', label: 'Done'}, {value: '24', label: 'Pending'}], art: 'forklift', href: '/receiving'},
  {id: 'pick', title: 'Pick & Pack', subtitle: 'FEFO waves and scans', stats: [{value: '258', label: 'In Progress'}, {value: '62%', label: 'Complete', tone: 'green'}], art: 'rack', href: '/pick-pack'},
  {id: 'dock', title: 'Dock Capacity', subtitle: 'Truck utilization', stats: [{value: '3 / 5', label: 'In Dock'}], art: 'dock', progress: 60, href: '/dispatch'},
  {id: 'storage', title: 'Storage & Expiry', subtitle: 'Bin occupancy & near expiry', stats: [{value: '12', label: 'Near Expiry'}, {value: '3', label: 'Quarantine'}], art: 'box', ring: 74, href: '/quarantine'},
];

export const MOCK_LIVE_ALERTS = [
  {text: 'Gate blocked — Truck MH-12', time: '2m ago', tone: 'red' as const},
  {text: 'Cold chain temp high (8.5°C)', time: '5m ago', tone: 'amber' as const},
  {text: 'Cycle count due — Rack A-07', time: '10m ago', tone: 'blue' as const},
];

export const MOCK_DISPATCH_READY = [
  {id: 'SHP-2026-1842', to: 'Tanuku C&F', status: 'Ready', tone: 'red' as const},
  {id: 'SHP-2026-1864', to: 'Nuzvid C&F', status: 'In Transit', tone: 'amber' as const},
  {id: 'SHP-2026-1888', to: 'Vijayawada hub', status: 'Draft', tone: 'grey' as const},
];

export const MOCK_COLD_ITEMS = {count: 4, range: '2°C – 8°C', note: 'All within temperature limit (2°C – 8°C)'};

// ── Real-time stock ─────────────────────────────────────────────────────────
export const MOCK_STOCK_KPIS: Kpi[] = [
  {id: 'in', label: 'Inbound Gross (Stock In)', value: '12,850', unit: 'Units', delta: '18', deltaTone: 'green', hint: 'Truck Docked', icon: 'truck', tone: 'red'},
  {id: 'res', label: 'Reserved Allocations', value: '12,340', delta: '90%', deltaTone: 'green', hint: 'Commitment', icon: 'check', tone: 'green'},
  {id: 'total', label: 'Total Inventory Units', value: '1,24,560', unit: 'Units', delta: '+3.8%', deltaTone: 'green', hint: 'vs last week', icon: 'reserve', tone: 'purple'},
  {id: 'out', label: 'Dispatched (Stock Out)', value: '9,460', extra: 'Low: 12 | Exp: 18', delta: '96%', deltaTone: 'green', hint: 'FEFO compliant', icon: 'alert', tone: 'blue', href: '/alerts'},
];

export const MOCK_STOCK_CATEGORY: Slice[] = [
  {label: 'Feed', value: 52315, tone: 'green'},
  {label: 'Vaccine', value: 32385, tone: 'blue'},
  {label: 'Medicine', value: 22420, tone: 'orange'},
  {label: 'Other', value: 17440, tone: 'grey'},
];

export const MOCK_STOCK_TREND: SeriesPoint[] = [
  {label: 'Mon', a: 0.92},
  {label: 'Tue', a: 0.99},
  {label: 'Wed', a: 1.01},
  {label: 'Thu', a: 1.14},
  {label: 'Fri', a: 1.17},
  {label: 'Sat', a: 1.12},
  {label: 'Sun', a: 1.24},
];

// ── Order fulfilment ────────────────────────────────────────────────────────
export const MOCK_FULFIL_STAGES = [
  {label: 'New', value: 128, hint: 'Orders queued', tone: 'blue' as const, icon: 'receipt'},
  {label: 'Allocated', value: 122, hint: 'Stock reserved', tone: 'blue' as const, icon: 'list'},
  {label: 'Picking', value: 67, hint: 'Active totes (14)', tone: 'orange' as const, icon: 'hand'},
  {label: 'Packing', value: 54, hint: 'QC & boxing', tone: 'amber' as const, icon: 'package'},
  {label: 'Dispatched', value: 39, hint: '8 trucks in transit', tone: 'green' as const, icon: 'truck'},
  {label: 'Delivered', value: 96, hint: 'POD verified', tone: 'green' as const, icon: 'check'},
  {label: 'Fulfilled', value: 92, hint: 'Cycle complete', tone: 'grey' as const, icon: 'check'},
  {label: 'Exceptions', value: 6, hint: 'Requires action', tone: 'red' as const, icon: 'warning'},
];

export const MOCK_FULFIL_TREND: SeriesPoint[] = [
  {label: '21 Nov', a: 104, b: 98},
  {label: '22 Nov', a: 113, b: 109},
  {label: '23 Nov', a: 122, b: 119},
  {label: '24 Nov', a: 115, b: 112},
  {label: '25 Nov', a: 124, b: 121},
  {label: '26 Nov', a: 126, b: 123},
  {label: '27 Nov', a: 131, b: 116},
];

export const MOCK_FULFIL_RATE = {pct: 92, done: 92, total: 100, rows: [
  {label: 'Within 4hr Window', value: '86 Orders', tone: 'green' as const},
  {label: 'Buffer Pick Delay', value: '6 Orders', tone: 'amber' as const},
  {label: 'Critical Exceptions', value: '2 Gate Holds', tone: 'red' as const},
]};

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

export const MOCK_DOCK_NOTE = 'Dock 04 & Dock 06 active for immediate staging. Vehicle checks green.';

// ── Role-based home ─────────────────────────────────────────────────────────
export const MOCK_ROLES = ['Picker', 'Packer', 'Gate Operator', 'Inventory Controller', 'Warehouse Manager'] as const;

export const MOCK_ROLE_PROFILE = {
  name: 'Ramesh',
  role: 'Picker',
  site: 'Mother Warehouse',
  station: 'Station Pod 04',
  shift: 'Shift #1 (07:00 - 15:30)',
  assignment: 'Mother WH • Zone A & B Assignment',
  completion: {pct: 67, done: 16, total: 24, target: 32},
};

export const MOCK_ROLE_TASKS = [
  {label: 'Total Assigned', value: '24', title: 'Pick Orders Today', footL: 'Quota Pace: Optimal', footR: '+4 vs yesterday', tone: 'red' as const, icon: 'stack'},
  {label: 'Action Required', value: '8', title: 'Pending In Cart / Queue', footL: 'Priority: 2 High FEFO', footR: 'Est: 42 mins', tone: 'amber' as const, icon: 'clipboard'},
  {label: 'Verified Put-away', value: '16', title: 'Completed & Staged', footL: 'Accuracy Rate: 100%', footR: '0 mispicks', tone: 'green' as const, icon: 'check'},
];

export const MOCK_PICK_LIST: PickTask[] = [
  {id: 'ORD-10256', dispatch: '11:30 AM', product: 'Layer Feed 50 kg', detail: 'Poultry Feed • 50kg HDPE Sack', batch: 'B-44091', fefo: 'FEFO: 14d left', qty: 20, unit: 'bags', bin: 'A1-05'},
  {id: 'ORD-10257', dispatch: '12:00 PM', product: 'Poultry Vaccine', detail: 'Cold Chain 2-8°C • 1000 Doses', batch: 'VAC-9021', fefo: 'FEFO: 45d left', qty: 10, unit: 'vials', bin: 'B2-03', cold: true},
  {id: 'ORD-10258', dispatch: '01:15 PM', product: 'Vitamin Premix', detail: 'Fortified Broiler Premix • 25kg Tub', batch: 'VTM-1188', fefo: 'FEFO: 90d left', qty: 15, unit: 'tubs', bin: 'C1-04'},
];

export const MOCK_SCANNER = {name: 'Honeywell EDA51', status: 'Paired', battery: 88};

// ── Stock ownership ─────────────────────────────────────────────────────────
export const MOCK_OWNERSHIP_CARDS = [
  {tag: 'Direct Proprietary', title: 'FarmX-owned', value: '78,420', sub: 'Units in central buffer', pct: '63%', pctLabel: 'of total custody', footL: 'Asset Valuation', footR: '₹ 4,12,80,000', tone: 'red' as const, icon: 'truck'},
  {tag: 'Consignment Ledger', title: 'Vendor-owned (SOR)', value: '32,760', sub: 'Sale or Return payload', pct: '26%', pctLabel: 'pre-sale liability', footL: 'Vendor Partners', footR: '14 Registered Brands', tone: 'blue' as const, icon: 'swap'},
  {tag: 'Cross-dock Allocation', title: 'Vendor-title (JIT)', value: '13,380', sub: 'Just-In-Time transient lots', pct: '11%', pctLabel: 'rapid turnover', footL: 'Dispatch SLA Window', footR: '< 18.4 hrs remaining', tone: 'purple' as const, icon: 'reserve', footTone: 'red' as const},
];

export const MOCK_OWNERSHIP_MIX: Slice[] = [
  {label: 'FarmX-owned', sub: 'Capitalized assets', value: 78420, tone: 'green'},
  {label: 'Vendor-owned (SOR)', sub: 'Sale or Return', value: 32760, tone: 'blue'},
  {label: 'Vendor-title (JIT)', sub: 'Demand-bound', value: 13380, tone: 'purple'},
];

export const MOCK_AGEING = [
  {range: '0 – 30 days', tag: 'Fresh Stock', units: 82640, pct: 64, tone: 'green' as const},
  {range: '31 – 60 days', tag: 'Normal Velocity', units: 24520, pct: 19, tone: 'blue' as const},
  {range: '61 – 90 days', tag: 'Early Warning', units: 11240, pct: 9, tone: 'amber' as const},
  {range: '> 90 days (Return Due)', tag: 'Immediate Action', units: 6160, pct: 5, tone: 'red' as const},
];

export const MOCK_VENDORS: Vendor[] = [
  {id: 'v1', name: 'ABC Animal Health', gstin: '37AAACA8912C1ZG', note: '12 Active SKUs', type: 'SOR', value: 1840000, ageing: 2160, action: 'Review Lot'},
  {id: 'v2', name: 'VetCare Pharma', gstin: '36BBBPV4001F1Z1', note: '4 Critical Vaccines', type: 'JIT', value: 725000, ageing: 1240, returnDue: 1240, action: 'Gate Pass RTV', urgent: true},
  {id: 'v3', name: 'Agro Feeds Ltd.', gstin: '37AAFCA1102A1ZB', note: '18 Pellet Lots', type: 'SOR', value: 1460000, ageing: 3080, action: 'Review Lot'},
  {id: 'v4', name: 'BioMed Agritech', gstin: '37AABCB5521D1ZQ', note: '6 Diluent Lots', type: 'SOR', value: 610000, ageing: 420, action: 'Review Lot'},
  {id: 'v5', name: 'Godavari Biologicals', gstin: '37AAGCG7721H1ZP', note: '9 Vaccine SKUs', type: 'JIT', value: 1120000, ageing: 860, action: 'Review Lot'},
  {id: 'v6', name: 'Deccan Feed Mills', gstin: '36AADCD3312K1ZT', note: '22 Mash Lots', type: 'SOR', value: 2030000, ageing: 1990, returnDue: 310, action: 'Gate Pass RTV', urgent: true},
];
export const MOCK_SOR_LIABILITY = 4025000;
export const MOCK_VENDOR_TOTAL = 14;

// ── SLA & performance ───────────────────────────────────────────────────────
export const MOCK_SLA_KPIS = [
  {group: 'Service Fulfillment', title: 'OTIF', value: '96.2', unit: '%', delta: '+1.2% target benchmark', foot: ['Min Guarantee: 95.0%', 'Tier 1 Target'], tone: 'green' as const, viz: 'ring' as const, pct: 96},
  {group: 'Turnaround Velocity', title: 'Order Cycle Time', value: '7.4', unit: 'hrs', delta: '-0.6 hrs vs max cap', foot: ['SLA Limit: ≤ 8.0 hrs', 'Fast Track'], tone: 'blue' as const, viz: 'bars' as const, bars: [40, 55, 70, 100]},
  {group: 'Quality Assurance', title: 'Pick Accuracy', value: '99.3', unit: '%', delta: '2.8k pallets checked', foot: ['Standard: ≥ 99.0%', 'Zero Error Node'], tone: 'green' as const, viz: 'ring' as const, pct: 99},
  {group: 'Inbound Intake', title: 'Dock-to-Stock', value: '5.8', unit: 'hrs', delta: '-12 mins vs SLA avg', foot: ['Threshold: ≤ 6.0 hrs', 'Optimum Staging'], tone: 'orange' as const, viz: 'bars' as const, bars: [50, 80, 55, 95]},
];

export const MOCK_SLA_TREND: SeriesPoint[] = [
  {label: '21 Nov', a: 95.1},
  {label: '22 Nov', a: 95.5},
  {label: '23 Nov', a: 96.3},
  {label: '24 Nov', a: 95.8},
  {label: '25 Nov', a: 96.6},
  {label: '26 Nov', a: 96.1},
  {label: '27 Nov (Today)', a: 96.2},
];

export const MOCK_SLA_BREACHES = {count: 12, delta: '+3', rows: [
  {label: 'Delayed Dispatch Loading', value: '6 incidents (50%)', pct: 50, tone: 'orange' as const},
  {label: 'Cold Vault Staging Wait', value: '4 incidents (33%)', pct: 33, tone: 'blue' as const},
  {label: 'Transit Route Divergence', value: '2 incidents (17%)', pct: 17, tone: 'red' as const},
]};

export const MOCK_KPI_TABLE = [
  {metric: 'OTIF (On Time In Full)', desc: 'Comprehensive outbound deliverability', target: '≥ 95%', actual: '96.2%', variance: '+1.2%', icon: 'target'},
  {metric: 'Order Cycle Time', desc: 'Receipt of invoice to dispatch scan', target: '≤ 8 hrs', actual: '7.4 hrs', variance: '-0.6 hrs', icon: 'clock'},
  {metric: 'Pick Accuracy', desc: 'Correct SKU item barcode scan match', target: '≥ 99%', actual: '99.3%', variance: '+0.3%', icon: 'scan'},
  {metric: 'Dock-to-Stock Time', desc: 'Unload weighbridge to putaway bin', target: '≤ 6 hrs', actual: '5.8 hrs', variance: '-0.2 hrs', icon: 'download'},
];

export const MOCK_HUBS = [
  {name: 'Mother WH - Eluru', otif: 98.1, cycle: '6.8 hrs', orders: '1,420', tone: 'green' as const},
  {name: 'Hub South - Guntur', otif: 95.4, cycle: '7.6 hrs', orders: '890', tone: 'green' as const},
  {name: 'Cold Vault - Kakinada', otif: 93.8, cycle: '8.1 hrs', orders: '540', tone: 'orange' as const},
];

// ── Alerts ──────────────────────────────────────────────────────────────────
export const MOCK_ALERTS: AlertRow[] = [
  {id: 'a1', type: 'Low Stock', title: 'Layer Feed 50 kg', detail: 'SKU-FEED-0889 · Current: 28 / Safe: 120 bags', warehouse: 'Tanuku C&F', severity: 'High', raisedOn: '27 Nov, 09:18 AM', action: 'Restock'},
  {id: 'a2', type: 'Expiry', title: 'Poultry Vaccine (PV-210)', detail: 'Lot #B24-901 · Exp: 12 Dec 2026', warehouse: 'Mother WH', severity: 'Medium', raisedOn: '27 Nov, 08:52 AM', action: 'FEFO Pick'},
  {id: 'a3', type: 'Temperature', title: 'IBD Vaccine (IBD-001)', detail: 'Reading: 12.4°C (Limit: 2°C - 8°C) · Sensor C-03', warehouse: 'In Transit (AP-39-TG-8812)', inTransit: true, severity: 'Critical', raisedOn: '27 Nov, 08:37 AM', action: 'Intervene', red: true},
  {id: 'a4', type: 'Delayed', title: 'ORD-10256', detail: 'Customer: Sri Sai Farms · Dispatch SLA breached by 40 min', warehouse: 'Nuzvid C&F', severity: 'High', raisedOn: '27 Nov, 08:20 AM', action: 'Expedite'},
  {id: 'a5', type: 'Exception', title: 'CN- 2501000876', detail: 'Missing COA (Certificate of Analysis)', warehouse: 'Mother WH', severity: 'Critical', raisedOn: '27 Nov, 07:56 AM', action: 'Quarantine'},
  {id: 'a6', type: 'Low Stock', title: 'Starter Crumble 25 kg', detail: 'SKU-FEED-0412 · Current: 40 / Safe: 150 bags', warehouse: 'Nuzvid C&F', severity: 'Medium', raisedOn: '27 Nov, 07:30 AM', action: 'Restock'},
  {id: 'a7', type: 'Expiry', title: 'Marek’s HVT diluent', detail: 'Lot #D0714 · Exp: 05 Dec 2026', warehouse: 'Gannavaram C&F', severity: 'High', raisedOn: '27 Nov, 07:05 AM', action: 'FEFO Pick'},
  {id: 'a8', type: 'Delayed', title: 'ORD-10262', detail: 'Customer: Durga Poultry · Gate hold 2h', warehouse: 'Gannavaram C&F', severity: 'Medium', raisedOn: '27 Nov, 06:48 AM', action: 'Expedite'},
];

export const MOCK_ALERT_TABS = [
  {id: 'all', label: 'All Alerts', count: 46},
  {id: 'Low Stock', label: 'Low Stock', count: 12},
  {id: 'Expiry', label: 'Expiry', count: 18},
  {id: 'Temperature', label: 'Temperature', count: 3},
  {id: 'Delayed', label: 'Delayed', count: 7},
  {id: 'Exception', label: 'Exceptions', count: 6},
] as const;

export const MOCK_GATE_BLOCK = {
  title: 'Gate Blocked',
  subtitle: 'E-Way bill Missing for Vehicle AP 37 BC 2210',
  info: [
    {label: 'Vehicle Number', value: 'AP 37 BC 2210'},
    {label: 'Shipment ID', value: 'SH - 2026-001'},
    {label: 'Vendor', value: 'ABC feed ltd.'},
    {label: 'Issue', value: 'E-way Bill Not Found', red: true},
    {label: 'Time', value: '10:30 PM , 25 November 2026'},
  ],
};

export const MOCK_ORDER_ALERT_TABS = [
  {id: 'all', label: 'All Order', count: 46},
  {id: 'Picking', label: 'Picking', count: 12},
  {id: 'Packing', label: 'Packing', count: 18},
  {id: 'Dispatched', label: 'Dispatch', count: 3},
] as const;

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
export const MOCK_DEMO_LOGIN = {email: 'aisha@farmx.in', password: 'farmx@123'};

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

// ── Gate & Weighbridge (/gate, /gate/weighment) ───────────────────────────────
export const MOCK_GATE_KPIS: GateKpi[] = [
  {id: 'total', label: 'Total Weighment', value: '85', strong: '+14.2%', hint: 'vs yesterday', tone: 'blue', icon: 'scale', up: true},
  {id: 'done', label: 'Completed', value: '80', strong: '94.1%', hint: 'process throughput', tone: 'green', icon: 'check'},
  {id: 'active', label: 'Active Weighing', value: '5', hint: 'Avg wait 7.2 mins', tone: 'blue', icon: 'chart'},
  {id: 'held', label: 'Held', value: '1', hint: 'Need Attention', tone: 'red', icon: 'clock', alert: true},
];

export const MOCK_GATE_ENTRY_STATUS: Slice[] = [
  {label: 'Completed', value: 80, tone: 'green'},
  {label: 'In Progress', value: 15, tone: 'orange'},
  {label: 'Pending', value: 5, tone: 'amber'},
];

export const MOCK_GATE_ACTIVITY: GateActivity[] = [
  {id: 'a1', vehicle: 'MH-12-AB-1234', event: 'Gate In', time: '10:25 AM', tone: 'green', chip: 'Bay 03', kind: 'in'},
  {id: 'a2', vehicle: 'RJ-01-CD-5678', event: 'Gate Out', time: '10:20 AM', tone: 'orange', chip: 'Weighed', kind: 'out'},
  {id: 'a3', vehicle: 'GJ-05-FF-9012', event: 'Gate In', time: '09:50 AM', tone: 'green', chip: 'Bay 01', kind: 'in'},
  {id: 'a4', vehicle: 'TS-08-UB-4402', event: 'Gate Out', time: '09:32 AM', tone: 'orange', chip: 'Weighed', kind: 'out'},
  {id: 'a5', vehicle: 'AP-16-CK-0909', event: 'Gate In', time: '09:05 AM', tone: 'green', chip: 'Bay 02', kind: 'in'},
];

export const MOCK_GATE_BAYS = ['Inbound Dock 01', 'Inbound Dock 02', 'Inbound Dock 03', 'Inbound Dock 04', 'Cold Chain Bay 04'];
export const MOCK_GATE_SCALE_SYNC = '10:30 AM';

/** Dropdown options for the Create Shipment wizard. */
export const MOCK_GATE_RECIPIENTS = [
  {name: 'ABC Feeds Ltd.', farmId: 'VND-001', location: 'Hyderabad'},
  {name: 'Shri Laxmi Poultry Farm', farmId: 'FX 23 4567 31', location: 'Hyderabad'},
  {name: 'Deccan Feed Mills', farmId: 'VND-014', location: 'Vijayawada'},
  {name: 'BioMed Agritech', farmId: 'VND-022', location: 'Pune'},
  {name: 'Ganga Hatcheries', farmId: 'FX 23 8812 04', location: 'Eluru'},
];
export const MOCK_GATE_TRANSPORT_TYPES = ['Heavy Commercial Truck (6-Wheeler+)', 'Multi-Axle Truck', 'Reefer Truck (Cold Chain)', 'Light Commercial Vehicle', 'Tractor Trolley'];
export const MOCK_GATE_SOURCES = ['Vendor Warehouse, Hyderabad', 'Farm Gate, Eluru', 'Feed Mill, Vijayawada', 'C&F Node, Rajahmundry', 'Port Yard, Visakhapatnam'];
export const MOCK_GATE_PURPOSES = ['Inbound Consignment', 'Stock Transfer (Inter-hub)', 'Return to Vendor', 'Outbound Dispatch'];

export const MOCK_GATE_CATALOGUE: GateItem[] = [
  {sku: 'LF-050', name: 'Layer Feed 50kg', desc: 'Commercial Poultry Pellet Type-2', qty: 100, pack: 'Bags (50kg)', unitKg: 50},
  {sku: 'BMP-020', name: 'Broiler Mineral Premix', desc: 'Trace Mineral Formulation Batch-D', qty: 25, pack: 'Drums (50kg)', unitKg: 50},
  {sku: 'BS-040', name: 'Broiler Starter Crumble', desc: 'Pre-starter 0–10 days, 40kg', qty: 60, pack: 'Bags (40kg)', unitKg: 40},
  {sku: 'NDV-1K', name: 'ND Lasota Vaccine', desc: 'Cold chain 2–8°C · 1000 doses', qty: 40, pack: 'Cartons (2kg)', unitKg: 2},
  {sku: 'DCP-025', name: 'Dicalcium Phosphate', desc: 'Feed grade, 18% P', qty: 80, pack: 'Bags (25kg)', unitKg: 25},
];

/** Mandatory compliance documents (slot → label). */
export const MOCK_GATE_DOC_SLOTS = [
  {slot: 'rc', label: 'RC Book'},
  {slot: 'permit', label: 'National Permit'},
  {slot: 'insurance', label: 'Insurance Policy'},
  {slot: 'eway', label: 'E-way Bill'},
];

const gateDocs = (veh: string, eway = true): GateDoc[] => [
  {id: `${veh}-rc`, slot: 'rc', name: `RC_Book_${veh}.pdf`, sizeKb: 1228, verified: true},
  {id: `${veh}-pm`, slot: 'permit', name: 'Permit_Nat_2025.jpg', sizeKb: 1210, verified: true},
  {id: `${veh}-in`, slot: 'insurance', name: 'Ins_Policy_Transit.pdf', sizeKb: 1190, verified: true},
  ...(eway ? [{id: `${veh}-ew`, slot: 'eway', name: 'EWay_99214418.pdf', sizeKb: 1240, verified: true}] : []),
];
const gateItems = (...rows: [number, number][]): GateItem[] => rows.map(([i, qty]) => ({...MOCK_GATE_CATALOGUE[i]!, qty}));

export const MOCK_GATE_SHIPMENTS: GateShipment[] = [
  {id: 'SHP-2026-001', ref: '2026-1234', recipient: 'Shri Laxmi Poultry Farm', farmId: 'FX 23 4567 31', transport: 'Multi-Axle Truck', source: 'Vendor Warehouse, Hyderabad', date: '2026-11-26', time: '22:30', vehicle: 'AP 37 BC 2210', driver: 'Ramesh Kumar', phone: '9876543210', purpose: 'Inbound Consignment', bay: 'Inbound Dock 04', po: 'PO-2026-1234', status: 'Expected', items: gateItems([0, 100], [1, 25]), docs: gateDocs('AP39')},
  {id: 'SHP-2026-002', ref: '2026-1241', recipient: 'ABC Feeds Ltd.', farmId: 'VND-001', transport: 'Heavy Commercial Truck (6-Wheeler+)', source: 'Feed Mill, Vijayawada', date: '2026-11-26', time: '21:15', vehicle: 'MH 12 AB 1234', driver: 'Rajesh Kumar', phone: '9848012345', purpose: 'Inbound Consignment', bay: 'Inbound Dock 03', po: 'PO-2026-1241', status: 'Arrived', items: gateItems([0, 160]), docs: gateDocs('MH12')},
  {id: 'SHP-2026-003', ref: '2026-1247', recipient: 'BioMed Agritech', farmId: 'VND-022', transport: 'Reefer Truck (Cold Chain)', source: 'C&F Node, Rajahmundry', date: '2026-11-26', time: '20:40', vehicle: 'TS 08 UB 4402', driver: 'Surinder Singh', phone: '9414088210', purpose: 'Inbound Consignment', bay: 'Cold Chain Bay 04', po: 'PO-2026-1247', status: 'In Progress', items: gateItems([3, 40]), docs: gateDocs('TS08')},
  {id: 'SHP-2026-004', ref: '2026-1252', recipient: 'Deccan Feed Mills', farmId: 'VND-014', transport: 'Multi-Axle Truck', source: 'Feed Mill, Vijayawada', date: '2026-11-26', time: '19:55', vehicle: 'AP 16 CK 0909', driver: 'Venkat Rao', phone: '9963011220', purpose: 'Inbound Consignment', bay: 'Inbound Dock 01', po: 'PO-2026-1252', status: 'Blocked', items: gateItems([4, 80], [2, 60]), docs: gateDocs('AP16', false), blockReason: 'E-way bill missing — vehicle held at gate'},
  {id: 'SHP-2026-005', ref: '2026-1258', recipient: 'Ganga Hatcheries', farmId: 'FX 23 8812 04', transport: 'Light Commercial Vehicle', source: 'Farm Gate, Eluru', date: '2026-11-27', time: '08:30', vehicle: 'GJ 05 FF 9012', driver: 'Mahesh Patel', phone: '9824055671', purpose: 'Stock Transfer (Inter-hub)', bay: 'Inbound Dock 02', po: 'PO-2026-1258', status: 'Arrived', items: gateItems([2, 45]), docs: gateDocs('GJ05')},
  {id: 'SHP-2026-006', ref: '2026-1263', recipient: 'ABC Feeds Ltd.', farmId: 'VND-001', transport: 'Heavy Commercial Truck (6-Wheeler+)', source: 'Vendor Warehouse, Hyderabad', date: '2026-11-27', time: '10:30', vehicle: 'RJ 01 CD 5678', driver: 'Arjun Meena', phone: '9928876540', purpose: 'Inbound Consignment', bay: 'Inbound Dock 04', po: 'PO-2026-1263', status: 'Expected', items: gateItems([0, 120], [1, 10]), docs: gateDocs('RJ01')},
];

/** Defaults for a new shipment (the Figma "Basic Details" values). */
export const MOCK_GATE_DRAFT: GateDraft = {
  recipient: 'ABC Feeds Ltd.', farmId: 'VND-001', transport: 'Heavy Commercial Truck (6-Wheeler+)', source: 'Vendor Warehouse, Hyderabad',
  date: '2026-11-26', time: '10:30', vehicle: 'AP 37 BC 2210', driver: 'Ramesh Kumar', phone: '9876543210', purpose: 'Inbound Consignment',
  bay: 'Inbound Dock 04', items: gateItems([0, 100], [1, 25]), docs: gateDocs('AP39'),
};

/** Plate read by the gate ANPR camera (mock). */
export const MOCK_GATE_ANPR = 'AP 37 BC 2210';

/** Vehicles the weighbridge knows, with simulated scale readings (kg). */
export const MOCK_GATE_VEHICLES: GateVehicle[] = [
  {vehicle: 'MH-12-AB-1234', driver: 'Rajesh Kumar', licence: 'DL Valid', shipmentId: 'SHP-2026-002', bay: 'Bay #04 (Cold Chain)', type: 'Heavy Commercial Truck', tareKg: 8750, grossKg: 16840},
  {vehicle: 'AP-37-BC-2210', driver: 'Ramesh Kumar', licence: 'DL Valid', shipmentId: 'SHP-2026-001', bay: 'Inbound Dock 04', type: 'Multi-Axle Truck', tareKg: 9120, grossKg: 15370},
  {vehicle: 'TS-08-UB-4402', driver: 'Surinder Singh', licence: 'DL Valid', shipmentId: 'SHP-2026-003', bay: 'Cold Chain Bay 04', type: 'Reefer Truck', tareKg: 6480, grossKg: 6560},
  {vehicle: 'GJ-05-FF-9012', driver: 'Mahesh Patel', licence: 'DL Valid', shipmentId: 'SHP-2026-005', bay: 'Inbound Dock 02', type: 'Light Commercial Vehicle', tareKg: 3820, grossKg: 5640},
  {vehicle: 'RJ-01-CD-5678', driver: 'Arjun Meena', licence: 'DL Valid', shipmentId: 'SHP-2026-006', bay: 'Inbound Dock 04', type: 'Heavy Commercial Truck', tareKg: 8960, grossKg: 15460},
];

/** Intake label on the shipment review (current node). */
export const MOCK_GATE_INTAKE = 'Mother WH – Eluru Inbound';

// ── Gate: empty node, tracking, weighbridge camera ──────────────────────────
/** KPIs shown when the selected node has no vehicles at the gate. */
export const MOCK_GATE_EMPTY_KPIS = [
  {id: 'entries', label: 'Todays Entries', value: '0', icon: 'truck', tone: 'green' as const},
  {id: 'exit', label: 'Total Exit', value: '0', icon: 'exit', tone: 'green' as const},
  {id: 'progress', label: 'In Progess', value: '0', icon: 'progress', tone: 'orange' as const},
  {id: 'schedule', label: 'Schedule Today', value: '03', icon: 'calendar', tone: 'green' as const},
];
/** Nodes that currently have gate traffic (others show the empty state). */
export const MOCK_GATE_ACTIVE_NODES = ['all', 'mother'];

export const MOCK_GATE_TRACKING: GateTrackStep[] = [
  {title: 'Shipment created', sub: 'Eluru', place: 'Eluru', time: '10:21', state: 'done'},
  {title: 'Ready for staging', sub: 'Waiting for warehouse scan', time: '11:02', state: 'done'},
  {title: 'Dispatched', sub: 'Waiting for vehicle scan-out', time: '11:40', state: 'current'},
  {title: 'Delivered', sub: 'Waiting for proof of delivery', time: '12:30', state: 'pending'},
];
export const MOCK_GATE_TRACK_SUMMARY = {delivered: 2, total: 9, nextEta: '11:40', destination: 'ELURU , INDIA', destinationSub: 'Tanuku & Hyderabad', note: 'Vehicle assignment pending.'};
export const MOCK_WEIGHBRIDGE = {scale: 'WB-01', camera: 'CCTV Cam #04 Plate Match', operator: 'Suresh B.', site: 'FarmX Mother WH – Eluru'};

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

// ── In Stock ────────────────────────────────────────────────────────────────
export const MOCK_STOCK_SUMMARY = [
  {id: 'total', label: 'Total Stock', value: 125300, icon: 'archive', tone: 'red' as const},
  {id: 'available', label: 'Available', value: 110500, icon: 'shelves', tone: 'green' as const},
  {id: 'reserved', label: 'Reserved', value: 8200, icon: 'lock', tone: 'sky' as const},
  {id: 'hold', label: 'On Hold', value: 6600, icon: 'progress', tone: 'red' as const},
];
export const MOCK_STOCK_CATEGORIES = [
  {label: 'Feed', value: 52000, color: '#c8102e', note: 'Main Silos & Pallet Bays A1-A12'},
  {label: 'Vaccines', value: 28500, color: '#2563eb', note: 'Racks B01-B08 Dry Zone'},
  {label: 'Medication', value: 18200, color: '#7c3aed', note: 'Cold Room 2 (18°C) & Secure Vault', highlight: true},
  {label: 'Supplements', value: 16600, color: '#f04e23', note: 'Racks C01-C05 Ambient'},
  {label: 'Others', value: 10000, color: '#5f6b66', note: 'Sanitation, Bio-security & Packaging'},
];
export const MOCK_STOCK_STATUS = [
  {label: 'Available', value: 88, color: '#0f7a55'},
  {label: 'Reserved', value: 7, color: '#0e7490'},
  {label: 'On Hold', value: 5, color: '#c8102e'},
];
export const MOCK_STOCK_INSIGHTS = {topMover: 'Feed (Broiler Finisher 50kg)', readiness: 'Optimal (94.8)'};

export const MOCK_SKU_CATEGORIES = ['Medication', 'Vaccines', 'Feed', 'Supplements', 'Others'];
export const MOCK_SKU_UOMS = ['Tablets', 'Capsules', 'Vials', 'Bags', 'Drums', 'Litres', 'Cartons'];

export const MOCK_SKUS: Sku[] = [
  {sku: 'PAR-500', name: 'Paracetamol 500mg', form: 'Tablets', category: 'Medication', uom: 'Tablets', total: 12000, available: 11000, reserved: 500, hold: 500, icon: 'pill', storage: 'Bay 04 - Shelf B'},
  {sku: 'AMO-250', name: 'Amoxicillin 250mg', form: 'Tablets', category: 'Medication', uom: 'Tablets', total: 8500, available: 8000, reserved: 300, hold: 200, icon: 'syringe', storage: 'Bay 04 - Shelf C'},
  {sku: 'OME-220', name: 'Omeprazole 20mg', form: 'Tablets', category: 'Medication', uom: 'Tablets', total: 6800, available: 6200, reserved: 400, hold: 200, icon: 'capsule', storage: 'Bay 04 - Shelf D'},
  {sku: 'VIT-C1000', name: 'Vitamin C 1000mg', form: 'Tablets', category: 'Supplements', uom: 'Tablets', total: 5000, available: 4500, reserved: 300, hold: 200, icon: 'vitamin', storage: 'Rack C02'},
  {sku: 'ENR-100', name: 'Enrofloxacin 10% Oral', form: 'Litres', category: 'Medication', uom: 'Litres', total: 1200, available: 1100, reserved: 60, hold: 40, icon: 'flask', storage: 'Cold Room 2'},
  {sku: 'NDV-1K', name: 'ND Lasota Vaccine', form: 'Vials', category: 'Vaccines', uom: 'Vials', total: 9600, available: 9000, reserved: 400, hold: 200, icon: 'syringe', storage: 'Cold Room 1 (2–8°C)'},
  {sku: 'IBD-1K', name: 'IBD Gumboro Vaccine', form: 'Vials', category: 'Vaccines', uom: 'Vials', total: 7400, available: 7000, reserved: 300, hold: 100, icon: 'syringe', storage: 'Cold Room 1 (2–8°C)'},
  {sku: 'MAR-1K', name: "Marek's HVT Vaccine", form: 'Vials', category: 'Vaccines', uom: 'Vials', total: 3100, available: 2900, reserved: 200, hold: 0, icon: 'syringe', storage: 'LN2 Dewar 02'},
  {sku: 'LF-050', name: 'Layer Feed 50kg', form: 'Bags', category: 'Feed', uom: 'Bags', total: 18000, available: 16200, reserved: 1200, hold: 600, icon: 'sack', storage: 'Pallet Bay A3'},
  {sku: 'BF-050', name: 'Broiler Finisher 50kg', form: 'Bags', category: 'Feed', uom: 'Bags', total: 21000, available: 18800, reserved: 1600, hold: 600, icon: 'sack', storage: 'Pallet Bay A5'},
  {sku: 'BS-040', name: 'Broiler Starter Crumble', form: 'Bags', category: 'Feed', uom: 'Bags', total: 13000, available: 11900, reserved: 700, hold: 400, icon: 'sack', storage: 'Pallet Bay A7'},
  {sku: 'BMP-020', name: 'Broiler Mineral Premix', form: 'Drums', category: 'Supplements', uom: 'Drums', total: 4200, available: 3800, reserved: 300, hold: 100, icon: 'vitamin', storage: 'Rack C04'},
  {sku: 'DCP-025', name: 'Dicalcium Phosphate', form: 'Bags', category: 'Supplements', uom: 'Bags', total: 7400, available: 6600, reserved: 500, hold: 300, icon: 'sack', storage: 'Rack C05'},
  {sku: 'TOX-B1', name: 'Toxin Binder Plus', form: 'Bags', category: 'Supplements', uom: 'Bags', total: 140, available: 90, reserved: 30, hold: 20, icon: 'vitamin', storage: 'Rack C01'},
  {sku: 'VIR-K5', name: 'Virkon-S Disinfectant 5kg', form: 'Drums', category: 'Others', uom: 'Drums', total: 3800, available: 3400, reserved: 200, hold: 200, icon: 'spray', storage: 'Bio-security Store'},
  {sku: 'LIT-FS', name: 'Foot-bath Litter Sanitiser', form: 'Bags', category: 'Others', uom: 'Bags', total: 0, available: 0, reserved: 0, hold: 0, icon: 'spray', storage: 'Bio-security Store'},
];

export const MOCK_BATCHES: Record<string, Batch[]> = {
  'PAR-500': [
    {batch: 'B24001', mfg: '2025-01-01', exp: '2027-01-01', total: 4000, available: 3800, reserved: 100, hold: 100},
    {batch: 'B24002', mfg: '2025-03-10', exp: '2027-03-10', total: 3500, available: 3300, reserved: 100, hold: 100},
    {batch: 'B24003', mfg: '2025-05-15', exp: '2027-05-15', total: 2500, available: 2200, reserved: 200, hold: 100},
    {batch: 'B24004', mfg: '2025-06-20', exp: '2027-06-20', total: 2000, available: 1700, reserved: 100, hold: 200},
  ],
};

export const MOCK_RESERVATIONS: Reservation[] = [
  {id: 'R1', sku: 'PAR-500', name: 'Paracetamol 500mg', form: 'Tablets', category: 'Medication', batch: 'B24001', qty: 500, so: 'SO-10234', customer: 'Apollo Med Distribution', icon: 'pill'},
  {id: 'R2', sku: 'AMO-250', name: 'Amoxicillin 250mg', form: 'Tablets', category: 'Medication', batch: 'A24011', qty: 300, so: 'SO-10256', customer: 'Kisan Health Network', icon: 'syringe'},
  {id: 'R3', sku: 'OME-220', name: 'Omeprazole 20mg', form: 'Tablets', category: 'Medication', batch: 'C24007', qty: 400, so: 'SO-10278', customer: 'Coastal Aqua Feeds Ltd.', icon: 'capsule'},
];
export const MOCK_ALLOCATION_POLICY = 'Reserved stock is held for its sales order for 72 hours. Release requires a manager and logs the reason against the SO.';

// ── Stock ledger: In-stock Management W4.01–W4.05 (quantities in packs) ─────
export const MOCK_STOCK_RECORDS: StockRecord[] = [
  {id: 'rec-1', product: 'Layer Feed 50 kg', sku: 'LF-050', brand: 'NutriFarm', vendor: 'ABC Feeds', category: 'Feed', warehouse: 'Mother Warehouse – Eluru', batch: 'LF-2608', bin: 'A-01-01', cn: 'CN-260801', mfg: '2026-08-12', expiry: '2027-01-15', receiptDate: '2026-08-20', onHand: 215, available: 160, reserved: 40, qcHold: 10, damaged: 0, quarantined: 5, minimum: 50, ownership: 'Vendor-owned (SOR)', quality: 'Partially held', uom: 'Packs', monthlyUse: 180},
  {id: 'rec-2', product: 'Layer Feed 50 kg', sku: 'LF-050', brand: 'NutriFarm', vendor: 'ABC Feeds', category: 'Feed', warehouse: 'Tanuku C&F', batch: 'LF-2609', bin: 'A-02-03', cn: 'CN-260914', mfg: '2026-09-05', expiry: '2027-03-20', receiptDate: '2026-09-12', onHand: 47, available: 25, reserved: 20, qcHold: 0, damaged: 2, quarantined: 0, minimum: 50, ownership: 'Vendor-owned (SOR)', quality: 'Released', uom: 'Packs', monthlyUse: 60},
  {id: 'rec-3', product: 'Mineral Mix 25 kg', sku: 'MM-025', brand: 'AgroLife', vendor: 'AgroLife Nutrition', category: 'Supplements', warehouse: 'Mother Warehouse – Eluru', batch: 'MM-2610', bin: 'B-01-02', cn: 'CN-261003', mfg: '2026-10-01', expiry: '2027-06-30', receiptDate: '2026-10-08', onHand: 300, available: 240, reserved: 60, qcHold: 0, damaged: 0, quarantined: 0, minimum: 50, ownership: 'FarmX-owned', quality: 'Released', uom: 'Packs', monthlyUse: 140},
  {id: 'rec-4', product: 'Mineral Mix 25 kg', sku: 'MM-025', brand: 'AgroLife', vendor: 'AgroLife Nutrition', category: 'Supplements', warehouse: 'Nuzvid C&F', batch: 'MM-2610', bin: 'B-02-01', cn: 'CN-261003', mfg: '2026-10-01', expiry: '2027-06-30', receiptDate: '2026-10-11', onHand: 90, available: 80, reserved: 10, qcHold: 0, damaged: 0, quarantined: 0, minimum: 50, ownership: 'FarmX-owned', quality: 'Released', uom: 'Packs', monthlyUse: 45},
  {id: 'rec-5', product: 'Vitamin Premix 10 kg', sku: 'VP-010', brand: 'VetCare', vendor: 'VetCare Pharma', category: 'Supplements', warehouse: 'Anaparthy C&F', batch: 'VP-2609', bin: 'C-01-02', cn: 'CN-260922', mfg: '2026-09-02', expiry: '2027-02-28', receiptDate: '2026-09-18', onHand: 20, available: 0, reserved: 15, qcHold: 0, damaged: 0, quarantined: 5, minimum: 50, ownership: 'Vendor-title (JIT)', quality: 'On hold', uom: 'Packs', monthlyUse: 70},
  {id: 'rec-6', product: 'Cattle Feed 50 kg', sku: 'CF-050', brand: 'NutriFarm', vendor: 'ABC Feeds', category: 'Feed', warehouse: 'Nuzvid C&F', batch: 'CF-2610', bin: 'A-03-01', cn: 'CN-261009', mfg: '2026-10-04', expiry: '2027-04-15', receiptDate: '2026-10-15', onHand: 215, available: 180, reserved: 35, qcHold: 0, damaged: 0, quarantined: 0, minimum: 50, ownership: 'Vendor-owned (SOR)', quality: 'Released', uom: 'Packs', monthlyUse: 120},
];

export const MOCK_ORDER_RESERVATIONS: OrderReservation[] = [
  {id: 'res-24', orderId: 'FX-10024', recordId: 'rec-1', product: 'Layer Feed 50 kg', warehouse: 'Mother Warehouse – Eluru', batch: 'LF-2608', bin: 'A-01-01', qty: 40, customer: 'Sai Ram Poultry, Eluru', state: 'Reserved', reservedOn: '2026-11-24'},
  {id: 'res-25', orderId: 'FX-10025', recordId: 'rec-2', product: 'Layer Feed 50 kg', warehouse: 'Tanuku C&F', batch: 'LF-2609', bin: 'A-02-03', qty: 20, customer: 'Godavari Layers, Tanuku', state: 'Reserved', reservedOn: '2026-11-24'},
  {id: 'res-26', orderId: 'FX-10026', recordId: 'rec-3', product: 'Mineral Mix 25 kg', warehouse: 'Mother Warehouse – Eluru', batch: 'MM-2610', bin: 'B-01-02', qty: 60, customer: 'Krishna Dairy Coop', state: 'Reserved', reservedOn: '2026-11-25'},
  {id: 'res-27', orderId: 'FX-10027', recordId: 'rec-4', product: 'Mineral Mix 25 kg', warehouse: 'Nuzvid C&F', batch: 'MM-2610', bin: 'B-02-01', qty: 10, customer: 'Nuzvid Agro Stores', state: 'Reserved', reservedOn: '2026-11-25'},
  {id: 'res-28', orderId: 'FX-10028', recordId: 'rec-5', product: 'Vitamin Premix 10 kg', warehouse: 'Anaparthy C&F', batch: 'VP-2609', bin: 'C-01-02', qty: 15, customer: 'Coastal Aqua Feeds', state: 'Reserved', reservedOn: '2026-11-26'},
  {id: 'res-29', orderId: 'FX-10029', recordId: 'rec-6', product: 'Cattle Feed 50 kg', warehouse: 'Nuzvid C&F', batch: 'CF-2610', bin: 'A-03-01', qty: 35, customer: 'Lakshmi Dairy Farm', state: 'Reserved', reservedOn: '2026-11-26'},
];

export const MOCK_STOCK_MOVEMENTS: StockMovement[] = [
  {id: 'mv-1', at: '2026-11-17 09:20', type: 'Receipt', recordId: 'rec-1', sku: 'LF-050', batch: 'LF-2608', product: 'Layer Feed 50 kg', warehouse: 'Mother Warehouse – Eluru', qty: 40, ref: 'CN-260801', by: 'Suresh B.'},
  {id: 'mv-2', at: '2026-11-17 10:15', type: 'Issue', recordId: 'rec-3', sku: 'MM-025', batch: 'MM-2610', product: 'Mineral Mix 25 kg', warehouse: 'Mother Warehouse – Eluru', qty: -20, ref: 'FX-10025', by: 'Picker 04'},
  {id: 'mv-3', at: '2026-11-16 15:10', type: 'Transfer out', recordId: 'rec-1', sku: 'LF-050', batch: 'LF-2609', product: 'Layer Feed 50 kg', warehouse: 'Mother Warehouse – Eluru', qty: -25, ref: 'TR-0041', by: 'Transfer desk'},
  {id: 'mv-4', at: '2026-11-16 17:45', type: 'Transfer in', recordId: 'rec-2', sku: 'LF-050', batch: 'LF-2609', product: 'Layer Feed 50 kg', warehouse: 'Tanuku C&F', qty: 25, ref: 'TR-0041', by: 'Tanuku desk'},
  {id: 'mv-5', at: '2026-11-15 11:05', type: 'Return', recordId: 'rec-5', sku: 'VP-010', batch: 'VP-2609', product: 'Vitamin Premix 10 kg', warehouse: 'Anaparthy C&F', qty: 5, ref: 'RT-0012', by: 'Anaparthy desk'},
  {id: 'mv-6', at: '2026-11-14 14:20', type: 'Adjustment', recordId: 'rec-2', sku: 'LF-050', batch: 'LF-2609', product: 'Layer Feed 50 kg', warehouse: 'Tanuku C&F', qty: -2, ref: 'ADJ-0019', by: 'Tanuku desk'},
];

/** COA test results per product (certificate of analysis). */
export const MOCK_COA: Record<string, {lab: string; certificate: string; tested: string; params: CoaParam[]}> = {
  'LF-050': {lab: 'NABL Feed Lab, Hyderabad', certificate: 'COA-LF-2608', tested: '2026-08-14', params: [
    {name: 'Moisture', spec: '≤ 11%', result: '10.4%', pass: true},
    {name: 'Crude protein', spec: '≥ 17%', result: '17.6%', pass: true},
    {name: 'Calcium', spec: '3.5 – 4.0%', result: '3.8%', pass: true},
    {name: 'Aflatoxin B1', spec: '≤ 20 ppb', result: '12 ppb', pass: true},
  ]},
  'MM-025': {lab: 'AgroLife QC Lab', certificate: 'COA-MM-2610', tested: '2026-10-02', params: [
    {name: 'Zinc', spec: '≥ 4,000 ppm', result: '4,180 ppm', pass: true},
    {name: 'Manganese', spec: '≥ 3,000 ppm', result: '3,240 ppm', pass: true},
    {name: 'Lead', spec: '≤ 10 ppm', result: '3 ppm', pass: true},
  ]},
  'VP-010': {lab: 'VetCare Analytical', certificate: 'COA-VP-2609', tested: '2026-09-03', params: [
    {name: 'Vitamin A', spec: '≥ 10 MIU/kg', result: '9.4 MIU/kg', pass: false},
    {name: 'Vitamin D3', spec: '≥ 2 MIU/kg', result: '2.3 MIU/kg', pass: true},
    {name: 'Moisture', spec: '≤ 8%', result: '6.1%', pass: true},
  ]},
  'CF-050': {lab: 'NABL Feed Lab, Hyderabad', certificate: 'COA-CF-2610', tested: '2026-10-05', params: [
    {name: 'Moisture', spec: '≤ 11%', result: '9.8%', pass: true},
    {name: 'Crude protein', spec: '≥ 20%', result: '21.2%', pass: true},
    {name: 'Aflatoxin B1', spec: '≤ 20 ppb', result: '8 ppb', pass: true},
  ]},
};

export const MOCK_STOCK_EXCEPTIONS: StockException[] = [
  {id: 'EX-1201', sku: 'PAR-500', product: 'Paracetamol 500mg', batch: 'B24001', type: 'Shortage', qty: 20, raisedOn: '2026-11-27', status: 'Open', note: 'Counted 480 against challan 500.'},
  {id: 'EX-1202', sku: 'AMO-250', product: 'Amoxicillin 250mg', batch: 'A24011', type: 'Damage', qty: 5, raisedOn: '2026-11-26', status: 'Open', note: 'Blister strips torn in two cartons.'},
  {id: 'EX-1203', sku: 'OME-220', product: 'Omeprazole 20mg', batch: 'O24007', type: 'Excess', qty: 10, raisedOn: '2026-11-25', status: 'Under Review', note: 'Vendor shipped 10 extra units.'},
  {id: 'EX-1204', sku: 'VIT-C1000', product: 'Vitamin C 1000mg', batch: 'V24009', type: 'Expiry Risk', qty: 200, raisedOn: '2026-11-24', status: 'Open', note: 'Below 60 days shelf life on 15 Dec.'},
  {id: 'EX-1205', sku: 'LF-050', product: 'Layer Feed 50 kg', batch: 'LF-2609', type: 'Shortage', qty: 6, raisedOn: '2026-11-24', status: 'Open', note: 'Cycle count short at Tanuku A-02-03.'},
  {id: 'EX-1206', sku: 'MM-025', product: 'Mineral Mix 25 kg', batch: 'MM-2610', type: 'Excess', qty: 4, raisedOn: '2026-11-23', status: 'Open', note: 'Found 4 untagged packs at B-01-02.'},
  {id: 'EX-1207', sku: 'VP-010', product: 'Vitamin Premix 10 kg', batch: 'VP-2609', type: 'Expiry Risk', qty: 20, raisedOn: '2026-11-22', status: 'Under Review', note: 'COA Vitamin A below spec; shelf life short.'},
  {id: 'EX-1208', sku: 'CF-050', product: 'Cattle Feed 50 kg', batch: 'CF-2610', type: 'Shortage', qty: 3, raisedOn: '2026-11-22', status: 'Open', note: 'Pick FX-10019 short-picked by 3.'},
  {id: 'EX-1209', sku: 'NDV-1K', product: 'ND Lasota Vaccine', batch: 'N24003', type: 'Damage', qty: 12, raisedOn: '2026-11-21', status: 'Open', note: 'Cold-chain excursion 9.2°C for 40 min.'},
  {id: 'EX-1210', sku: 'BMP-020', product: 'Broiler Mineral Premix', batch: 'B24020', type: 'Shortage', qty: 12, raisedOn: '2026-11-20', status: 'Open', note: 'Short 12 drums on DC-55102.'},
  {id: 'EX-1211', sku: 'DCP-025', product: 'Dicalcium Phosphate', batch: 'D24004', type: 'Excess', qty: 40, raisedOn: '2026-11-19', status: 'Open', note: 'Awaiting vendor credit note.'},
  {id: 'EX-1212', sku: 'BS-040', product: 'Broiler Starter Crumble', batch: 'B24012', type: 'Shortage', qty: 8, raisedOn: '2026-11-18', status: 'Under Review', note: 'Recount scheduled for Bay A7.'},
];

export const MOCK_EXCEPTION_INSIGHTS = [
  {id: 'damage', title: 'Physical Damage Bay', body: '5 units marked quarantined at Bay 04 inspection stage.', icon: 'warning', tone: 'red' as const},
  {id: 'expiry', title: 'Critical Expiry Run', body: 'Batch V24009 threshold drops below 60 days on 15 Dec.', icon: 'timer', tone: 'orange' as const},
  {id: 'coa', title: 'Auto COA Verification', body: '3 inbound items cleared with minor variance reports.', icon: 'clipboard', tone: 'blue' as const},
];
export const MOCK_EXCEPTION_RESOLUTIONS = ['Adjust stock to physical count', 'Write off (damaged / expired)', 'Return to vendor', 'Accept variance (vendor credit note)', 'Move to quarantine'];

/** Restock planning: demo target stock per warehouse × batch (packs). */
export const MOCK_RESTOCK_TARGET = 150;
export const MOCK_RESTOCK_NOTE = 'Suggested quantities are illustrative: target stock minus available stock. Review confirmed inbound and demand before approval.';
export const MOCK_OWNERSHIP_NOTE = 'Legal title and settlement triggers require client confirmation. Ownership is recorded per stock record.';
export const MOCK_MOVEMENT_NOTE = 'Historical sample transactions · not an opening-to-closing reconciliation';

// ── Order Fulfilment dashboard (KPI + status + warehouse performance view) ──
export const MOCK_FULFIL_KPIS = [
  {id: 'new', label: 'New Orders', value: '436', delta: '+12%', hint: 'vs yesterday', icon: 'receipt', tone: 'green' as const, href: '/orders?tab=New'},
  {id: 'pending', label: 'Pending Fulfilment', value: '212', delta: '+8%', hint: 'vs yesterday', icon: 'box', tone: 'amber' as const, href: '/orders?tab=Pending'},
  {id: 'ready', label: 'Ready to Dispatch', value: '168', delta: '+15%', hint: 'vs yesterday', icon: 'truck', tone: 'orange' as const, href: '/dispatch'},
  {id: 'delivered', label: 'Delivered Today', value: '1,024', delta: '+10%', hint: 'vs yesterday', icon: 'check', tone: 'green' as const, href: '/alerts/orders'},
  {id: 'rate', label: 'Fulfilment Rate', value: '96.8%', delta: '+2.1%', hint: 'vs last 7 days', icon: 'chart', tone: 'green' as const, href: '/dashboard/sla'},
];
/** Order status mix; slices add up to the total in the centre. */
export const MOCK_ORDER_STATUS_MIX = [
  {label: 'New Orders', value: 286, color: '#16a34a'},
  {label: 'Picking', value: 312, color: '#ea580c'},
  {label: 'Packing', value: 265, color: '#2563eb'},
  {label: 'Allocated / In Process', value: 200, color: '#f59e0b'},
  {label: 'Delivered', value: 777, color: '#0f8a5f'},
];
export const MOCK_WAREHOUSE_PERFORMANCE = [
  {name: 'Central Warehouse – Nagpur', type: 'Central', total: 820, fulfilled: 792, pending: 28, avgHrs: 6.2},
  {name: 'C&F – Indore', type: 'C&F', total: 320, fulfilled: 310, pending: 10, avgHrs: 6.8},
  {name: 'C&F – Bhopal', type: 'C&F', total: 274, fulfilled: 262, pending: 12, avgHrs: 7.1},
  {name: 'C&F – Jabalpur', type: 'C&F', total: 226, fulfilled: 214, pending: 12, avgHrs: 7.5},
];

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

// ── Stock Status Lifecycle (W4.11) ──────────────────────────────────────────
export const MOCK_STOCK_JOURNEY = ['Received', 'QC hold', 'Available', 'Reserved', 'Picked', 'Packed', 'Dispatched', 'Delivered'];
export const MOCK_SIDE_STATES = ['Quarantine', 'Damaged', 'Expired', 'In-transit', 'Returned'];
export const MOCK_LIFECYCLE_NOTE = 'All modules use one shared stock status. Changes require the correct event and authorized role.';
export const MOCK_PROPOSAL_NOTE = 'A proposed change requires approval in Admin & Governance.';
export const MOCK_STATUS_TRANSITIONS: StatusTransition[] = [
  {from: 'Received', to: 'QC hold', event: 'Receipt confirmed', role: 'System'},
  {from: 'QC hold', to: 'Available', event: 'Quality released', role: 'Authorized quality approver'},
  {from: 'Available', to: 'Reserved', event: 'Eligible order allocation', role: 'OMS / WMS'},
  {from: 'Reserved', to: 'Picked', event: 'Scan allocated stock', role: 'Picker'},
  {from: 'Picked', to: 'Packed', event: 'Packing verified', role: 'Packing operator'},
  {from: 'Packed', to: 'Dispatched', event: 'Dispatch checks passed', role: 'Supervisor'},
  {from: 'Dispatched', to: 'Delivered', event: 'Proof of delivery recorded', role: 'Delivery team'},
  {from: 'Available', to: 'Quarantine', event: 'Quality issue', role: 'Quality team'},
  {from: 'Available', to: 'Damaged', event: 'Damage recorded', role: 'Authorized role'},
  {from: 'Available', to: 'Expired', event: 'Expiry reached', role: 'System'},
  {from: 'Available', to: 'In-transit', event: 'Approved transfer scan-out', role: 'Supervisor'},
  {from: 'In-transit', to: 'QC hold', event: 'Destination receipt', role: 'Receiving operator'},
  {from: 'Delivered', to: 'Returned', event: 'Approved return received', role: 'Returns team'},
  {from: 'Returned', to: 'Quarantine', event: 'Return inspection hold', role: 'Quality team'},
];
