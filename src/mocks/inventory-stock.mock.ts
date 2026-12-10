/**
 * Inventory Management (Figma 03.xx / W4.0x) mock data:
 * Stock Overview, All Stock register, Physical Stock (+ detail) and Accounting Stock (+ GRN detail).
 */
import type {StatusTone} from '@/types';

// ── Stock Overview (Inventory Management) ───────────────────────────────────
export type Ownership = 'FarmX-owned' | 'SOR' | 'JIT' | 'Ageing';
export type InvStatus = 'In Stock' | 'Low Stock' | 'At Risk' | 'Out of Stock';
export type CellState = 'occupied' | 'partial' | 'empty';
export type TopRow = {name: string; qty: string; trend: 'up' | 'down' | 'flat'};
export type TopList = {id: 'low' | 'fast' | 'moderate' | 'slow' | 'dead'; title: string; tone: StatusTone; rows: TopRow[]};
export type ProductRow = {id: string; name: string; sku: string; batch: string; expiry: string; location: string; stock: number; unit: string; ownership: Ownership; status: InvStatus; category: string; emoji: string};

export const MOCK_OVERVIEW = {
  greeting: 'Good Morning, Aisha',
  updated: '27 Nov 2026, 10:42 AM',
  updatedAgo: '2 min ago',
  range: '27 Nov 2026 – 27 Nov 2026',
  kpis: {
    physical: {value: 2967, delta: '+4.2%'},
    accounting: {value: 2957},
    variance: {value: 10, pct: '0.34%'},
    traceability: {pct: 100, lots: 2957},
  },
  ownership: [
    {id: 'FarmX-owned', label: 'FarmX-owned', tons: 1980, pct: 66.8},
    {id: 'SOR', label: 'SOR', tons: 620, pct: 20.9},
    {id: 'JIT', label: 'JIT', tons: 240, pct: 8.1},
    {id: 'Ageing', label: 'Ageing', tons: 127, pct: 4.3},
  ] as {id: Ownership; label: string; tons: number; pct: number}[],
  grid: {
    cols: ['01', '02', '03', '04', '05', '06'],
    rows: [
      {row: 'A', cells: ['occupied', 'occupied', 'occupied', 'empty', 'occupied', 'occupied']},
      {row: 'B', cells: ['occupied', 'occupied', 'partial', 'occupied', 'occupied', 'empty']},
      {row: 'C', cells: ['occupied', 'empty', 'occupied', 'partial', 'occupied', 'occupied']},
    ] as {row: string; cells: CellState[]}[],
    legend: {occupied: 72, partial: 18, empty: 6},
  },
  categories: [
    {label: 'Seeds', value: 34, color: '#f97316'},
    {label: 'Fertilizers', value: 28, color: '#ec4899'},
    {label: 'Crop Care', value: 18, color: '#3b82f6'},
    {label: 'Equipment', value: 12, color: '#8b5cf6'},
    {label: 'Others', value: 8, color: '#94a3b8'},
  ],
  movement: [
    {label: '21 Nov', inward: 380, outward: 300},
    {label: '22 Nov', inward: 330, outward: 340},
    {label: '23 Nov', inward: 300, outward: 330},
    {label: '24 Nov', inward: 345, outward: 300},
    {label: '25 Nov', inward: 420, outward: 310},
    {label: '26 Nov', inward: 330, outward: 360},
    {label: '27 Nov', inward: 450, outward: 380},
  ],
  ageing: [
    {label: '0–30', pct: 46, color: '#22c55e'},
    {label: '31–60', pct: 28, color: '#facc15'},
    {label: '61–90', pct: 15, color: '#fb923c'},
    {label: '91–180', pct: 8, color: '#fb7185'},
    {label: '>180', pct: 3, color: '#ef4444'},
  ],
  health: {pct: 92, parts: [
    {label: 'Healthy', pct: 92, tone: 'green' as StatusTone},
    {label: 'Watch', pct: 6, tone: 'amber' as StatusTone},
    {label: 'At Risk', pct: 2, tone: 'red' as StatusTone},
  ]},
  tops: [
    {id: 'low', title: 'Low Stock', tone: 'amber', rows: [
      {name: 'Maize Seeds', qty: '180 kg', trend: 'down'},
      {name: 'Urea (50 kg)', qty: '36 bags', trend: 'down'},
      {name: 'Pesticide A', qty: '28 L', trend: 'down'},
      {name: 'Bio Fertilizer', qty: '24 L', trend: 'down'},
      {name: 'Drip Kit', qty: '12 sets', trend: 'down'},
    ]},
    {id: 'fast', title: 'Fast Moving', tone: 'orange', rows: [
      {name: 'Urea (50 kg)', qty: '1,860 bags', trend: 'up'},
      {name: 'Maize Seeds', qty: '1,240 kg', trend: 'up'},
      {name: 'NPK 19:19:19', qty: '980 bags', trend: 'up'},
      {name: 'Crop Care X', qty: '720 L', trend: 'up'},
      {name: 'Zinc Sulphate', qty: '510 kg', trend: 'up'},
    ]},
    {id: 'moderate', title: 'Moderate Moving', tone: 'blue', rows: [
      {name: 'DAP (50 kg)', qty: '420 bags', trend: 'flat'},
      {name: 'Potash (60%)', qty: '380 bags', trend: 'flat'},
      {name: 'Herbicide B', qty: '260 L', trend: 'flat'},
      {name: 'Micronutrient', qty: '220 kg', trend: 'flat'},
      {name: 'Plant Growth Reg.', qty: '200 L', trend: 'flat'},
    ]},
    {id: 'slow', title: 'Slow Moving', tone: 'grey', rows: [
      {name: 'Field Sprayer', qty: '48 units', trend: 'down'},
      {name: 'Mulch Film', qty: '42 rolls', trend: 'down'},
      {name: 'Trays (Seedling)', qty: '36 pcs', trend: 'down'},
      {name: 'Adjuvant', qty: '28 L', trend: 'down'},
      {name: 'Soil Conditioner', qty: '24 bags', trend: 'down'},
    ]},
    {id: 'dead', title: 'Dead Stock', tone: 'red', rows: [
      {name: 'Obsolete Pesticide', qty: '0 L', trend: 'flat'},
      {name: 'Old Equipment Part', qty: '0 pcs', trend: 'flat'},
      {name: 'Expired Nutrient', qty: '0 kg', trend: 'flat'},
      {name: 'Discontinued Seed', qty: '0 kg', trend: 'flat'},
      {name: 'Damaged Carton', qty: '0 pcs', trend: 'flat'},
    ]},
  ] as TopList[],
  products: [
    {id: 'p1', name: 'Maize Seeds (Hybrid)', sku: 'SE-MZ-1001', batch: 'BCH8754', expiry: '15 May 2027', location: 'A-01-03', stock: 1240, unit: 'kg', ownership: 'FarmX-owned', status: 'In Stock', category: 'Seeds', emoji: '🌽'},
    {id: 'p2', name: 'Urea (50 kg)', sku: 'FR-UR-0050', batch: 'BCH9923', expiry: '30 Apr 2028', location: 'B-02-01', stock: 1860, unit: 'bags', ownership: 'SOR', status: 'In Stock', category: 'Fertilizers', emoji: '🧪'},
    {id: 'p3', name: 'NPK 19:19:19 (50 kg)', sku: 'FR-NPK-1919', batch: 'BCH7751', expiry: '12 Mar 2027', location: 'B-03-04', stock: 980, unit: 'bags', ownership: 'JIT', status: 'In Stock', category: 'Fertilizers', emoji: '🌱'},
    {id: 'p4', name: 'Pesticide A (1 L)', sku: 'PC-PA-0001', batch: 'BCH6608', expiry: '05 Feb 2027', location: 'C-01-02', stock: 420, unit: 'L', ownership: 'FarmX-owned', status: 'Low Stock', category: 'Crop Care', emoji: '🧴'},
    {id: 'p5', name: 'Bio Fertilizer (5 L)', sku: 'BF-005L', batch: 'BCH5520', expiry: '28 Jan 2027', location: 'C-02-06', stock: 180, unit: 'L', ownership: 'Ageing', status: 'At Risk', category: 'Fertilizers', emoji: '🪴'},
  ] as ProductRow[],
};

