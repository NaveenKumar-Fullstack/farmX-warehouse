/** Figma "Dispatch & Delivery" execution screens demo data: 07.12 Scan-out, 07.13 Outward Gate Pass, 07.14 Live Tracking, Proof of Delivery. */

/* ---------------- 07.12 Scan-out & Vehicle Handover ---------------- */

export const SCAN_BATCH = {
  id: 'DIS-2026-1187',
  title: 'Broiler Feed – AP East Circle',
  product: 'Broiler Feed – Layer Feed 50kg',
  sku: 'BF-501',
  vehicle: 'AP 39 TX 4821',
  driver: 'R. Kumar',
  driverId: 'DRV-1042',
  destinations: '6 locations',
  circle: 'AP East Circle',
  target: '29 Nov 2026',
  packages: 1245,
  weight: '56.20 MT',
};

/** Package barcodes run BF50-00097029 … BF50-00098273 (1,245 bags). */
export const SCAN_FIRST_SERIAL = 97029;
export const SCAN_CODE_PREFIX = 'BF50-';
export const packageCode = (serial: number) => `${SCAN_CODE_PREFIX}${String(serial).padStart(8, '0')}`;

export const LOAD_CHECKS = ['Vehicle is clean, dry, and fit for load', 'Loaded packages match pick list', 'Dispatch documents are available (Invoice, E-way Bill, etc.)'];
export const HANDOVER_CHECKS = [
  'All packages scanned and verified (1,245 bags)',
  'Vehicle sealed with recorded seal number',
  'Dispatch documents handed over to driver (Invoice, E-way Bill, Route Sheet)',
  'Driver briefed on route, delivery points, and contact protocol',
  'Vehicle is ready for outward movement',
];

export interface ScanDraft {
  /** Serials not yet scanned (empty = 100%). */
  missing: number[];
  /** Scan log shown in the results table, oldest first. */
  log: number[];
  loadChecks: boolean[];
  handoverChecks: boolean[];
  seal: string;
  savedAt?: string;
}
export const MOCK_SCAN_DRAFT: ScanDraft = {
  missing: [],
  log: [98271, 98272, 98273],
  loadChecks: [true, true, true],
  handoverChecks: [true, true, true, true, true],
  seal: 'SL-7845632',
};

/* ---------------- 07.13 Outward Gate Pass ---------------- */

export const GATE_PASS = {
  no: 'GP-2026-1187',
  batch: 'DIS-2026-1187',
  date: '29 Nov 2026, 10:24 AM',
  from: 'Mother WH – Eluru',
  vehicle: {no: 'AP 39 TX 8045', type: 'Closed Container (32 FT)', capacity: '20.0 MT', transporter: 'AgriLogix Logistics'},
  driver: {name: 'R. Prasad', mobile: '+91 98765 43210', license: 'DL/AP/2019/004567', idProof: 'Aadhaar • XXXX 8421'},
  notes: 'Vehicle inspected, load verified and sealed. Outbound clearance subject to final gate verification and document validation.',
};
export const GATE_ITEMS = [
  {sku: 'BF-501', emoji: '🌾', desc: 'Broiler Feed – Layer Feed 50kg', packing: 'Bags (50kg)', qty: 1200, weight: 54.0},
  {sku: 'MM-210', emoji: '🧂', desc: 'Mineral Premix', packing: 'Bags (50kg)', qty: 45, weight: 2.2},
];
export const GATE_DOCS = [
  {name: 'Tax Invoice', file: 'INV-2026-4487.pdf', size: '328 KB'},
  {name: 'Delivery Challan', file: 'CH-2026-1187.pdf', size: '221 KB'},
  {name: 'E-Way Bill', file: 'EWB-327894560.pdf', size: '412 KB'},
  {name: 'Transporter Documents', file: 'TRANS-APL-2026.pdf', size: '540 KB'},
];
export const GATE_CHECKS = ['Vehicle & Driver Verified', 'Documents Validated', 'Seal Number Cross-checked', 'Outbound Gate Cleared'];
export const MOCK_GATE_CHECKS = [true, true, false, false];

/* ---------------- 07.14 Live Delivery Tracking ---------------- */

