/**
 * Figures for the Dashboard module (Figma "Warehouse Dashboard" set):
 * Overview, Real-time Stock, Order Status, SLA & Performance, Alerts & My Tasks
 * and My Team Dashboard. All data is illustrative sample data.
 */
import type {StatusTone} from '@/types';

export type Tone = StatusTone;

// ── Overview ────────────────────────────────────────────────────────────────
export const MOCK_OV_KPIS = [
  {id: 'physical', label: 'Physical Stock', value: '2,967', unit: 'units', hint: 'counted locations', delta: '+4.2%', icon: 'archive', tone: 'orange' as Tone, href: '/dashboard/stock'},
  {id: 'accounting', label: 'Accounting Stock', value: '2,957', unit: 'units', hint: 'GRN & documents', icon: 'check', tone: 'blue' as Tone, href: '/dashboard/stock'},
  {id: 'variance', label: 'Variance', value: '10', unit: 'units', hint: 'review required', icon: 'lock', tone: 'grey' as Tone, href: '/dashboard/reconciliation'},
  {id: 'erp', label: 'ERP Order', value: '4', unit: 'units', hint: 'Sample orders · synced', icon: 'cart', tone: 'orange' as Tone, href: '/dashboard/order-status'},
];

export const MOCK_OV_RECON = {
  rows: [
    {label: 'Physical Stock', value: '2,967'},
    {label: 'Accounting Stock', value: '2,957'},
    {label: 'Difference', value: '10 units'},
    {label: 'EOD status', value: 'Pending'},
  ],
};

export const MOCK_OV_OPERATIONS = {
  role: 'Warehouse Manager',
  console: 'Operations Console',
  stats: [
    {label: 'Assigned', value: '1'},
    {label: 'Pick / Pack', value: '1 / 1'},
    {label: 'Dispatch', value: '1'},
  ],
  flow: [
    {label: 'Inbound', done: true},
    {label: 'Fulfilment', done: false},
    {label: 'Dispatch', done: false},
  ],
};

export const MOCK_OV_CAPACITY = {pct: 76, used: 912, total: 1200};

export const MOCK_OV_STOCK_BY = {
  category: [
    {label: 'Seeds', pct: 34},
    {label: 'Fertilizers', pct: 28},
    {label: 'Crop Care', pct: 18},
    {label: 'Equipment', pct: 12},
    {label: 'Others', pct: 8},
  ],
  brand: [
    {label: 'AgroMax', pct: 39},
    {label: 'Godavari', pct: 25},
    {label: 'CropPlus', pct: 18},
    {label: 'Greenfield', pct: 12},
    {label: 'Other', pct: 6},
  ],
};

export const MOCK_OV_ALERTS = [
  {text: 'Gate blocked — Truck MH-12', time: '2m ago', tone: 'red' as Tone},
  {text: 'Cold chain temp high (8.5°C)', time: '5m ago', tone: 'amber' as Tone},
  {text: 'Cycle count due — Rack A-07', time: '10m ago', tone: 'sky' as Tone},
  {text: 'Task due — Rack A-07', time: '10m ago', tone: 'orange' as Tone},
];

export const MOCK_OV_QUICK = [
  {title: 'Inventory', sub: 'Stock lists & reconciliation', href: '/dashboard/stock'},
  {title: 'ERP Orders', sub: 'Allocation → Dispatch', href: '/dashboard/order-status'},
  {title: 'SOR / Purchase', sub: 'Consignments & ageing', href: '/dashboard/ownership'},
  {title: 'Performance', sub: 'SLA & KPIs', href: '/dashboard/sla'},
];