// ── All Stock — Physical & Accounting (W4.02) ───────────────────────────────
export type RegisterTab = 'Low Stock' | 'Fast Moving' | 'Moderate' | 'Slow Moving' | 'Dead Stock';
export type RegisterRow = {id: string; name: string; sku: string; brand: string; batch: string; date: string; location: string; stock: number; unit: string; movement: RegisterTab; tabs: RegisterTab[]; emoji: string};

export const MOCK_ALL_STOCK = {
  code: 'W4.02',
  kpis: [
    {id: 'physical', label: 'Total Stock (Physical)', value: 1248320, unit: 'Units', delta: '+2.8%', tone: 'green' as const},
    {id: 'accounting', label: 'Accounting Stock', value: 1236900, unit: 'Units', delta: '+2.4%', tone: 'green' as const},
    {id: 'variance', label: 'Variance', value: 11420, unit: 'Units', delta: '+0.9%', tone: 'red' as const},
    {id: 'locations', label: 'Active Locations', value: 1248},
  ],
  rows: [
    {id: 'BCH-45821', name: 'ND LaSota Vaccine', sku: 'FX-VET-121', brand: 'Godavari Biologicals', batch: 'BCH-45821', date: '15 Feb 2027', location: 'Cold Room · B1-01-05', stock: 320, unit: 'Vials', movement: 'Low Stock', tabs: ['Low Stock'], emoji: '💉'},
    {id: 'BMP-020', name: 'Broiler Mineral Premix', sku: 'FX-BIO-088', brand: 'Nature One', batch: 'BMP-020', date: '12 Jun 2027', location: 'Ambient · A1-02-04', stock: 125, unit: 'Drums', movement: 'Slow Moving', tabs: ['Low Stock', 'Slow Moving'], emoji: '🛢️'},
    {id: 'BCH-99311', name: 'Crop Protector 1 L', sku: 'FX-CP-341', brand: 'CropPlus', batch: 'BCH-99311', date: '10 Aug 2027', location: 'Quarantine · B2-02-02', stock: 340, unit: 'Bottles', movement: 'Dead Stock', tabs: ['Low Stock', 'Dead Stock'], emoji: '🧴'},
    {id: 'BCH-55890', name: 'Drip Irrigation Kit', sku: 'FX-IR-010', brand: 'FarmX Supply', batch: 'BCH-55890', date: 'Not applicable', location: 'Ambient · A3-01-01', stock: 760, unit: 'Kits', movement: 'Low Stock', tabs: ['Low Stock'], emoji: '💧'},
    {id: 'BCH-99230', name: 'Urea 46% N (50 kg)', sku: 'FX-FR-001', brand: 'IFFCO', batch: 'BCH-99230', date: '30 Apr 2028', location: 'Ambient · A2-01-02', stock: 18600, unit: 'Bags', movement: 'Fast Moving', tabs: ['Fast Moving'], emoji: '🧪'},
    {id: 'BCH-87540', name: 'Hybrid Maize Seeds', sku: 'FX-SD-214', brand: 'Pioneer', batch: 'BCH-87540', date: '15 May 2027', location: 'Dry Store · C1-03-01', stock: 12400, unit: 'Packs', movement: 'Fast Moving', tabs: ['Fast Moving'], emoji: '🌽'},
    {id: 'BCH-77510', name: 'NPK 19:19:19 (25 kg)', sku: 'FX-FR-019', brand: 'Coromandel', batch: 'BCH-77510', date: '12 Mar 2027', location: 'Ambient · B3-04-02', stock: 9800, unit: 'Bags', movement: 'Fast Moving', tabs: ['Fast Moving'], emoji: '🌱'},
    {id: 'BCH-42010', name: 'DAP 18:46 (50 kg)', sku: 'FX-FR-046', brand: 'Chambal', batch: 'BCH-42010', date: '20 Jan 2028', location: 'Ambient · A2-03-05', stock: 4200, unit: 'Bags', movement: 'Moderate', tabs: ['Moderate'], emoji: '🧪'},
    {id: 'BCH-38044', name: 'Potash MOP 60%', sku: 'FX-FR-060', brand: 'IPL', batch: 'BCH-38044', date: '08 Nov 2027', location: 'Ambient · A2-04-01', stock: 3800, unit: 'Bags', movement: 'Moderate', tabs: ['Moderate'], emoji: '🪨'},
    {id: 'BCH-26090', name: 'Herbicide B 500 ml', sku: 'FX-CP-118', brand: 'Bayer', batch: 'BCH-26090', date: '14 Sep 2027', location: 'Chem Store · D1-01-03', stock: 2600, unit: 'Bottles', movement: 'Moderate', tabs: ['Moderate'], emoji: '🧴'},
    {id: 'BCH-48120', name: 'Battery Field Sprayer', sku: 'FX-EQ-204', brand: 'Neptune', batch: 'BCH-48120', date: 'Not applicable', location: 'Ambient · E1-02-01', stock: 48, unit: 'Units', movement: 'Slow Moving', tabs: ['Slow Moving'], emoji: '🚿'},
    {id: 'BCH-42077', name: 'Silver Mulch Film', sku: 'FX-EQ-311', brand: 'Agriplast', batch: 'BCH-42077', date: 'Not applicable', location: 'Ambient · E2-01-04', stock: 42, unit: 'Rolls', movement: 'Slow Moving', tabs: ['Slow Moving'], emoji: '🎞️'},
    {id: 'BCH-10032', name: 'Obsolete Pesticide 1 L', sku: 'FX-CP-009', brand: 'AgroChem', batch: 'BCH-10032', date: '02 Jan 2026', location: 'Quarantine · B2-01-01', stock: 0, unit: 'Bottles', movement: 'Dead Stock', tabs: ['Dead Stock'], emoji: '⚠️'},
    {id: 'BCH-11208', name: 'Discontinued Paddy Seed', sku: 'FX-SD-077', brand: 'Mahyco', batch: 'BCH-11208', date: '18 Mar 2026', location: 'Dry Store · C2-01-06', stock: 0, unit: 'Packs', movement: 'Dead Stock', tabs: ['Dead Stock'], emoji: '🌾'},
  ] as RegisterRow[],
};

