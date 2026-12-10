/** Figma "Stock Refill & Procurement" (W4.06 – W4.12) demo data. */

export type Movement = 'Low Stock' | 'Fast Moving' | 'Moderate' | 'Slow Moving' | 'Dead Stock';
export type ApprovalStatus = 'Approved' | 'Under Review' | 'Refill Requested' | 'Pending';

export interface RefillItem {
  sku: string;
  name: string;
  emoji: string;
  brand: string;
  batch: string;
  expiry: string;
  location: string;
  stock: number;
  unit: string;
  movement: Movement;
  minimum: number;
  suggested: number;
  vendor: string;
  leadDays: number;
}

export const MOCK_REFILL_ITEMS: RefillItem[] = [
  {sku: 'FX-VET-121', name: 'ND LaSota Vaccine', emoji: '💉', brand: 'Godavari Biologicals', batch: 'BCH-45821', expiry: '15 Feb 2027', location: 'Cold Room · B1-01-05', stock: 320, unit: 'Vials', movement: 'Low Stock', minimum: 500, suggested: 180, vendor: 'Godavari Biologicals', leadDays: 4},
  {sku: 'FX-BIO-088', name: 'Broiler Mineral Premix', emoji: '🧴', brand: 'Nature One', batch: 'BMP-020', expiry: '12 Jun 2027', location: 'Ambient · A1-02-04', stock: 125, unit: 'Drums', movement: 'Slow Moving', minimum: 300, suggested: 175, vendor: 'Nature One', leadDays: 5},
  {sku: 'FX-CP-341', name: 'Crop Protector 1 L', emoji: '🧪', brand: 'CropPlus', batch: 'BCH-99311', expiry: '10 Aug 2027', location: 'Quarantine · B2-02-02', stock: 340, unit: 'Bottles', movement: 'Dead Stock', minimum: 500, suggested: 160, vendor: 'CropPlus', leadDays: 4},
  {sku: 'FX-IR-010', name: 'Drip Irrigation Kit', emoji: '🚿', brand: 'FarmX Supply', batch: 'BCH-55890', expiry: 'Not applicable', location: 'Ambient · A3-01-01', stock: 760, unit: 'Kits', movement: 'Low Stock', minimum: 1000, suggested: 240, vendor: 'FarmX Supply', leadDays: 4},
  {sku: 'FX-FD-050', name: 'Layer Feed 50 kg', emoji: '🌾', brand: 'AgroMax', batch: 'LF-2611', expiry: '30 Jan 2027', location: 'Ambient · A2-03-01', stock: 1240, unit: 'Bags', movement: 'Fast Moving', minimum: 850, suggested: 0, vendor: 'AgroMax Seeds', leadDays: 5},
  {sku: 'FX-FZ-019', name: 'NPK 19:19:19 (50 kg)', emoji: '🌱', brand: 'GreenField', batch: 'NPK-1911', expiry: '09 Nov 2026', location: 'Ambient · A1-03-05', stock: 1560, unit: 'Bags', movement: 'Moderate', minimum: 1200, suggested: 0, vendor: 'GreenField Fertilizers', leadDays: 3},
];

/** Reorder policy rows (W4.10) — order as in the Figma. */
export const MOCK_REORDER_ORDER = ['FX-VET-121', 'FX-FD-050', 'FX-FZ-019', 'FX-BIO-088', 'FX-CP-341', 'FX-IR-010'];

export const MOCK_REFILL_KPIS = [
  {id: 'requests', label: 'Refill Requests', value: '28', delta: '↗ +12.0%', hint: 'vs last month', icon: 'cart', tone: 'grey'},
  {id: 'review', label: 'Under Review', value: '7', delta: '↑ +16.7%', icon: 'clock', tone: 'amber'},
  {id: 'approved', label: 'Approved', value: '14', delta: '↑ +27.3%', icon: 'check', tone: 'green'},
  {id: 'po', label: 'PO Created', value: '12', delta: '↑ +50.0%', icon: 'file', tone: 'grey'},
  {id: 'transit', label: 'In Transit', value: '6', delta: '↑ +20.0%', icon: 'truck', tone: 'grey'},
  {id: 'value', label: 'Pending Value', value: '₹14,27,500', hint: '12 POs • 6 Items', icon: 'rupee', tone: 'amber'},
] as const;

export interface Recommendation {
  code: string;
  product: string;
  emoji: string;
  stock: number;
  reorder: number;
  suggested: number;
  unit: string;
  vendor: string;
  status: ApprovalStatus;
}
export const MOCK_RECOMMENDATIONS: Recommendation[] = [
  {code: 'W4.08', product: 'ABC Medicine', emoji: '💊', stock: 480, reorder: 1000, suggested: 2000, unit: 'units', vendor: 'Hester Biosciences', status: 'Approved'},
  {code: 'F5.12', product: 'Feed 50kg Bag', emoji: '🌾', stock: 420, reorder: 800, suggested: 1000, unit: 'bags', vendor: 'Godrej Agrovet Ltd', status: 'Under Review'},
  {code: 'V2.06', product: 'Cold Chain Vaccine', emoji: '💉', stock: 120, reorder: 300, suggested: 500, unit: 'vials', vendor: 'Bayer Crop Science', status: 'Refill Requested'},
  {code: 'S3.01', product: 'Fertilizer – NPK 50kg', emoji: '🌱', stock: 760, reorder: 1200, suggested: 1500, unit: 'bags', vendor: 'Coromandel Intl.', status: 'Approved'},
  {code: 'C1.09', product: 'Crop Protection 1L', emoji: '🧪', stock: 210, reorder: 500, suggested: 800, unit: 'pcs', vendor: 'UPL Limited', status: 'Under Review'},
];

