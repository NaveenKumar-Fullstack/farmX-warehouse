/** Picking & Packing — packing flow (Figma 06.xx): Packing List, Packing Station Workspace, Packing QC & Seal Verification, Ready for Dispatch. */

export type PackPriority = 'Urgent' | 'High' | 'Standard';
export type PackReadiness = 'Ready' | 'Almost Ready';
export type PackOrder = {
  id: string;
  task: string;
  priority: PackPriority;
  products: string[];
  more: number;
  completion: number;
  totes: number;
  cartons: number;
  destination: string;
  destCode: string;
  packer: string | null;
  eta: string;
  readiness: PackReadiness;
  action: 'open' | 'assign';
  orderType: 'Prepaid' | 'COD' | 'B2B';
};

export const MOCK_PACK_ORDERS: PackOrder[] = [
  {id: 'ORD-45873', task: 'PK-1021', priority: 'Urgent', products: ['BI', 'BX'], more: 3, completion: 100, totes: 2, cartons: 6, destination: 'Vijayawada', destCode: 'VH-101', packer: 'S. Ramesh', eta: '1h 05m', readiness: 'Ready', action: 'open', orderType: 'Prepaid'},
  {id: 'ORD-45891', task: 'PK-1024', priority: 'Urgent', products: ['PK', 'OL'], more: 2, completion: 100, totes: 3, cartons: 8, destination: 'Guntur', destCode: 'GT-204', packer: 'A. Kumar', eta: '1h 20m', readiness: 'Ready', action: 'open', orderType: 'COD'},
  {id: 'ORD-45892', task: 'PK-1026', priority: 'Urgent', products: ['BG', 'OL'], more: 1, completion: 100, totes: 1, cartons: 4, destination: 'Nellore', destCode: 'NL-301', packer: 'M. Khan', eta: '1h 45m', readiness: 'Ready', action: 'open', orderType: 'B2B'},
  {id: 'ORD-45901', task: 'PK-1030', priority: 'High', products: ['PK', 'OL'], more: 4, completion: 98, totes: 4, cartons: 12, destination: 'Chittoor', destCode: 'CT-102', packer: 'P. Devi', eta: '2h 35m', readiness: 'Almost Ready', action: 'assign', orderType: 'Prepaid'},
  {id: 'ORD-45907', task: 'PK-1031', priority: 'High', products: ['GR', 'OL'], more: 3, completion: 100, totes: 2, cartons: 6, destination: 'Kadapa', destCode: 'KD-110', packer: null, eta: '2h 50m', readiness: 'Ready', action: 'assign', orderType: 'COD'},
  {id: 'ORD-45912', task: 'PK-1033', priority: 'High', products: ['SP', 'OL'], more: 2, completion: 100, totes: 3, cartons: 9, destination: 'Kakinada', destCode: 'KK-210', packer: 'V. Rao', eta: '3h 10m', readiness: 'Ready', action: 'open', orderType: 'B2B'},
  {id: 'ORD-45920', task: 'PK-1038', priority: 'Standard', products: ['PK', 'OL'], more: 2, completion: 96, totes: 1, cartons: 4, destination: 'Rajahmundry', destCode: 'RJ-205', packer: null, eta: '5h 20m', readiness: 'Almost Ready', action: 'assign', orderType: 'Prepaid'},
  {id: 'ORD-4596', task: 'PK-1040', priority: 'Standard', products: ['BX', 'OL'], more: 5, completion: 100, totes: 5, cartons: 15, destination: 'Visakhapatnam', destCode: 'VZ-301', packer: 'N. Babu', eta: '5h 45m', readiness: 'Ready', action: 'open', orderType: 'COD'},
];

export const MOCK_PACK_GROUPS = [
  {priority: 'Urgent' as const, sla: 'SLA ≤ 2 hours', count: 18, badge: 'SLA at risk: 3', tone: 'red' as const},
  {priority: 'High' as const, sla: 'SLA ≤ 4 hours', count: 64, badge: 'Due soon: 12', tone: 'amber' as const},
  {priority: 'Standard' as const, sla: 'SLA ≤ 8 hours', count: 174, badge: 'On schedule', tone: 'green' as const},
];
export const MOCK_PACK_TOTAL = 256;
export const MOCK_PACK_PAGES = 43;