// ── Physical Stock (03.02) ──────────────────────────────────────────────────
export type QcStatus = 'Passed' | 'In Progress' | 'Failed';
export type StockStatus = 'Available' | 'QC Hold' | 'Blocked';
export type PhysicalRow = {sku: string; name: string; emoji: string; tint: string; batch: string; warehouse: string; zone: string; rack: string; bin: string; qty: number; uom: string; qc: QcStatus; status: StockStatus; counted: string};

export const MOCK_PHYSICAL = {
  totalItems: 1248,
  kpis: {total: 1248360, available: 1062480, qcHold: 105320, blocked: 80560, delta: '+2.8%'},
  byWarehouse: [
    {label: 'WH-A (Main)', value: 55.4, color: '#f97316'},
    {label: 'WH-B (Cold)', value: 18.7, color: '#fdba74'},
    {label: 'WH-C (Bulk)', value: 15.2, color: '#fed7aa'},
    {label: 'WH-D (Returns)', value: 10.7, color: '#ffedd5'},
  ],
  trend: [
    {label: 'Jan', a: 10.2},
    {label: 'Feb', a: 10.5},
    {label: 'Mar', a: 10.8},
    {label: 'Apr', a: 11.1},
    {label: 'May', a: 11.6},
    {label: 'Jun', a: 12.48},
  ],
  byStatus: [
    {label: 'Available', pct: 85.1, color: '#10b981'},
    {label: 'QC Hold', pct: 8.4, color: '#f5b800'},
    {label: 'Blocked', pct: 6.5, color: '#f43f5e'},
  ],
  rows: [
    {sku: 'FTX-TOM-001', name: 'Tomato (Fresh)', emoji: '🍅', tint: 'bg-red-soft', batch: 'BT-24-0567', warehouse: 'WH-A', zone: 'Z1', rack: 'R1', bin: 'B04', qty: 48000, uom: 'Kg', qc: 'Passed', status: 'Available', counted: '24 Jun 2025'},
    {sku: 'FTX-ONI-002', name: 'Onion (Red)', emoji: '🧅', tint: 'bg-purple-soft', batch: 'BT-24-0568', warehouse: 'WH-A', zone: 'Z1', rack: 'R1', bin: 'B05', qty: 72500, uom: 'Kg', qc: 'Passed', status: 'Available', counted: '24 Jun 2025'},
    {sku: 'FTX-POT-003', name: 'Potato (A Grade)', emoji: '🥔', tint: 'bg-amber-soft', batch: 'BT-24-0569', warehouse: 'WH-B', zone: 'Z2', rack: 'R3', bin: 'B11', qty: 120000, uom: 'Kg', qc: 'In Progress', status: 'QC Hold', counted: '23 Jun 2025'},
    {sku: 'FTX-APP-004', name: 'Apple (Royal)', emoji: '🍎', tint: 'bg-red-soft', batch: 'BT-24-0570', warehouse: 'WH-C', zone: 'Z1', rack: 'R2', bin: 'B07', qty: 36000, uom: 'Kg', qc: 'Passed', status: 'Available', counted: '24 Jun 2025'},
    {sku: 'FTX-BAN-005', name: 'Banana (Cavendish)', emoji: '🍌', tint: 'bg-amber-soft', batch: 'BT-24-0571', warehouse: 'WH-A', zone: 'Z3', rack: 'R4', bin: 'B02', qty: 22800, uom: 'Kg', qc: 'Failed', status: 'Blocked', counted: '22 Jun 2025'},
  ] as PhysicalRow[],
};