export const MOCK_OV_MANIFEST = {
  bays: 'Docks 1, 4, 7 Free',
  rows: [
    {vehicle: 'AP 39 TB 4920', vendor: 'Godrej Agrovet Ltd', material: 'Feed 50kg Bags', dot: 'blue' as Tone, qty: '420 Bags', stage: 'Weighbridge 1', stageTone: 'blue' as Tone, action: 'Inspect', primary: false},
    {vehicle: 'TS 08 UB 1184', vendor: 'Hester Biosciences', material: 'Cold Chain Vaccines', dot: 'orange' as Tone, qty: '1,200 Vials', stage: 'Bay 3 Unloading', stageTone: 'orange' as Tone, action: 'Verify Temp', primary: true},
    {vehicle: 'MH 12 QR 9901', vendor: 'Bayer Crop Science', material: 'Crop Protection 1L', dot: 'grey' as Tone, qty: '3,000 Pcs', stage: 'Gate Queued', stageTone: 'blue' as Tone, action: 'Call Forward', primary: false},
  ],
};

// ── Real-time Stock ─────────────────────────────────────────────────────────
export const MOCK_RT_MOVEMENT = [
  {label: 'Mon', a: 62, b: 46},
  {label: 'Tue', a: 76, b: 56},
  {label: 'Wed', a: 64, b: 48},
  {label: 'Thu', a: 86, b: 64},
  {label: 'Fri', a: 88, b: 66},
  {label: 'Sat', a: 100, b: 74},
  {label: 'Sun', a: 112, b: 82},
];

export const MOCK_RT_CATEGORY = [
  {label: 'Vaccines', pct: 21},
  {label: 'Medicines', pct: 25},
  {label: 'Feed', pct: 34},
  {label: 'Equipment', pct: 20},
];

export type StockStatus = 'Low Stock' | 'Fast Moving' | 'Moderate' | 'Slow Moving' | 'Dead Stock' | 'Near Expiry';
export const STOCK_STATUS_TONE: Record<StockStatus, Tone> = {
  'Low Stock': 'orange',
  'Fast Moving': 'green',
  Moderate: 'amber',
  'Slow Moving': 'amber',
  'Dead Stock': 'red',
  'Near Expiry': 'red',
};

export interface LiveStockRow {
  sku: string;
  name: string;
  category: string;
  brand: string;
  warehouse: string;
  pallet: string;
  physical: number;
  accounting: number;
  days: number;
  status: StockStatus;
}

export const MOCK_RT_INVENTORY: LiveStockRow[] = [
  {sku: 'LF-050', name: 'Layer Feed 50 kg', category: 'Feeds', brand: 'NutriCare', warehouse: 'Tanuku C&F', pallet: 'A1-02', physical: 28, accounting: 28, days: 5, status: 'Low Stock'},
  {sku: 'IBD-VAC', name: 'IBD Vaccine', category: 'Veterinary', brand: 'BioMed', warehouse: 'Mother WH – Eluru', pallet: 'Cold-B2', physical: 14, accounting: 14, days: 3, status: 'Low Stock'},
  {sku: 'LF-025', name: 'Layer Feed 25 kg', category: 'Feeds', brand: 'NutriCare', warehouse: 'Mother WH – Eluru', pallet: 'A1-06', physical: 820, accounting: 820, days: 12, status: 'Fast Moving'},
  {sku: 'VIT-PMX', name: 'Vitamin Premix', category: 'Veterinary', brand: 'NutriCare', warehouse: 'Nuzvid C&F', pallet: 'C1-04', physical: 240, accounting: 230, days: 31, status: 'Moderate'},
  {sku: 'HAK-011', name: 'Hose Adapter Kit', category: 'Equipment', brand: 'AgroMax', warehouse: 'Mother WH – Eluru', pallet: 'E2-11', physical: 75, accounting: 75, days: 98, status: 'Slow Moving'},
  {sku: 'LIC-004', name: 'Legacy Irrigation Clip', category: 'Equipment', brand: 'CropPlus', warehouse: 'Anaparthy C&F', pallet: 'E2-04', physical: 120, accounting: 120, days: 210, status: 'Dead Stock'},
  {sku: 'PV-100', name: 'Poultry Vaccine PV-100', category: 'Veterinary', brand: 'BioMed', warehouse: 'Mother WH – Eluru', pallet: 'Cold-B3', physical: 420, accounting: 420, days: 72, status: 'Near Expiry'},
  {sku: 'PMM-203', name: 'Poultry Mineral Mix', category: 'Feeds', brand: 'CropPlus', warehouse: 'Tanuku C&F', pallet: 'B2-03', physical: 1250, accounting: 1250, days: 18, status: 'Fast Moving'},
];