export const MOCK_SPEND = {total: '₹82,45,000', delta: '+18.4%', months: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'], values: [42, 58, 51, 63, 69, 82.45]};
export const MOCK_SUPPLIERS = [
  {name: 'Hester Biosciences', price: '₹1,250', onTime: '96%', rating: 4.8},
  {name: 'Godrej Agrovet Ltd', price: '₹980', onTime: '92%', rating: 4.6},
  {name: 'Bayer Crop Science', price: '₹1,420', onTime: '95%', rating: 4.7},
  {name: 'UPL Limited', price: '₹1,090', onTime: '90%', rating: 4.5},
];
export const MOCK_PO_STATUS = [
  {label: 'Created', value: 12, color: '#ff5a14'},
  {label: 'In Transit', value: 6, color: '#ff8a3d'},
  {label: 'Received', value: 4, color: '#ffbf80'},
  {label: 'Cancelled', value: 2, color: '#d0d5dd'},
];

export const MOCK_ALERT_KPIS = [
  {label: 'Refill required', value: 26, hint: 'SKU alerts', icon: 'alert'},
  {label: 'Requests under review', value: 8, hint: 'Awaiting Super Admin', icon: 'list'},
  {label: 'Approved', value: 14, hint: 'PO processing', icon: 'check'},
  {label: 'Expected deliveries', value: 6, hint: 'Next 7 days', icon: 'box'},
];

export interface RefillRequest {
  id: string;
  product: string;
  qty: number;
  unit: string;
  by: string;
  approval: ApprovalStatus;
}
export const MOCK_REFILL_REQUESTS: RefillRequest[] = [
  {id: 'RF-2026-018', product: 'ND LaSota Vaccine', qty: 380, unit: 'Vials', by: 'Aisha', approval: 'Under Review'},
  {id: 'RF-2026-019', product: 'Layer Feed', qty: 800, unit: 'Bags', by: 'Aisha', approval: 'Approved'},
  {id: 'RF-2026-020', product: 'Bio Premix', qty: 250, unit: 'Drums', by: 'Aisha', approval: 'Pending'},
];

export const MOCK_PO_STEPS = ['Refill request', 'Super Admin approval', 'Authorized PO', 'Vendor ASN', 'Inbound receiving'];
export const MOCK_POS = [
  {po: 'PO-FX-7842', vendor: 'Godavari Biologicals', request: 'RF-2026-018', status: 'Approved', expected: '06 Dec 2026'},
  {po: 'PO-FX-7843', vendor: 'AgroMax Seeds', request: 'RF-2026-019', status: 'In Transit', expected: '07 Dec 2026'},
];

export const MOCK_EXPECTED = [
  {asn: 'ASN-7842', vendor: 'AgroMax Seeds', product: 'Layer Feed 50 kg', qty: '4,800 Bags', arrival: '10:00 AM', dock: 'A1', status: 'Receiving'},
  {asn: 'ASN-7843', vendor: 'GreenField Fertilizers', product: 'NPK Fertilizer', qty: '2,400 Bags', arrival: '12:30 PM', dock: 'A2', status: 'QC Pending'},
  {asn: 'ASN-7844', vendor: 'Godavari Biologicals', product: 'ND LaSota Vaccine', qty: '1,200 Vials', arrival: '02:00 PM', dock: 'B1', status: 'Scheduled'},
  {asn: 'ASN-7845', vendor: 'CropPlus Agro', product: 'Crop Protector 1 L', qty: '3,200 Bottles', arrival: '04:30 PM', dock: 'B2', status: 'In transit'},
];

/** Daily demand (units) per SKU for the planning chart, by period. */
export const MOCK_DEMAND: Record<string, number[]> = {
  'FX-VET-121': [42, 46, 58, 54, 63, 60, 72],
  'FX-BIO-088': [18, 22, 20, 27, 25, 31, 29],
  'FX-CP-341': [12, 10, 14, 11, 9, 13, 12],
  'FX-IR-010': [30, 34, 33, 40, 44, 41, 47],
  'FX-FD-050': [120, 132, 128, 140, 151, 149, 162],
  'FX-FZ-019': [80, 86, 82, 90, 95, 92, 99],
};

export const MOCK_REFILL_OPTIONS = {
  reorderPoints: ['500', '750', '1000'],
  vendors: ['Godavari Biologicals', 'Nature One', 'CropPlus', 'FarmX Supply', 'AgroMax Seeds', 'GreenField Fertilizers'],
  locations: ['Mother WH – Eluru', 'Cold Room – Eluru', 'Satellite WH – Guntur'],
  priorities: ['High · Stock at risk', 'Medium · Planned', 'Low · Buffer top-up'],
  notes: ['Refill required for upcoming demand', 'Seasonal demand spike', 'Safety stock top-up', 'Replace expired / damaged stock'],
};