// ── Physical Stock Detail (03.03) ───────────────────────────────────────────
export const MOCK_PHYSICAL_DETAIL = {
  sku: 'FRT-NPK-001',
  name: 'NPK 12:32:16 Fertilizer',
  uom: 'Bags',
  physical: 8240,
  accounting: 8300,
  reorder: 2000,
  maxCapacity: 12000,
  status: 'In Stock',
  breakdown: [
    {label: 'Available Stock', value: 7520, color: '#f97316'},
    {label: 'QC Hold', value: 480, color: '#facc15'},
    {label: 'Blocked Stock', value: 120, color: '#c4b5fd'},
    {label: 'Reserved', value: 120, color: '#cbd5e1'},
  ],
  location: {warehouse: 'WH-01 (Main Warehouse)', zone: 'Z-A (Fertilizers)', aisle: 'A-03', rack: 'R-05', bin: 'B-02, B-03'},
  qc: {status: 'Approved', ref: 'QC-24-08976', date: '12 Jan 2025', result: 'Within Spec'},
  batches: [
    {batch: 'NPK241101', mfg: '10 Nov 2024', expiry: '09 Nov 2026', qty: 4200, status: 'Active'},
    {batch: 'NPK241102', mfg: '18 Nov 2024', expiry: '17 Nov 2026', qty: 2640, status: 'Active'},
    {batch: 'NPK241103', mfg: '25 Nov 2024', expiry: '24 Nov 2026', qty: 1400, status: 'Active'},
  ],
  counts: [
    {date: '10 Jan 2025', type: 'Cycle Count', qty: 8240, variance: -60, by: 'R. Sharma'},
    {date: '28 Dec 2024', type: 'Full Count', qty: 8300, variance: 0, by: 'A. Verma'},
    {date: '15 Nov 2024', type: 'Cycle Count', qty: 8300, variance: 20, by: 'S. Yadav'},
  ],
};