// ── Order Status ────────────────────────────────────────────────────────────
export const MOCK_OS_KPIS = [
  {id: 'new', label: 'New Orders', value: '128', icon: 'clipboard', color: 'ink'},
  {id: 'picking', label: 'Picking', value: '67', icon: 'packageCheck', color: 'maroon'},
  {id: 'packing', label: 'Packing', value: '54', icon: 'check', color: 'ink'},
  {id: 'dispatch', label: 'Dispatch', value: '39', icon: 'truck', color: 'blue'},
] as const;

export const MOCK_OS_ORDERS = [
  {id: 'ORD-78492', tag: 'Priority', customer: 'Sri Lakshmi Poultry', pin: '534001', payment: 'Prepaid', warehouse: 'Eluru C&F', stage: 'Picking', tone: 'orange' as Tone},
  {id: 'ORD-78487', tag: 'High value', customer: 'GreenField Traders', pin: '534201', payment: 'Prepaid', warehouse: 'Tanuku C&F', stage: 'Packing', tone: 'blue' as Tone},
  {id: 'ORD-78481', tag: 'Regular', customer: 'AgroMart India', pin: '522001', payment: 'Prepaid', warehouse: 'Mother WH', stage: 'Allocated', tone: 'blue' as Tone},
  {id: 'ORD-78475', tag: 'Regular', customer: 'Kisan Mart', pin: '534001', payment: 'Prepaid', warehouse: 'Eluru C&F', stage: 'Dispatch ready', tone: 'green' as Tone},
];

// ── SLA & Performance ───────────────────────────────────────────────────────
export const MOCK_SLA_KPIS = [
  {id: 'ontime', label: 'On-time Fulfilment', value: '98%', hint: 'Live sample', icon: 'clipboard', color: 'ink'},
  {id: 'accuracy', label: 'Order Accuracy', value: '99%', hint: 'Acurate', icon: 'packageCheck', color: 'maroon'},
  {id: 'dock', label: 'Dock-to-Stock', value: '3.4h', hint: 'Hours', icon: 'check', color: 'ink'},
  {id: 'cnf', label: 'CNF Efficiency', value: '93%', hint: 'Efficient', icon: 'truck', color: 'blue'},
] as const;

/** Pairs of bars (orange = warehouse / C&F throughput, green = delivery SLA); 6 pairs = 12 bars. */
export const MOCK_SLA_PERF: Record<'7d' | '30d' | '90d', {a: number; b: number}[]> = {
  '7d': [{a: 90, b: 70}, {a: 84, b: 62}, {a: 96, b: 74}, {a: 78, b: 60}, {a: 88, b: 72}, {a: 92, b: 64}],
  '30d': [{a: 98, b: 66}, {a: 98, b: 66}, {a: 98, b: 66}, {a: 80, b: 66}, {a: 80, b: 66}, {a: 80, b: 66}],
  '90d': [{a: 94, b: 68}, {a: 88, b: 64}, {a: 92, b: 70}, {a: 85, b: 62}, {a: 90, b: 66}, {a: 96, b: 72}],
};

export const MOCK_SLA_SKUS = [
  {id: 'lasota', label: 'ND LaSota Vaccine'},
  {id: 'layer', label: 'Layer Feed 50 kg'},
  {id: 'ibd', label: 'IBD Vaccine'},
] as const;

export const MOCK_SLA_FORECAST: Record<string, {label: StockStatus; count: number}[]> = {
  lasota: [
    {label: 'Low Stock', count: 18},
    {label: 'Fast Moving', count: 45},
    {label: 'Moderate', count: 31},
    {label: 'Slow Moving', count: 12},
    {label: 'Dead Stock', count: 6},
  ],
  layer: [
    {label: 'Low Stock', count: 9},
    {label: 'Fast Moving', count: 52},
    {label: 'Moderate', count: 27},
    {label: 'Slow Moving', count: 8},
    {label: 'Dead Stock', count: 3},
  ],
  ibd: [
    {label: 'Low Stock', count: 14},
    {label: 'Fast Moving', count: 38},
    {label: 'Moderate', count: 22},
    {label: 'Slow Moving', count: 15},
    {label: 'Dead Stock', count: 4},
  ],
};

