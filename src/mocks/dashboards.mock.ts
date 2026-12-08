/**
 * Mock data for the dashboard screens added from the Figma set:
 * "01 · Warehouse Command Center" (reconciliation), the two top-nav
 * "Warehouse Dashboard" variants and the "No Warehouse Activity Today" rule.
 * Read only through src/repositories/dashboard.repository.ts.
 */
import type {StatusTone} from '@/constants/theme';

// ── 01 · Warehouse Command Center (physical vs accounting) ──────────────────
export interface ReconciliationData {
  warehouse: string;
  kpis: {id: string; label: string; value: string; hint: string; icon?: string; tone?: StatusTone}[];
  movement: {label: string; value: string}[];
  reconciliation: {label: string; value: string}[];
  velocity: {label: string; value: string}[];
  actions: {label: string; value: string; href: string}[];
  variance: number;
}

/** Figures for Mother WH – Eluru; other nodes are scaled by their stock share. */
export const MOCK_RECONCILIATION_BASE = {
  physical: 248320,
  accounting: 248120,
  valueCr: 3.86,
  movement: [
    {label: 'Seeds / Fertilizers', inbound: 94600, outbound: 70220},
    {label: 'Crop protection / Equipment', inbound: 54100, outbound: 29400},
  ],
  velocity: [
    {label: 'Fast moving', value: '86 SKUs'},
    {label: 'Moderate', value: '134 SKUs'},
    {label: 'Slow moving / Dead', value: '42 / 16 SKUs'},
  ],
  actions: [
    {label: 'Replenishment requests', value: '12 pending', href: '/in-stock/restock'},
    {label: 'Near expiry batches', value: '18 batches', href: '/alerts?tab=expiry'},
  ],
};

export const MOCK_RECON_SHORTCUTS = [
  {label: 'Stock dashboard', href: '/dashboard/stock'},
  {label: 'All warehouses', href: '/dashboard/stock'},
  {label: 'Order summary', href: '/dashboard/orders'},
  {label: 'Role home', href: '/dashboard/role'},
  {label: 'Alerts', href: '/alerts'},
] as const;

export const MOCK_DAY_OPTIONS = [
  {id: 'today', label: 'Today'},
  {id: 'yesterday', label: 'Yesterday'},
  {id: 'week', label: 'Last 7 days'},
] as const;
export type DayId = (typeof MOCK_DAY_OPTIONS)[number]['id'];

// ── Warehouse Dashboard: shipment variant ───────────────────────────────────
export interface Truck {
  id: string;
  dock: string;
  eta: string;
  container: string;
  type: string;
  status: 'Loaded' | 'Loading' | 'Inbound' | 'Unloading';
  scheduled: string;
  driver: {name: string; phone: string; initials: string};
  route: {stops: string[]; progress: number};
}

export const MOCK_TRUCKS: Truck[] = [
  {id: 'FX-318', dock: 'B3', eta: '4:30 PM', container: 'FXMU 847392', type: '40ft Container', status: 'Loaded', scheduled: 'Today, 4:30 PM', driver: {name: 'Ethan Carter', phone: '+91 98480 11223', initials: 'EC'}, route: {stops: ['WH-01', 'City Hub', 'FarmX DC'], progress: 50}},
  {id: 'FX-319', dock: 'A1', eta: '5:10 PM', container: 'FXMU 847410', type: '20ft Container', status: 'Loading', scheduled: 'Today, 5:10 PM', driver: {name: 'Ravi Teja', phone: '+91 98665 40211', initials: 'RT'}, route: {stops: ['WH-01', 'Tanuku C&F', 'Delta Hub'], progress: 15}},
  {id: 'FX-320', dock: 'B2', eta: '6:15 PM', container: 'FXMU 847455', type: '40ft Reefer', status: 'Loading', scheduled: 'Today, 6:15 PM', driver: {name: 'Arjun Rao', phone: '+91 99087 22310', initials: 'AR'}, route: {stops: ['WH-01', 'Gannavaram', 'Cold Hub'], progress: 5}},
  {id: 'FX-321', dock: 'Inbound', eta: '6:40 PM', container: 'FXMU 847502', type: '40ft Container', status: 'Inbound', scheduled: 'Today, 6:40 PM', driver: {name: 'Kiran Kumar', phone: '+91 90000 51122', initials: 'KK'}, route: {stops: ['Vendor DC', 'City Hub', 'WH-01'], progress: 70}},
  {id: 'FX-322', dock: 'A3', eta: '7:20 PM', container: 'FXMU 847530', type: '20ft Container', status: 'Unloading', scheduled: 'Today, 7:20 PM', driver: {name: 'Srinivas P', phone: '+91 91234 88001', initials: 'SP'}, route: {stops: ['Nuzvid C&F', 'City Hub', 'WH-01'], progress: 90}},
];

export const MOCK_DOCKS = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'B4'];

export const MOCK_LOAD_BALANCE = {inbound: 129126, outbound: 119194};

export const MOCK_STOCK_BY_BRAND = [
  {label: 'FarmX', value: 42, color: '#FF5A1F'},
  {label: 'AgroMax', value: 24, color: '#FF8A4C'},
  {label: 'GreenField', value: 18, color: '#FFC49B'},
  {label: 'CropPlus', value: 10, color: '#D9DCE1'},
  {label: 'Others', value: 6, color: '#A7ADB7'},
];
export const MOCK_BRAND_TOTAL = '248.3K';