// ── Accounting Stock (03.04) ────────────────────────────────────────────────
export type DocType = 'GRN' | 'Invoice' | 'Adjustment';
export type DocStatus = 'Verified' | 'Pending' | 'Completed' | 'Rejected' | 'Posted';
export type LedgerRow = {no: string; type: DocType; ref: string; supplier: string; date: string; month: string; value: number; status: DocStatus; stock: 'In Stock' | 'Adjusted'};

export const MOCK_ACCOUNTING = {
  totalRecords: 1246,
  kpis: {value: '₹ 8.42 Cr', valueDelta: '+6.8%', total: 1248320, totalDelta: '+4.1%', pendingGrn: 24, pendingGrnPct: '8.4%', pendingInvoice: 17, pendingInvoicePct: '6.5%'},
  docStatus: [
    {label: 'Verified', pct: 72, count: 897, color: '#16a34a'},
    {label: 'Pending', pct: 16, count: 199, color: '#facc15'},
    {label: 'Rejected', pct: 6, count: 75, color: '#ef4444'},
    {label: 'Correction', pct: 6, count: 75, color: '#94a3b8'},
  ],
  trend: [
    {label: 'Oct', value: 4.6, docs: 168},
    {label: 'Nov', value: 4.9, docs: 172},
    {label: 'Dec', value: 5.1, docs: 180},
    {label: 'Jan', value: 5.3, docs: 184},
    {label: 'Feb', value: 5.4, docs: 188},
    {label: 'Mar', value: 5.6, docs: 191},
    {label: 'Apr', value: 4.8, docs: 196},
    {label: 'May', value: 5.6, docs: 203},
    {label: 'Jun', value: 6.4, docs: 210},
    {label: 'Jul', value: 7.2, docs: 218},
    {label: 'Aug', value: 7.6, docs: 223},
    {label: 'Sep', value: 8.42, docs: 231},
  ],
  health: {pct: 98.4, varianceValue: '₹ 13.42 L', matched: 1228560, variance: 19760},
  ledger: [
    {no: 'GRN-25-0918-001', type: 'GRN', ref: 'PO-25-0814-024', supplier: 'AgroLife Pvt. Ltd.', date: '18 Sep 2025', month: 'Sep', value: 1864500, status: 'Verified', stock: 'In Stock'},
    {no: 'INV-25-0917-089', type: 'Invoice', ref: 'GRN-25-0916-078', supplier: 'GreenHarvest Supplies', date: '17 Sep 2025', month: 'Sep', value: 1240000, status: 'Verified', stock: 'In Stock'},
    {no: 'GRN-25-0915-043', type: 'GRN', ref: 'PO-25-0810-017', supplier: 'FarmCore Distributors', date: '15 Sep 2025', month: 'Sep', value: 875200, status: 'Pending', stock: 'In Stock'},
    {no: 'INV-25-0914-071', type: 'Invoice', ref: 'GRN-25-0914-031', supplier: 'NatureAgri Traders', date: '14 Sep 2025', month: 'Sep', value: 2130000, status: 'Verified', stock: 'In Stock'},
    {no: 'ADJ-25-0913-006', type: 'Adjustment', ref: '—', supplier: 'Internal Adjustment', date: '13 Sep 2025', month: 'Sep', value: -112000, status: 'Completed', stock: 'Adjusted'},
  ] as LedgerRow[],
};