export const MOCK_SLA_COMPARE = [
  {location: 'Mother WH', ontime: '95%', accuracy: '99.3%', cold: '98.7%', review: 'On time'},
  {location: 'Tanuku C&F', ontime: '91%', accuracy: '98.6%', cold: '97.2%', review: 'Review'},
  {location: 'Eluru C&F', ontime: '94%', accuracy: '99.2%', cold: '99.4%', review: 'On time'},
];

// ── Alerts & My Tasks ───────────────────────────────────────────────────────
export const MOCK_AC_STATS = [
  {id: 'alerts', label: 'Active Alerts', value: '6', hint: '2 critical', tab: 'alerts'},
  {id: 'tasks', label: 'Assigned Tasks', value: '3', hint: 'Your operational queue', tab: 'my'},
  {id: 'approvals', label: 'Pending Approvals', value: '2', hint: 'Role restricted', tab: 'approvals'},
  {id: 'notifications', label: 'Notifications', value: '4', hint: '3 new', tab: 'alerts'},
] as const;

export type Severity = 'Critical' | 'High' | 'Medium';
export const SEVERITY_TONE: Record<Severity, Tone> = {Critical: 'red', High: 'red', Medium: 'blue'};

export const MOCK_AC_ACTIONS = [
  {id: 'COLD-017', severity: 'Critical' as Severity, title: 'Cold room temperature above product range', when: '5 min ago'},
  {id: 'STK-882', severity: 'High' as Severity, title: 'ND LaSota Vaccine below reorder level', when: '12 min ago'},
  {id: 'GRN-221', severity: 'High' as Severity, title: 'Goods Received Note awaiting document', when: '24 min ago'},
  {id: 'VAR-310', severity: 'High' as Severity, title: 'Physical / accounting variance: 10 units', when: 'Today'},
  {id: 'CC-204', severity: 'Medium' as Severity, title: 'Cycle count due – Rack A-07', when: 'Today'},
];

export const MOCK_AC_NOTIFICATIONS = [
  {text: 'PO approval received from Super Admin', when: '25 minutes ago'},
  {text: 'Vendor ASN uploaded for review', when: '25 minutes ago'},
  {text: 'Inventory reconciliation due at shift close', when: '43 minutes ago'},
  {text: 'New ERP order allocated to Eluru', when: '61 minutes ago'},
];

export const MOCK_AC_ALERTS = [
  {type: 'Low Stock', item: 'Layer Feed 50 kg · 28 / Min 120', warehouse: 'Tanuku C&F', severity: 'High' as Severity, raised: '09:18 AM'},
  {type: 'Expiry', item: 'Poultry Vaccine · 15 days left', warehouse: 'Mother WH – Eluru', severity: 'Medium' as Severity, raised: '08:52 AM'},
  {type: 'Temperature', item: 'IBD Vaccine · 12.4°C vs 2–8°C', warehouse: 'Mother WH – Eluru', severity: 'Critical' as Severity, raised: '08:37 AM'},
  {type: 'Delayed', item: 'ORD-10256 · dispatch SLA +110 min', warehouse: 'Nuzvid C&F', severity: 'High' as Severity, raised: '08:20 AM'},
  {type: 'Exception', item: 'CN-2501000876 · COA missing', warehouse: 'Mother WH – Eluru', severity: 'Critical' as Severity, raised: '07:56 AM'},
  {type: 'Exception', item: 'Vehicle AP 37 BC 2210 · e-way bill missing', warehouse: 'Tanuku C&F', severity: 'High' as Severity, raised: '07:41 AM'},
];