export const MOCK_ROUTE = {status: 'Optimized Route', distance: '286 km', duration: '4h 12m', saving: '-18% time vs. default'};

export const MOCK_SHIPMENT_KPIS = [
  {id: 'pallets', label: 'Pallets in Warehouse', value: '18,420', delta: '+3.1%', tone: 'green' as StatusTone, icon: 'layers'},
  {id: 'containers', label: 'Containers On-site', value: '64', delta: '+6.7%', tone: 'green' as StatusTone, icon: 'barcode'},
  {id: 'active', label: 'Active Shipments', value: '12', delta: '0%', tone: 'grey' as StatusTone, icon: 'cube'},
];

// ── Warehouse Dashboard: smart-warehouse variant ────────────────────────────
export const MOCK_SMART_KPIS = [
  {id: 'total', label: 'Total Stock', value: '248,320', delta: '+4.2%', up: true, icon: 'cube', href: '/dashboard/stock'},
  {id: 'process', label: 'Orders in Process', value: '1,286', delta: '+8.6%', up: true, icon: 'cart', href: '/dashboard/orders'},
  {id: 'receiving', label: 'Receiving Pending', value: '324', delta: '-12.4%', up: false, icon: 'cube', href: '/receiving'},
  {id: 'dispatch', label: 'Dispatch Ready', value: '842', delta: '+6.9%', up: true, icon: 'truck', href: '/dispatch'},
  {id: 'efficiency', label: 'Warehouse Efficiency', value: '93%', delta: '+2.8pp', up: true, icon: 'settings', href: '/dashboard/sla'},
];

export const MOCK_CAPACITY = {total: 1200, used: 912};

export const MOCK_INVENTORY_OVERVIEW = {
  category: [
    {label: 'Seeds', value: 34, icon: 'layers'},
    {label: 'Fertilizers', value: 28, icon: 'cube'},
    {label: 'Crop Care', value: 18, icon: 'badge'},
    {label: 'Equipment', value: 12, icon: 'truck'},
    {label: 'Others', value: 8, icon: 'spray'},
  ],
  brand: [
    {label: 'FarmX', value: 42, icon: 'badge'},
    {label: 'AgroMax', value: 24, icon: 'badge'},
    {label: 'GreenField', value: 18, icon: 'badge'},
    {label: 'CropPlus', value: 10, icon: 'badge'},
    {label: 'Others', value: 6, icon: 'badge'},
  ],
  warehouse: [
    {label: 'Mother WH', value: 38, icon: 'gridFill'},
    {label: 'Tanuku C&F', value: 15, icon: 'gridFill'},
    {label: 'Nuzvid C&F', value: 14, icon: 'gridFill'},
    {label: 'Anaparthy C&F', value: 12, icon: 'gridFill'},
    {label: 'Others', value: 21, icon: 'gridFill'},
  ],
};

export const MOCK_FULFILMENT_ACTIVITY = [
  {label: 'Mon', value: 440},
  {label: 'Tue', value: 560},
  {label: 'Wed', value: 830},
  {label: 'Thu', value: 690},
  {label: 'Fri', value: 1286},
  {label: 'Sat', value: 940},
  {label: 'Sun', value: 1230},
];

/** Product images are not in public/ yet: `tone` colours the product illustration. */
export const MOCK_TOP_MOVEMENT = [
  {sku: 'SEED-MZ-0912', name: 'Hybrid Maize Seeds', units: 12480, delta: '+18%', tone: '#EAB308'},
  {sku: 'FERT-NPK-191919', name: 'NPK Fertilizer (19:19:19)', units: 8920, delta: '+12%', tone: '#A16207'},
  {sku: 'CC-PST-0320', name: 'Pesticide (Crop Care)', units: 6320, delta: '+9%', tone: '#16A34A'},
];

export const MOCK_SMART_FOOTER = [
  {id: 'active', label: 'Active Orders', value: '1,286', delta: '+8.6%', up: true, icon: 'clipboard', href: '/alerts/orders'},
  {id: 'transit', label: 'In Transit', value: '842', delta: '+6.9%', up: true, icon: 'truck', href: '/dispatch'},
  {id: 'returns', label: 'Returns', value: '42', delta: '-4.5%', up: false, icon: 'swap', href: '/returns'},
  {id: 'alerts', label: 'Alerts', value: '6', icon: 'warning', href: '/alerts', danger: true},
];

export const MOCK_REFILL_ALERT = {skus: 12};

// ── "No Warehouse Activity Today" ────────────────────────────────────────────
/** Nodes with no gate, stock or order movement today (Figma: Mother WH - Eluru). */
export const MOCK_IDLE_TODAY: string[] = ['mother'];

export const MOCK_DATE_PRESETS = [
  {id: 'month', label: '01 Nov 2026 – 27 Nov 2026'},
  {id: 'today', label: 'Today, 27 Nov 2026'},
  {id: 'week', label: '21 Nov 2026 – 27 Nov 2026'},
  {id: 'last-month', label: '01 Oct 2026 – 31 Oct 2026'},
] as const;
export type RangeId = (typeof MOCK_DATE_PRESETS)[number]['id'];