// ── Accounting Stock Detail (GRN) ───────────────────────────────────────────
export type TimelineStep = {title: string; meta: string; by?: string; state: 'done' | 'active' | 'pending'};

export const MOCK_GRN_DETAIL = {
  grn: 'GRN-2025-01427',
  status: 'Received' as string,
  invoice: 'INV-98234',
  challan: 'DC-77891',
  receiptDate: '24 Jan 2025',
  postingDate: '24 Jan 2025',
  item: {name: 'NPK 12:32:16 Fertilizer', code: 'FRT-NPK-001', category: 'Fertilizer', uom: 'Bag (50 kg)'},
  supplier: {name: 'GreenGrow Agro Chemicals Pvt. Ltd.', code: 'SUP-0045', gstin: '27AABCG1234F1Z5', location: 'Indore, MP'},
  documents: [
    {name: 'Invoice_INV-98234.pdf', size: '2.4 MB', uploaded: '24 Jan 2025'},
    {name: 'DeliveryChallan_DC-77891.pdf', size: '1.8 MB', uploaded: '24 Jan 2025'},
    {name: 'COA_NPK123216.pdf', size: '1.2 MB', uploaded: '24 Jan 2025'},
  ],
  summary: {invoiceQty: 1000, receivedQty: 1000, accountingQty: 1000, rate: 1250, total: 1250000},
  timeline: [
    {title: 'GRN Created', by: 'Rahul Verma', meta: '24 Jan 2025, 10:24 AM', state: 'done'},
    {title: 'Documents Uploaded', meta: 'Invoice, DC, COA • 24 Jan 2025, 10:31 AM', state: 'done'},
    {title: 'Accounting Verification', by: 'Priya Sharma', meta: '24 Jan 2025, 11:02 AM', state: 'active'},
    {title: 'Final Approval', meta: '', state: 'pending'},
  ] as TimelineStep[],
  discrepancy: [{parameter: 'Quantity (Bags)', invoice: 1000, grn: 990, diff: -10}],
  note: 'Received quantity is 10 bags less than invoice quantity. Please investigate and update.',
  entries: [
    {date: '24 Jan 2025', account: 'Inventory – Fertilizers', ref: 'JV-25-01427-1', debit: 1250000, credit: 0},
    {date: '24 Jan 2025', account: 'Input GST (CGST + SGST 5%)', ref: 'JV-25-01427-1', debit: 62500, credit: 0},
    {date: '24 Jan 2025', account: 'GRN Clearing Account', ref: 'JV-25-01427-1', debit: 0, credit: 1250000},
    {date: '24 Jan 2025', account: 'GreenGrow Agro Chemicals (Payable)', ref: 'JV-25-01427-1', debit: 0, credit: 62500},
  ],
  batches: [
    {batch: 'NPK250124-A', qty: 600, location: 'WH-01 › Z-A › A-03 › R-05 › B-02', expiry: '23 Jan 2027'},
    {batch: 'NPK250124-B', qty: 390, location: 'WH-01 › Z-A › A-03 › R-05 › B-03', expiry: '23 Jan 2027'},
  ],
  activity: [
    {at: '24 Jan 2025, 11:02 AM', who: 'Priya Sharma', what: 'Started accounting verification'},
    {at: '24 Jan 2025, 10:48 AM', who: 'System', what: 'Discrepancy detected: received 990 vs invoiced 1,000 bags'},
    {at: '24 Jan 2025, 10:31 AM', who: 'Rahul Verma', what: 'Uploaded Invoice, Delivery Challan and COA'},
    {at: '24 Jan 2025, 10:24 AM', who: 'Rahul Verma', what: 'Created GRN-2025-01427 against PO-25-0112-009'},
  ],
};