export const TRACK = {
  batch: 'DIS-2026-1187',
  title: 'Broiler Feed – AP East Circle',
  vehicle: 'AP-39-TN-4729',
  driver: 'Ramesh K.',
  driverPhone: '+919876543210',
  packages: '1,245 bags',
  weight: '56.20 MT',
  stops: 6,
  finalEta: '29 Nov, 20:36',
  eta: {final: '29 Nov, 20:36', nextStop: 'Stop 5', nextEta: '19:50', nextIn: '18 min', remaining: '1 hr 04 min', progress: 76, status: 'On Time'},
  current: {stop: 4, name: 'Sri Lakshmi Feeds', place: 'Bhimavaram, AP', window: '18:20 – 19:10', since: '18:27', sinceFor: '12 min', expected: '19:15'},
  insights: {routePct: 76, distance: '312.6 km', finalStop: '1 hr 04m', speed: 62},
};
export const TRACK_TIMELINE = [
  {label: 'Dispatched from WH (Eluru)', time: '15:02', state: 'done'},
  {label: 'En Route – Stop 1 (Tadepalligudem)', time: '15:48', state: 'done'},
  {label: 'Delivered – Stop 1', time: '16:10', state: 'done'},
  {label: 'Delivered – Stop 2 (Nidadavole)', time: '16:52', state: 'done'},
  {label: 'Delivered – Stop 3 (Tanuku)', time: '17:36', state: 'done'},
  {label: 'At Stop 4 – Sri Lakshmi Feeds', time: '18:27', state: 'current'},
  {label: 'Next – Stop 5 (Akividu)', time: 'ETA 19:50', state: 'next'},
  {label: 'Final – Stop 6 (Bhimavaram)', time: 'ETA 20:36', state: 'next'},
] as const;
export const TRACK_STOPS = ['Completed', 'Completed', 'Completed', 'In Progress', 'Pending', 'Pending'] as const;
export const TRACK_ALERTS = [
  {title: 'Delivery Delay Risk – Stop 5', body: 'Traffic congestion ahead (est. +12 min).', tag: 'Attention', time: '18:20', kind: 'delay', active: true},
  {title: 'Temperature Spike (26.8°C)', body: 'Above set range (≤ 28°C) for 8 min at 17:42. Now stable.', tag: 'Monitor', time: '17:50', kind: 'temp', active: true},
  {title: 'Unscheduled Halt – NH 216', body: 'Vehicle halted for 6 min near Undi. Driver confirmed tea break.', tag: 'Resolved', time: '17:05', kind: 'halt', active: false},
  {title: 'Route Deviation – Tanuku Bypass', body: 'Took bypass to avoid market traffic; +1.4 km. Approved by control.', tag: 'Resolved', time: '16:31', kind: 'route', active: false},
] as const;
/** Speed (km/h) every 5 min over the last 2 hours, 16:30 → 18:30. */
export const TRACK_SPEED = [38, 40, 44, 46, 48, 52, 58, 62, 64, 60, 55, 50, 49, 52, 58, 64, 66, 61, 52, 47, 50, 56, 60, 62, 62];

/* ---------------- Proof of Delivery ---------------- */

export const POD_OTP = '8462';
export const POD = {
  order: 'FX-ORD-78421',
  dispatch: 'FX-DSP-1029',
  route: 'AP-18',
  date: '27 Nov 2026',
  city: 'Vijayawada, AP',
  type: 'Bulk',
  kpis: {
    delivered: {value: 536, delta: '+8.5%'},
    pod: {value: 522, rate: 97.4},
    exceptions: {value: 14, delta: '+2.1%'},
    rating: {value: 4.8, from: 512},
  },
  receiver: {customer: 'Sri Lakshmi Agri Traders', name: 'Ramesh Babu', contact: '+91 98765 43210', address: 'Door No. 12-4-56, Main Road, Vijayawada – 520010, AP'},
  summary: {deliveredAt: '27 Nov 2026, 02:17 PM', receivedBy: 'Ramesh Babu', crates: '12 Crates', rejected: '0 Items'},
  otpVerifiedAt: '02:17 PM',
  notes: 'Delivery completed on time. All items received in good condition. 12 empty crates returned.',
  payment: {orderValue: 1296000, paid: 1296000},
};
export const POD_ITEMS = [
  {name: 'NPK 20-20-20 (50 kg)', sku: 'NPK-2020-50', ordered: 6000, delivered: 6000},
  {name: 'Urea (45 kg)', sku: 'UREA-45', ordered: 4800, delivered: 4800},
  {name: 'DAP (50 kg)', sku: 'DAP-50', ordered: 2160, delivered: 2160},
];
export const POD_TIMELINE = [
  {label: 'Out for Delivery', time: 'Today, 09:02 AM'},
  {label: 'Reached Customer Location', time: 'Today, 01:36 PM'},
  {label: 'Delivery Unloading', time: 'Today, 01:52 PM'},
  {label: 'POD Captured & Verified', time: 'Today, 02:17 PM'},
];
export const POD_CHECKS = ['All items delivered as per order', 'Packaging intact & in good condition', 'No visible damage', 'Quantity verified with receiver', 'Unloading completed safely'];
export const POD_ISSUES = ['Short Delivery', 'Damage', 'Other'];
export const POD_PHOTOS = ['/Forklift with Pallets (1).png', '/Forklift with Pallets (2).png', '/Forklift with Pallets (3).png'];
export const POD_HERO = '/Forklift with Pallets.png';