export const MOCK_PACK_SUMMARY = [
  {key: 'orders', value: '256', label: 'Orders to Pack'},
  {key: 'totes', value: '892', label: 'Totes / Cartons'},
  {key: 'time', value: '3h 10m', label: 'Avg. Packing Time'},
  {key: 'pick', value: '98.4%', label: 'Pick Completion'},
];

export type PackStation = {id: string; name: string; status: 'Active' | 'Idle'; packer: string | null};
export const MOCK_PACK_STATIONS: PackStation[] = [
  {id: 'PS-01', name: 'Pack Station 01', status: 'Active', packer: 'S. Ramesh'},
  {id: 'PS-02', name: 'Pack Station 02', status: 'Active', packer: 'A. Kumar'},
  {id: 'PS-03', name: 'Pack Station 03', status: 'Active', packer: 'M. Khan'},
  {id: 'PS-04', name: 'Pack Station 04', status: 'Active', packer: 'V. Rao'},
  {id: 'PS-05', name: 'Pack Station 05', status: 'Active', packer: 'P. Devi'},
  {id: 'PS-06', name: 'Pack Station 06', status: 'Idle', packer: null},
];

export const MOCK_PACKERS = ['S. Ramesh', 'A. Kumar', 'M. Khan', 'P. Devi', 'V. Rao', 'N. Babu', 'Rohan Kumar'];

/* ---------------- Packing Station Workspace (ORD-45873) ---------------- */

export const MOCK_STATION_META = {packer: 'Rohan Kumar', station: 'PK-04', shift: 'A (9AM – 6PM)'};

export const MOCK_STATION_ORDER = {
  id: 'ORD-45873',
  customer: 'AgriCare Distributors',
  destination: 'Vijayawada, AP',
  orderType: 'Prepaid · Standard',
  shipBy: 'Feb 20, 2027',
  totalItems: '4 SKUs · 12 Units',
  weight: '8.40 kg',
};

export const MOCK_STATION_PROGRESS = [
  {label: 'Picking Complete', note: '124/124 items'},
  {label: 'Packing', note: 'In Progress'},
  {label: 'Quality Check (QC)', note: 'Pending'},
  {label: 'Ready for Dispatch', note: 'Pending'},
];

export type StationItem = {sku: string; name: string; emoji: string; unit: string; pickQty: number; packQty: number; checked: boolean};
export const MOCK_STATION_ITEMS: StationItem[] = [
  {sku: 'HX-MZ-001', name: 'Hybrid Maize Seeds', emoji: '🌽', unit: '3 kg bag', pickQty: 4, packQty: 4, checked: true},
  {sku: 'FX-VAC-021', name: 'Pet Vaccine', emoji: '💉', unit: '100 ml vial', pickQty: 2, packQty: 2, checked: true},
  {sku: 'FX-NPK-019', name: 'NPK Fertilizer', emoji: '🌱', unit: '5 kg bag', pickQty: 4, packQty: 0, checked: false},
  {sku: 'FX-CROP-001', name: 'Crop Care 1L', emoji: '🧴', unit: '1 L bottle', pickQty: 2, packQty: 0, checked: false},
];

export type Carton = {id: string; dims: string; maxWeight: string; tooSmall?: boolean};
export const MOCK_CARTONS: Carton[] = [
  {id: 'Ctn-03', dims: '35 × 25 × 20 cm', maxWeight: '8 kg', tooSmall: true},
  {id: 'Ctn-04', dims: '40 × 30 × 25 cm', maxWeight: '15 kg'},
  {id: 'Ctn-05', dims: '50 × 40 × 30 cm', maxWeight: '25 kg'},
];
export const MOCK_RECOMMENDED_CARTON = 'Ctn-04';

export const MOCK_BARCODE = {code: 'ORD45873-01', sub: 'PK-04 · CTN-04', package: 'Package: 1 of 1', weight: '8.40 kg'};

/* ---------------- Packing QC & Seal Verification ---------------- */