export type TaskStatus = 'Pending' | 'In Progress' | 'Done';
export const MOCK_AC_MY_TASKS = [
  {id: 'TASK-2001', task: 'Reconcile physical vs accounting variance', priority: 'High', due: 'Today, 6:00 PM', status: 'Pending' as TaskStatus, href: '/dashboard/reconciliation'},
  {id: 'TASK-2002', task: 'Review inbound consignment COA exception', priority: 'High', due: 'Today, 2:30 PM', status: 'In Progress' as TaskStatus, href: '/receiving/quality'},
  {id: 'TASK-2003', task: 'Send low-stock refill request for approval', priority: 'Medium', due: 'Tomorrow', status: 'Pending' as TaskStatus, href: '/in-stock/restock'},
];

export type StaffStatus = 'Picking' | 'Delayed' | 'Pending' | 'On Track';
export const STAFF_TONE: Record<StaffStatus, Tone> = {Picking: 'orange', Delayed: 'red', Pending: 'orange', 'On Track': 'green'};
export const MOCK_AC_STAFF = [
  {staff: 'Ramesh Kumar', role: 'Picker', assignment: 'FEFO pallet pick · ORD-10256', due: '11:30 AM', status: 'Picking' as StaffStatus},
  {staff: 'Neha Singh', role: 'QA', assignment: 'Cold-chain excursion investigation', due: '12:30 PM', status: 'Delayed' as StaffStatus},
  {staff: 'Prakash Rao', role: 'Receiver', assignment: 'Check PO / challan / QC before GRN', due: '2:00 PM', status: 'Pending' as StaffStatus},
  {staff: 'Amit Sharma', role: 'Packer', assignment: 'Pack & verify · ORD-10257', due: '4:00 PM', status: 'On Track' as StaffStatus},
];

export const MOCK_AC_APPROVALS = [
  {id: 'RR-2026-043', product: 'ABC Medicine', qty: '380', to: 'Super Admin Procurement', status: 'Awaiting approval'},
  {id: 'RR-2026-044', product: 'Layer Feed 50 kg', qty: '240', to: 'Super Admin Procurement', status: 'Submitted'},
  {id: 'RR-2026-041', product: 'IBD Vaccine', qty: '80', to: 'Super Admin Procurement', status: 'PO placed'},
];

/** Products offered in "Create Refill Request" (low-stock lines). */
export const MOCK_AC_REFILL_PRODUCTS = ['Layer Feed 50 kg', 'IBD Vaccine', 'ND LaSota Vaccine', 'ABC Medicine'];

// ── My Team Dashboard ───────────────────────────────────────────────────────
export const MOCK_TEAM_KPIS = [
  {id: 'shift', label: 'Team on shift', value: '18', hint: 'Allocated to Eluru', icon: 'team', tone: 'orange' as Tone},
  {id: 'active', label: 'Active tasks', value: '42', hint: 'In progress', icon: 'list', tone: 'orange' as Tone},
  {id: 'pending', label: 'Pending actions', value: '8', hint: 'Need owner', icon: 'warning', tone: 'orange' as Tone},
  {id: 'done', label: 'Tasks completed', value: '156', hint: 'Today', icon: 'check', tone: 'orange' as Tone},
];

export const MOCK_TEAM_WORKLOAD = [
  {employee: 'Ramesh', role: 'Picker', assigned: 12, completed: 8},
  {employee: 'Priya', role: 'Quality Check', assigned: 8, completed: 7},
  {employee: 'Kumar', role: 'Receiving', assigned: 11, completed: 9},
];

/** Step 2 of the Assign Team Task flow. */
export const MOCK_TEAM_TASK_LINES = [
  {name: 'Layer Feed 50kg', sku: 'LF-050', qty: 100, pack: 'Bags (50kg)'},
  {name: 'Broiler Mineral Premix', sku: 'BMP-020', qty: 25, pack: 'Drums (50kg)'},
];
export const MOCK_TEAM_TASK_DOCS = ['Vendor Delivery Challan', 'Invoice / Required permits', 'COA / Batch Details', 'LR Copy (3PL vehicles)'];
export const MOCK_TEAM_TASK_DRAFT = {reference: 'ASN-7842', vendor: 'AgroMax Seeds', vehicle: 'AP 39 TB 4920'};