export const MOCK_QC_HEADER = {order: 'ORD-45873', task: 'PK-1021', packedAt: '03:02 PM', status: 'Awaiting QC'};

export const MOCK_QC_CHECKLIST = [
  'Correct SKU(s) and quantity packed',
  'Product condition (no damage / leakage)',
  'Correct packaging material & grade',
  'Labels applied and legible (order, SKU, batch)',
  'Seal applied and recorded',
  'Carton weight within acceptable range',
];

export const MOCK_QC_INTEGRITY = ['Carton / Pallet Condition', 'Closure & Taping', 'Carton Strength & Shape', 'No Tamper / Damage Marks'];

export const MOCK_QC_LABELS = ['Order Label', 'SKU Label', 'Batch Label'];

export const MOCK_QC_IMAGES = [
  {label: 'Packed Carton', src: '/Forklift with Pallets (1).png'},
  {label: 'Seal (Close-up)', src: '/Forklift with Pallets (2).png'},
  {label: 'Order Label', src: '/Forklift with Pallets (4).png'},
];

export const MOCK_QC_DEFAULTS = {
  checks: [true, true, true, true, true, true],
  seal: 'SL-78439261',
  labels: [true, true, true],
  notes: 'Packing meets all quality and label requirements. Seal applied correctly. Ready for dispatch.',
  status: 'Pass' as 'Pass' | 'Fail',
};

export const MOCK_QC_SUMMARY = [
  ['Order No.', 'ORD-45873'],
  ['Picking Task', 'PK-1021'],
  ['Assigned Pallet', 'PLT-042'],
  ['Batch / Expiry', 'BCH-47211 · Feb 2027'],
  ['Total Qty', '80 Vials'],
  ['Cartons', '4'],
  ['Packed Weight', '12.80 kg'],
  ['Destination', 'Dispatch Bay - DB-01'],
] as const;

export const MOCK_QC_PRODUCTS = [
  {name: 'Pet Vaccine · 100 ml', sku: 'FX-VAC-021', qty: '60 Vials', emoji: '💉'},
  {name: 'NPK Fertilizer · 250 ml', sku: 'FX-NPK-250', qty: '20 Vials', emoji: '🌱'},
];

/* ---------------- Packed Order Handover / Ready for Dispatch ---------------- */

export const MOCK_HANDOVER = {
  order: 'ORD-45873',
  completedAt: '03:27 PM, 06 Jun 2025',
  orderKind: 'Customer Order · Prepaid',
  orderDate: '06 Jun 2025',
  priority: 'High',
  requiredDispatch: 'By 06:00 PM, 06 Jun',
  totes: 6,
  cartons: 4,
  seals: 10,
  bay: 'Bay B-02',
  bayNote: '(Dispatch Staging)',
  stagingId: 'STG-0452',
  zone: 'Outbound',
  dispatcher: 'Suresh Reddy',
  dispatcherId: 'DSP-017',
  phone: '+91 98765 43210',
};

export const MOCK_HANDOVER_PRODUCTS = [
  {sku: 'FX-VAC-021', name: 'Pet Vaccine (100 ml)', qty: '80 Vials', type: 'Carton', packedIn: '4 Cartons'},
  {sku: 'FX-SEED-102', name: 'Hybrid Maize Seeds', qty: '120 Bags', type: 'Tote', packedIn: '2 Totes'},
  {sku: 'FX-FERT-305', name: 'NPK Fertilizer', qty: '160 Bags', type: 'Tote', packedIn: '4 Totes'},
];

export const MOCK_HANDOVER_CHECKLIST = [
  'All items packed as per order quantity',
  'Totes / cartons counted & matched',
  'Seals applied and seal numbers recorded',
  'Shipping labels printed and affixed',
  'Handover to dispatch team confirmed',
];

export const MOCK_HANDOVER_DOCS = [
  {key: 'labels', title: 'Shipping Labels', sub: '10 Labels (6 Totes + 4 Cartons)'},
  {key: 'manifest', title: 'Dispatch Manifest', sub: 'ORD-45873 · 3 Pages'},
  {key: 'packing', title: 'Packing List', sub: 'ORD-45873 · 1 Page'},
];
