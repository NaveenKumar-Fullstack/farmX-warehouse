/**
 * Mock data for the Inbound Operations screens from the Figma set:
 * 02 Inbound Receiving & GRN, Vendor ASN (W5.12) and its review, Gate Entry (W5.05),
 * Document Verification (W5.06), Gate Pass (W5.07), Receiving verification + GRN,
 * QR labelling (W7.03 – W7.05) and Put-away (W8.01 – W8.05).
 * Read only through repositories/inbound.repository.ts.
 */

// ── 02 · Inbound Receiving & GRN ────────────────────────────────────────────
export const MOCK_INBOUND_OVERVIEW = {
  kpis: [
    {id: 'expected', label: 'Expected consignments', value: 24, hint: 'From vendor portal'},
    {id: 'gate', label: 'At the gate', value: 7, hint: 'Verify vehicle and LR'},
    {id: 'qc', label: 'Awaiting QC', value: 11, hint: 'Products and documents'},
    {id: 'grn', label: 'GRN ready', value: 6, hint: 'After all checks pass'},
  ],
  shortcuts: [
    {label: 'Vendor ASN', href: '/gate/asn'},
    {label: 'Gate queue', href: '/gate'},
    {label: 'Receiving', href: '/receiving'},
    {label: 'QC & GRN', href: '/receiving/verify/SHP-2026-101'},
    {label: 'QR labels', href: '/qr-label'},
    {label: 'Put-away', href: '/put-away'},
  ],
  asns: [
    {id: 'ASN-26081', vendor: 'ABC Pharma', eta: '10:30'},
    {id: 'ASN-26082', vendor: 'Bharat Seeds', eta: '12:15'},
  ],
  checklist: [
    {label: 'PO and shipment contents', tag: 'Required'},
    {label: 'Third-party LR copy', tag: 'Conditional'},
    {label: 'QC and COA documents', tag: 'Required'},
    {label: 'GRN generation', tag: 'After approval'},
  ],
  queue: [
    {vendor: 'ABC Pharma', pallets: 28, status: 'QC in progress', href: '/receiving/verify/SHP-2026-101'},
    {vendor: 'Bharat Seeds', pallets: 14, status: 'Waiting at gate', href: '/gate/entry'},
    {vendor: 'FarmX Nutrients', pallets: 6, status: 'Documents pending', href: '/gate/documents'},
  ],
  nextAction: 'Warehouse Manager verifies consignments. Shipment creation stays on vendor side.',
};

// ── Vendor ASN review (modal) ───────────────────────────────────────────────
export type AsnDocStatus = 'Uploaded' | 'Missing' | 'Requested';
export interface AsnReview {
  id: string;
  shipment: string;
  asnRef: string;
  submittedBy: string;
  submittedAt: string;
  vendor: string;
  po: string;
  from: string;
  to: string;
  vehicle: string;
  driver: string;
  arrival: string;
  transport: string;
  carrier: string;
  items: {sku: string; name: string; expected: number; uom: string; ownership: string; consignment: string}[];
  documents: {name: string; by: string; ref: string; status: AsnDocStatus}[];
}

const ABC_ITEMS = [
  {sku: 'FED-004', name: 'Broiler finisher 50 kg', expected: 500, uom: 'bags', ownership: 'SOR', consignment: 'CN-2501000876'},
  {sku: 'FED-009', name: 'Layer feed 50 kg', expected: 300, uom: 'bags', ownership: 'SOR', consignment: 'CN-2501000876'},
  {sku: 'FED-021', name: 'Calf starter 25 kg', expected: 200, uom: 'bags', ownership: 'Purchase', consignment: 'CN-2501000876'},
];

export const MOCK_ASN_REVIEWS: Record<string, AsnReview> = {
  'ASN-26081': {
    id: 'ASN-26081',
    shipment: 'SHP-2026-101',
    asnRef: 'ASN-261126-041',
    submittedBy: 'ABC Feeds',
    submittedAt: '26 Nov 2026, 08:45',
    vendor: 'ABC Feeds · VND-001',
    po: 'PO-4578',
    from: 'Hyderabad vendor warehouse',
    to: 'Eluru mother warehouse',
    vehicle: 'AP 37 BC 2210 · 3PL',
    driver: 'Ramesh Kumar · 9876543210',
    arrival: '26 Nov 2026, 10:30 AM',
    transport: 'heavy commercial truck',
    carrier: 'Blue Dart',
    items: ABC_ITEMS,
    documents: [
      {name: 'Delivery challan', by: 'Vendor', ref: 'DC-4578.pdf', status: 'Uploaded'},
      {name: 'Tax invoice', by: 'Vendor', ref: 'INV-4578.pdf', status: 'Uploaded'},
      {name: 'Batch COA', by: 'Vendor', ref: 'COA-ABC-2611.pdf', status: 'Uploaded'},
      {name: 'E-way bill', by: 'Vendor', ref: 'EWB-99214418.pdf', status: 'Uploaded'},
      {name: 'LR receipt · required for 3PL', by: 'Vendor / carrier', ref: 'Not uploaded', status: 'Missing'},
    ],
  },
  'ASN-26082': {
    id: 'ASN-26082',
    shipment: 'SHP-2026-102',
    asnRef: 'ASN-261126-042',
    submittedBy: 'Bharat Seeds',
    submittedAt: '26 Nov 2026, 09:20',
    vendor: 'Bharat Seeds · VND-014',
    po: 'PO-4579',
    from: 'Guntur seed plant',
    to: 'Eluru mother warehouse',
    vehicle: 'AP 07 TK 4410 · Own fleet',
    driver: 'Suresh Babu · 9848012345',
    arrival: '26 Nov 2026, 12:15 PM',
    transport: 'medium commercial truck',
    carrier: 'Vendor fleet',
    items: [
      {sku: 'SED-112', name: 'Hybrid maize seed 4 kg', expected: 420, uom: 'packs', ownership: 'Purchase', consignment: 'CN-2501000877'},
      {sku: 'SED-118', name: 'Paddy seed BPT 25 kg', expected: 180, uom: 'bags', ownership: 'SOR', consignment: 'CN-2501000877'},
    ],
    documents: [
      {name: 'Delivery challan', by: 'Vendor', ref: 'DC-4579.pdf', status: 'Uploaded'},
      {name: 'Tax invoice', by: 'Vendor', ref: 'INV-4579.pdf', status: 'Uploaded'},
      {name: 'Seed certificate', by: 'Vendor', ref: 'SC-BS-2611.pdf', status: 'Uploaded'},
      {name: 'E-way bill', by: 'Vendor', ref: 'EWB-99214502.pdf', status: 'Uploaded'},
    ],
  },
};

// ── Vendor ASN list (W5.12) ─────────────────────────────────────────────────
export type AsnStatus = 'Matched' | 'Pending' | 'Unmatched' | 'Converted';
export interface AsnRow {
  id: string;
  vendor: string;
  po: string;
  eta: string;
  status: AsnStatus;
  expectedUnits: string;
  weight: string;
  arrival: string;
  vehicle: string;
  dock: string;
  /** Gate shipment created from this ASN. */
  shipment?: string;
  arrived?: boolean;
}
export const MOCK_ASNS: AsnRow[] = [
  {id: 'ASN-2026-081', vendor: 'ABC Feeds Ltd.', po: 'PO-2026-1234', eta: '10:30 AM', status: 'Matched', expectedUnits: '110 bags', weight: '5,500 kg', arrival: '26 Nov · 10:30 AM', vehicle: 'MH-12-AB-1234', dock: 'Bay 04'},
  {id: 'ASN-2026-082', vendor: 'Bharat Seeds', po: 'PO-2026-1236', eta: '12:15 PM', status: 'Pending', expectedUnits: '600 packs', weight: '3,180 kg', arrival: '26 Nov · 12:15 PM', vehicle: 'AP-07-TK-4410', dock: 'Bay 02'},
  {id: 'ASN-2026-083', vendor: 'NutriCare', po: '—', eta: '01:40 PM', status: 'Unmatched', expectedUnits: '500 drums', weight: '9,200 kg', arrival: '26 Nov · 01:40 PM', vehicle: 'TS-08-UB-4402', dock: 'Bay 01'},
  {id: 'ASN-2026-084', vendor: 'AgroLife', po: 'PO-2026-1229', eta: '09:05 AM', status: 'Converted', shipment: 'SHP-2026-184', arrived: true, expectedUnits: '2,000 bags', weight: '50,000 kg', arrival: '26 Nov · 09:05 AM', vehicle: 'AP-37-BC-2210', dock: 'Bay 03'},
  {id: 'ASN-2026-085', vendor: 'Green Feed', po: 'PO-2026-1240', eta: '03:20 PM', status: 'Matched', expectedUnits: '1,500 bales', weight: '18,000 kg', arrival: '26 Nov · 03:20 PM', vehicle: 'KA-01-MN-7781', dock: 'Bay 05'},
  {id: 'ASN-2026-086', vendor: 'FarmX Nutrients', po: 'PO-2026-1241', eta: '04:10 PM', status: 'Matched', expectedUnits: '240 bags', weight: '6,000 kg', arrival: '26 Nov · 04:10 PM', vehicle: 'AP-16-CX-0091', dock: 'Bay 04'},
  {id: 'ASN-2026-087', vendor: 'Coromandel Agro', po: 'PO-2026-1243', eta: '05:00 PM', status: 'Matched', expectedUnits: '800 bags', weight: '40,000 kg', arrival: '26 Nov · 05:00 PM', vehicle: 'TN-22-AK-3310', dock: 'Bay 02'},
  {id: 'ASN-2026-088', vendor: 'Kisan Crop Care', po: '—', eta: '05:45 PM', status: 'Unmatched', expectedUnits: '320 cans', weight: '1,600 kg', arrival: '26 Nov · 05:45 PM', vehicle: 'AP-39-TR-5521', dock: 'Bay 01'},
];
/** Open POs an unmatched ASN can be matched to. */
export const MOCK_OPEN_POS = ['PO-2026-1244', 'PO-2026-1245', 'PO-2026-1247'];

// ── Gate flow (W5.05 – W5.07) ───────────────────────────────────────────────
export const MOCK_GATE_STEPS = [
  {n: '01', label: 'Shipment', href: '/gate/entry'},
  {n: '02', label: 'Arrival', href: '/gate/entry'},
  {n: '03', label: 'Gross weight', href: '/gate/weighbridge'},
  {n: '04', label: 'Documents', href: '/gate/documents'},
  {n: '05', label: 'Gate pass', href: '/gate/pass'},
  {n: '06', label: 'Receiving', href: '/receiving/verify/SHP-2026-101'},
  {n: '07', label: 'Exit tare', href: '/gate/weighbridge'},
  {n: '08', label: 'Outward pass', href: '/gate/weighbridge'},
] as const;

export const MOCK_GATE_TABS = [
  {label: 'Gate overview', href: '/gate'},
  {label: 'Shipments', href: '/inbound/expected'},
  {label: 'Weighbridge', href: '/gate/weighbridge'},
  {label: 'Dock slots', href: '/gate/dock'},
  {label: 'Vendor ASN', href: '/gate/asn'},
  {label: 'Security log', href: '/gate/security'},
] as const;

export interface GateEntryForm {
  shipment: string;
  po: string;
  vehicle: string;
  vehicleType: string;
  driver: string;
  mobile: string;
  arrival: string; // datetime-local value
  bay: string;
}

export const MOCK_GATE_ENTRY = {
  form: {
    shipment: 'SHP-2026-001',
    po: 'PO-2026-1234',
    vehicle: 'MH-12-AB-1234',
    vehicleType: 'Multi-axle truck',
    driver: 'Rajesh Kumar',
    mobile: '+91 98765 43210',
    arrival: '2025-05-26T11:00',
    bay: 'Inbound Bay 04',
  } as GateEntryForm,
  /** Expected shipments: PO and the vehicle the vendor declared. */
  shipments: [
    {id: 'SHP-2026-001', po: 'PO-2026-1234', vehicle: 'MH-12-AB-1234', cargoKg: 5500},
    {id: 'SHP-2026-002', po: 'PO-2026-1236', vehicle: 'AP-07-TK-4410', cargoKg: 3180},
    {id: 'SHP-2026-003', po: 'PO-2026-1229', vehicle: 'AP-37-BC-2210', cargoKg: 50000},
  ],
  /** Typical unladen weight per vehicle type, used for the provisional net. */
  vehicleTypes: [
    {id: 'Multi-axle truck', tareKg: 8750},
    {id: 'Reefer truck', tareKg: 7200},
    {id: 'Medium commercial truck', tareKg: 5400},
    {id: 'Light commercial vehicle', tareKg: 3100},
  ],
  bays: ['Inbound Bay 01', 'Inbound Bay 02', 'Inbound Bay 03', 'Inbound Bay 04', 'Inbound Bay 05'],
  arrivalQueue: 2,
  scale: {id: 'WB-01', online: true, calibration: 'Valid', method: 'Automatic', entryId: 'GE-2026-0042', grossKg: 14250},
};

export type GateDocStatus = 'Verified' | 'Pending' | 'Blocked';
export interface GateDoc {
  id: string;
  name: string;
  ref: string;
  status: GateDocStatus;
  required: boolean;
  issuedBy: string;
  issuedOn: string;
}
export const MOCK_GATE_DOCS: GateDoc[] = [
  {id: 'po', name: 'Purchase order', ref: 'PO-2026-1234', status: 'Verified', required: true, issuedBy: 'FarmX Procurement', issuedOn: '18 May 2025'},
  {id: 'challan', name: 'Delivery challan', ref: 'DC-88912', status: 'Verified', required: true, issuedBy: 'ABC Feeds Ltd.', issuedOn: '25 May 2025'},
  {id: 'ewb', name: 'E-way bill', ref: 'EWB-99214418', status: 'Pending', required: true, issuedBy: 'GST portal', issuedOn: '25 May 2025'},
  {id: 'invoice', name: 'Tax invoice', ref: 'INV-4578', status: 'Verified', required: false, issuedBy: 'ABC Feeds Ltd.', issuedOn: '25 May 2025'},
  {id: 'lr', name: 'LR copy', ref: 'LR-BD-261126-81', status: 'Verified', required: false, issuedBy: 'Blue Dart', issuedOn: '25 May 2025'},
  {id: 'coa', name: 'Batch COA', ref: 'COA-ABC-2611', status: 'Verified', required: false, issuedBy: 'ABC Feeds QA', issuedOn: '24 May 2025'},
];

export const MOCK_GATE_PASS = {
  id: 'GP-IN-2026-0042',
  warehouse: 'Mother WH – Eluru',
  date: '26 May 2025',
  challan: 'DC-88912',
  verifiedBy: 'Gate supervisor',
};

export const MOCK_SECURITY_LOG = [
  {time: '11:00 AM', vehicle: 'MH-12-AB-1234', event: 'Gate in', by: 'Gate 1 · Prakash', note: 'Plate matched SHP-2026-001'},
  {time: '11:04 AM', vehicle: 'MH-12-AB-1234', event: 'Gross weight', by: 'WB-01 · Automatic', note: '14,250 kg stable'},
  {time: '10:42 AM', vehicle: 'TS-08-UB-4402', event: 'Gate in', by: 'Gate 2 · Imran', note: 'Reefer 3.4°C valid'},
  {time: '10:18 AM', vehicle: 'AP-37-BC-2210', event: 'Gate out', by: 'Gate 1 · Prakash', note: 'Outward pass GP-OUT-2026-0039'},
  {time: '09:55 AM', vehicle: 'KA-01-MN-7781', event: 'Entry refused', by: 'Gate 2 · Imran', note: 'No matching ASN'},
  {time: '09:12 AM', vehicle: 'AP-16-CX-0091', event: 'Gate in', by: 'Gate 1 · Prakash', note: 'Plate matched SHP-2026-099'},
];

// ── Receiving verification + GRN ────────────────────────────────────────────
export const MOCK_RECEIVING_VERIFICATION = {
  id: 'SHP-2026-101',
  vendor: 'ABC Feeds',
  po: 'PO-4578',
  cn: 'CN-2501000876',
  unit: 'bags',
  items: [
    {sku: 'FED-004', name: 'Broiler finisher 50 kg', expected: 500, received: 490, rejected: 3, ownership: 'SOR'},
    {sku: 'FED-009', name: 'Layer feed 50 kg', expected: 300, received: 295, rejected: 1, ownership: 'SOR'},
    {sku: 'FED-021', name: 'Calf starter 25 kg', expected: 200, received: 195, rejected: 1, ownership: 'Purchase'},
  ],
  qc: {
    status: 'Approved',
    id: 'QC-261126-018',
    by: 'Dr. Meera',
    at: '11:35',
    checks: ['Batch & expiry checked', 'Packaging inspected', 'COA matched to batches'],
    quarantine: 'QTN-A01',
    variance: 'VAR-261126-022',
    notes: [
      {sku: 'FED-004', note: '3 bags torn at the stitching, moved to QTN-A01.'},
      {sku: 'FED-009', note: '1 bag wet at the base, moved to QTN-A01.'},
      {sku: 'FED-021', note: '1 bag underweight (23.6 kg), moved to QTN-A01.'},
    ],
  },
  documents: [
    {name: 'Delivery challan', ref: 'DC-4578.pdf · Vendor', checkedBy: 'Aisha · 11:10'},
    {name: 'Tax invoice', ref: 'INV-4578.pdf · Vendor', checkedBy: 'Aisha · 11:12'},
    {name: 'Batch COA', ref: 'COA-ABC-2611.pdf · Vendor', checkedBy: 'Dr. Meera · 11:30'},
    {name: 'E-way bill', ref: 'EWB-99214418.pdf · Vendor', checkedBy: 'Aisha · 11:15'},
    {name: 'LR receipt · 3PL', ref: 'LR-BD-261126-81.pdf · Carrier', checkedBy: 'Aisha · 11:18'},
  ],
  approvedBy: 'Aisha, Warehouse Manager',
  grnSeq: 87,
};

// ── QR labels ───────────────────────────────────────────────────────────────
const QR_HISTORY_NAMES = [
  ['DAP-500', 'DAP Fertilizer 50 kg'],
  ['UR-450', 'Urea 45 kg'],
  ['MOP-250', 'Potash (MOP) 25 kg'],
  ['LF-050', 'Layer Feed 50kg'],
  ['BF-050', 'Broiler Finisher 50kg'],
  ['NDV-1K', 'ND Lasota Vaccine'],
] as const;
export type QrHistoryRow = {sku: string; name: string; cn: string; labels: number; at: string; printed: boolean};
export const MOCK_QR_GENERATED: QrHistoryRow[] = Array.from({length: 18}, (_, i) => {
  const [sku, name] = QR_HISTORY_NAMES[i % QR_HISTORY_NAMES.length]!;
  return {sku, name, cn: `CN-2026-00${String(30 + Math.floor(i / 3)).padStart(2, '0')}`, labels: 40 + ((i * 37) % 220), at: `${String(26 - Math.floor(i / 4)).padStart(2, '0')} Nov 2026`, printed: i < 15};
});

export interface QrProduct {
  sku: string;
  name: string;
  batch: string;
  expiry: string;
  received: number;
  uom: string;
}
export const MOCK_QR_SESSION = {
  cn: 'CN-2026-0048',
  po: 'PO-7845',
  vendor: 'AgroVet India',
  receivedOn: '16 Nov 2026, 10:24 AM',
  products: [
    {sku: 'DAP-500', name: 'DAP Fertilizer', batch: 'B2408', expiry: '25 Mar 2028', received: 200, uom: 'Bags'},
    {sku: 'UR-450', name: 'Urea', batch: 'U2407', expiry: '10 Feb 2028', received: 500, uom: 'Bags'},
    {sku: 'MOP-250', name: 'Potash (MOP)', batch: 'P2409', expiry: '15 Apr 2028', received: 120, uom: 'Bags'},
  ] as QrProduct[],
  /** Other received lines in the same consignment ("Add Product"). */
  extra: [
    {sku: 'SSP-300', name: 'Single Super Phosphate', batch: 'S2411', expiry: '30 Jun 2028', received: 80, uom: 'Bags'},
    {sku: 'ZNS-010', name: 'Zinc Sulphate 10 kg', batch: 'Z2403', expiry: '12 Jan 2028', received: 60, uom: 'Bags'},
  ] as QrProduct[],
  /** Batches that already have labels in the system. */
  duplicateBatches: ['B2408'],
  formats: ['FarmX Standard (SKU+Batch+CN)', 'GS1 DataMatrix (GTIN+Batch+Expiry)', 'Compact (SKU+Serial)'],
  content: [
    {id: 'sku', label: 'SKU / Product Code'},
    {id: 'batch', label: 'Batch No.'},
    {id: 'cn', label: 'Consignment (CN)'},
    {id: 'expiry', label: 'Expiry Date'},
    {id: 'pack', label: 'Pack Level'},
    {id: 'location', label: 'Warehouse / Location'},
  ],
  prefix: 'FX-WH-ELR',
  start: '000001',
};

/** Packaging levels: how many of the level below one label covers. */
export const MOCK_PACK_LEVELS = [
  {id: 'pallet', label: 'Pallet', hint: '1 QR / 10 Cartons', per: 10},
  {id: 'carton', label: 'Carton', hint: '1 QR / 5 Cases', per: 5},
  {id: 'case', label: 'Case', hint: '1 QR / 10 Units', per: 10},
  {id: 'unit', label: 'Unit', hint: '1 QR / Each Unit', per: 1},
] as const;
export type PackLevel = (typeof MOCK_PACK_LEVELS)[number]['id'];

export const MOCK_PRINTERS = [
  {id: 'zd421', label: 'Zebra ZD421 (USB)', paperOutAt: 7},
  {id: 'te244', label: 'TSC TE244 (Network)'},
  {id: 'gk420', label: 'Zebra GK420t (Dock 2)'},
];
export const MOCK_PRINT_OPTIONS = {
  sizes: ['4" × 3" (102 × 76 mm)', '4" × 6" (102 × 152 mm)', '2" × 1" (51 × 25 mm)'],
  qualities: ['203 DPI', '300 DPI', '600 DPI'],
  ranges: ['All Labels', 'Current label only'],
};
export const MOCK_LABEL_PREVIEW = {
  product: 'DAP Fertilizer',
  sku: 'DAP-50KG',
  batch: 'DAP-261105',
  expiry: '15 Nov 2028',
  pack: 'Carton (20 Bags)',
  serialBase: 48291,
  gtin: '18906012345678',
  storage: 'Store in Cool & Dry Place',
  total: 10,
};

// ── Put-away ────────────────────────────────────────────────────────────────
/** QC hold = physically stored, awaiting quality release; On hold = quality hold / rejection; Stored = released. */
export type PutawayStatus = 'Ready' | 'Assigned' | 'QC hold' | 'On hold' | 'Stored';
export interface PutawayTask {
  id: string;
  cn: string;
  product: string;
  batch: string;
  qty: number;
  unit: string;
  storageClass: string;
  temp: string;
  operator: string;
  status: PutawayStatus;
}
export const MOCK_PUTAWAY_TASKS: PutawayTask[] = [
  {id: 'PA-0048', cn: 'CN-2026-0048', product: 'ND LaSota', batch: 'B2408', qty: 188, unit: 'units', storageClass: 'Biologicals · cold', temp: '2–8°C', operator: 'Priyad Sharma', status: 'Ready'},
  {id: 'PA-0049', cn: 'CN-2026-0048', product: 'DAP Fertilizer', batch: 'B2408', qty: 200, unit: 'bags', storageClass: 'Fertilizer · ambient', temp: 'Ambient', operator: 'Ravi Kumar', status: 'Ready'},
  {id: 'PA-0050', cn: 'CN-2026-0047', product: 'Urea', batch: 'U2407', qty: 500, unit: 'bags', storageClass: 'Fertilizer · ambient', temp: 'Ambient', operator: 'Ramesh', status: 'Assigned'},
  {id: 'PA-0051', cn: 'CN-2026-0047', product: 'Potash (MOP)', batch: 'P2409', qty: 120, unit: 'bags', storageClass: 'Fertilizer · ambient', temp: 'Ambient', operator: 'Priyad Sharma', status: 'Ready'},
  {id: 'PA-0052', cn: 'CN-2026-0046', product: 'IBD Gumboro', batch: 'G2402', qty: 96, unit: 'units', storageClass: 'Biologicals · cold', temp: '2–8°C', operator: 'Ravi Kumar', status: 'Ready'},
];
export const MOCK_PUTAWAY_KPIS = {awaiting: 24, assigned: 6, cold: 3, ready: 12};
export const MOCK_PUTAWAY_STEPS = ['Queue', 'Scan product', 'Allocate bin', 'Verify bin', 'Confirm'] as const;

export interface Bin {
  code: string;
  label: string;
  storageClass: string;
  capacity: number;
  occupied: number;
  weightKg: number;
  weightCap: number;
  volume: number;
  volumeCap: number;
  temp: string;
  tempRange: string;
}
/** Candidate bins per storage class; the first compatible one is suggested. */
export const MOCK_BINS: Bin[] = [
  {code: 'C1-R02-S3-B04', label: 'Cold room 1 · rack 02 · shelf 03 · bin 04', storageClass: 'Biologicals · cold', capacity: 500, occupied: 40, weightKg: 4, weightCap: 50, volume: 0.02, volumeCap: 0.25, temp: '3.4°C', tempRange: '2–8°C'},
  {code: 'C1-R03-S1-B06', label: 'Cold room 1 · rack 03 · shelf 01 · bin 06', storageClass: 'Biologicals · cold', capacity: 500, occupied: 0, weightKg: 0, weightCap: 50, volume: 0, volumeCap: 0.25, temp: '3.9°C', tempRange: '2–8°C'},
  {code: 'C2-R01-S2-B06', label: 'Cold room 2 · rack 01 · shelf 02 · bin 06', storageClass: 'Biologicals · cold', capacity: 300, occupied: 210, weightKg: 21, weightCap: 40, volume: 0.105, volumeCap: 0.2, temp: '4.6°C', tempRange: '2–8°C'},
  {code: 'A3-R05-S1-B01', label: 'Ambient zone A3 · rack 05 · level 1 · bay 01', storageClass: 'Fertilizer · ambient', capacity: 900, occupied: 260, weightKg: 13000, weightCap: 45000, volume: 18, volumeCap: 60, temp: '29°C', tempRange: 'Ambient'},
  {code: 'A3-R06-S1-B03', label: 'Ambient zone A3 · rack 06 · level 1 · bay 03', storageClass: 'Fertilizer · ambient', capacity: 900, occupied: 610, weightKg: 30500, weightCap: 45000, volume: 41, volumeCap: 60, temp: '29°C', tempRange: 'Ambient'},
  {code: 'A-R07-S2-B08', label: 'Ambient zone A · rack 07 · shelf 02 · bin 08', storageClass: 'Fertilizer · ambient', capacity: 600, occupied: 120, weightKg: 6000, weightCap: 30000, volume: 8.4, volumeCap: 42, temp: '28°C', tempRange: 'Ambient'},
];
/** kg and m³ per unit for the capacity preview. */
export const MOCK_UNIT_LOAD: Record<string, {kg: number; m3: number}> = {units: {kg: 0.1, m3: 0.0005}, bags: {kg: 50, m3: 0.07}};

// ── Gate document / pass / exit flow (modals over the gate dashboard) ───────
export const MOCK_GATE_FLOW = {
  gateEntry: 'GE-2026-0042',
  vehicle: 'MH-12-AB-1234',
  driver: 'Rajesh Kumar',
  preview: {status: 'Verified against PO', note: 'Uploaded document content shown as a reference in prototype.'},
  approval: {eway: 'EWB-2026-9921', validity: '28 Nov 2026 · valid in sample', driver: 'Verified', remarks: 'All applicable checks passed'},
  block: {
    reasons: ['Missing or invalid transport document', 'Vehicle / plate mismatch', 'Driver licence not valid', 'Seal tampered or missing', 'No matching ASN / PO'],
    holds: ['Security holding area', 'Parking bay P2', 'Outside main gate'],
    remarks: 'Request corrected document from vendor',
    status: 'Blocked · Awaiting corrected documents',
    next: 'Re-verify before issuing gate pass',
  },
  inwardPass: {id: 'GP-IN-2026-0042', site: 'Mother WH – Eluru', grossKg: 14250, bay: 'Inbound Bay 04'},
  handover: {ref: 'RCV-2026-0042', status: 'Unloading complete (demo state)', next: 'Capture empty-vehicle tare at exit'},
  outward: {id: 'GP-OUT-2026-0042', clearance: 'Approved · Empty truck verified'},
  exit: {status: 'Gate out · Completed', audit: 'Entry / gross / receiving / tare / exit retained'},
};

// ── Weighbridge Integration (W5.10) ─────────────────────────────────────────
export const MOCK_WEIGHBRIDGE = {
  scale: 'WB-01',
  health: 'Connected · calibrated',
  vehicle: 'MH-12-AB-1234',
  driver: 'Rajesh Kumar',
  licence: 'DLValid',
  grossKg: 14250,
  grossAt: '11:00 AM, 26 May 2025',
  tareKg: 8750,
  tareAt: '10:40 AM, 26 May 2025',
  declaredKg: 5500,
  /** Allowed variance between measured and declared net weight. */
  tolerances: [
    {id: 'warehouse', label: 'Configured by warehouse', kg: 50},
    {id: 'pct1', label: '±1% of declared (55 kg)', kg: 55},
    {id: 'pct02', label: '±0.2% of declared (11 kg)', kg: 11},
  ],
  /** Reading the scale reports when the tolerance-breach check is run. */
  breachGrossKg: 14100,
  breachAction: 'Hold for supervisor approval / reweigh',
  manualReasons: ['Automatic sensor unavailable', 'Scale communication error', 'Calibration in progress', 'Vehicle overhangs platform'],
  approvers: ['Warehouse supervisor', 'Shift lead', 'Warehouse manager'],
};

// ── Dock Appointment Scheduling (W5.11) ─────────────────────────────────────
export type DockStatus = 'Confirmed' | 'Expected' | 'Delayed';
export interface DockAppointment {
  id: string;
  time: string;
  vendor: string;
  po: string;
  asn: string;
  dock: string;
  status: DockStatus;
}
export const MOCK_DOCK = {
  date: 'Thursday, 26 Nov 2026',
  day: '26 Nov 2026',
  times: ['09:00', '10:30', '12:00', '13:30', '15:00', '16:30'],
  docks: [
    {id: 'Bay 01', label: 'Inbound Bay 01', purpose: 'Ambient receiving'},
    {id: 'Bay 02', label: 'Inbound Bay 02', purpose: 'General cargo'},
    {id: 'Bay 04', label: 'Inbound Bay 04', purpose: 'Inbound weighbridge'},
  ],
  appointments: [
    {id: 'APT-0261', time: '10:30', vendor: 'ABC Feeds Ltd.', po: 'PO-2026-1234', asn: 'ASN-2026-081', dock: 'Bay 04', status: 'Confirmed'},
    {id: 'APT-0262', time: '15:00', vendor: 'Bharat Seeds', po: 'PO-2026-1236', asn: 'ASN-2026-082', dock: 'Bay 02', status: 'Expected'},
    {id: 'APT-0263', time: '13:30', vendor: 'NutriCare', po: 'PO-2026-1244', asn: 'ASN-2026-083', dock: 'Bay 01', status: 'Delayed'},
    {id: 'APT-0264', time: '09:00', vendor: 'Green Feed', po: 'PO-2026-1240', asn: 'ASN-2026-085', dock: 'Bay 02', status: 'Confirmed'},
    {id: 'APT-0265', time: '16:30', vendor: 'FarmX Nutrients', po: 'PO-2026-1241', asn: 'ASN-2026-086', dock: 'Bay 01', status: 'Expected'},
    {id: 'APT-0266', time: '12:00', vendor: 'Kisan Crop Care', po: 'PO-2026-1245', asn: 'ASN-2026-088', dock: 'Bay 04', status: 'Delayed'},
  ] as DockAppointment[],
  /** Vendors with an open PO / ASN that can still be booked. */
  bookable: [
    {vendor: 'ABC Feeds Ltd.', refs: ['PO-2026-1234 / ASN-2026-081', 'PO-2026-1247 / ASN-2026-090']},
    {vendor: 'Coromandel Agro', refs: ['PO-2026-1243 / ASN-2026-087']},
    {vendor: 'Bharat Seeds', refs: ['PO-2026-1236 / ASN-2026-082']},
  ],
};

// ── Receiving W6.10–W6.13 ───────────────────────────────────────────────────
export type QcResult = 'Pass' | 'Review' | 'Fail';
export const MOCK_QC_INSPECTION = {
  shipment: 'SHP-2026-101',
  po: 'PO-4578',
  vendor: 'ABC Feeds',
  received: 500,
  sample: 20,
  damaged: 20,
  checklist: [
    {id: 'pack', item: 'Packaging & seal', note: 'Accepted units intact', result: 'Pass'},
    {id: 'batch', item: 'Batch & expiry', note: 'B2408 · Aug 2027', result: 'Pass'},
    {id: 'qty', item: 'Quantity variance', note: '20 units damaged', result: 'Review'},
    {id: 'coa', item: 'COA', note: 'Certificate matched to batch', result: 'Pass'},
  ] as {id: string; item: string; note: string; result: QcResult}[],
};

export const MOCK_BLIND_RECEIVING = {
  shipment: 'SHP-2026-101',
  dock: 'D-02',
  staging: 'STG-A / 03',
  operator: 'Ravi Kumar',
  /** Batch codes the scanner recognises for this receipt (expected quantities stay hidden). */
  batches: [
    {batch: 'B2408', product: 'Cattle feed supplement'},
    {batch: 'B2409', product: 'Mineral mixture'},
  ],
  counted: {B2408: 20, B2409: 10} as Record<string, number>,
  lastScan: 'B2408 · Unit 020',
};

export const MOCK_DEBIT_NOTE = {
  id: 'DN-2026-0048',
  vendor: 'ABC Feeds',
  shipment: 'SHP-2026-201',
  po: 'PO-4680',
  variance: 'VAR-201',
  reason: 'Shortage / damage',
  lines: [
    {item: 'Cattle feed supplement', qty: 20, rate: 450},
    {item: 'Handling adjustment', qty: 1, rate: 250},
  ],
  evidence: 'VAR-2026-003 · 2 photos',
  remarks: 'Shortage confirmed at receiving dock',
};

export const MOCK_SCORECARD = {
  warehouse: 'Mother WH – Eluru',
  periods: ['November 2026', 'October 2026', 'September 2026'],
  targets: {otif: 95, variance: 2, rejection: 1, expiry: 95, acceptance: 98},
  vendors: {
    'ABC Feeds': {
      'November 2026': {otif: 94, variance: 2.1, rejection: 1.2, expiry: 98, acceptance: 97, rating: 82, claims: 2, overdue: 1, shipments: [
        {id: 'SHP-2026-101', received: '500 units', variance: '20 damaged', qc: 'Conditional acceptance'},
        {id: 'SHP-2026-098', received: '300 units', variance: '0', qc: 'Accepted'},
        {id: 'SHP-2026-091', received: '250 units', variance: '5 short', qc: 'Variance recorded'},
      ]},
      'October 2026': {otif: 96, variance: 1.4, rejection: 0.8, expiry: 97, acceptance: 98, rating: 89, claims: 1, overdue: 0, shipments: [
        {id: 'SHP-2026-084', received: '420 units', variance: '0', qc: 'Accepted'},
        {id: 'SHP-2026-077', received: '380 units', variance: '6 short', qc: 'Variance recorded'},
      ]},
      'September 2026': {otif: 97, variance: 0.9, rejection: 0.5, expiry: 99, acceptance: 99, rating: 93, claims: 0, overdue: 0, shipments: [
        {id: 'SHP-2026-061', received: '500 units', variance: '0', qc: 'Accepted'},
      ]},
    },
    NutriCare: {
      'November 2026': {otif: 88, variance: 2.4, rejection: 0.9, expiry: 96, acceptance: 96, rating: 76, claims: 1, overdue: 1, shipments: [
        {id: 'SHP-2026-203', received: '488 drums', variance: '12 short', qc: 'Variance recorded'},
        {id: 'SHP-2026-096', received: '200 drums', variance: '0', qc: 'Accepted'},
      ]},
      'October 2026': {otif: 91, variance: 1.8, rejection: 0.7, expiry: 97, acceptance: 97, rating: 84, claims: 0, overdue: 0, shipments: [{id: 'SHP-2026-079', received: '300 drums', variance: '0', qc: 'Accepted'}]},
      'September 2026': {otif: 93, variance: 1.2, rejection: 0.4, expiry: 98, acceptance: 98, rating: 88, claims: 0, overdue: 0, shipments: [{id: 'SHP-2026-064', received: '250 drums', variance: '0', qc: 'Accepted'}]},
    },
    AgroLife: {
      'November 2026': {otif: 97, variance: 2.0, rejection: 0.3, expiry: 99, acceptance: 99, rating: 91, claims: 1, overdue: 0, shipments: [{id: 'SHP-2026-204', received: '2,040 bags', variance: '40 excess', qc: 'Held · credit note'}]},
      'October 2026': {otif: 98, variance: 0.6, rejection: 0.2, expiry: 99, acceptance: 99, rating: 95, claims: 0, overdue: 0, shipments: [{id: 'SHP-2026-081', received: '1,800 bags', variance: '0', qc: 'Accepted'}]},
      'September 2026': {otif: 96, variance: 0.8, rejection: 0.4, expiry: 98, acceptance: 99, rating: 92, claims: 0, overdue: 0, shipments: [{id: 'SHP-2026-066', received: '1,500 bags', variance: '0', qc: 'Accepted'}]},
    },
  } as Record<string, Record<string, {otif: number; variance: number; rejection: number; expiry: number; acceptance: number; rating: number; claims: number; overdue: number; shipments: {id: string; received: string; variance: string; qc: string}[]}>>,
};

// ── Put-away queue extras (W8.01 filter / assign, W8.02 manual QR) ──────────
/** Receipt date, full product name and expiry per put-away task. */
export const MOCK_PUTAWAY_TASK_INFO: Record<string, {receivedOn: string; productName: string; expiry: string}> = {
  'PA-0048': {receivedOn: '18 Nov 2026', productName: 'ND LaSota vaccine', expiry: '31 Mar 2027'},
  'PA-0049': {receivedOn: '18 Nov 2026', productName: 'DAP Fertilizer', expiry: '25 Mar 2028'},
  'PA-0050': {receivedOn: '17 Nov 2026', productName: 'Urea', expiry: '10 Feb 2028'},
  'PA-0051': {receivedOn: '17 Nov 2026', productName: 'Potash (MOP)', expiry: '15 Apr 2028'},
  'PA-0052': {receivedOn: '16 Nov 2026', productName: 'IBD Gumboro vaccine', expiry: '28 Feb 2027'},
};
export const MOCK_PUTAWAY_OPERATORS = ['Priyad Sharma', 'Ravi Kumar', 'Ramesh', 'Anita Rao'];
export const MOCK_PUTAWAY_PRIORITIES = ['High · cold chain', 'Normal', 'Low'];
export const MOCK_PUTAWAY_SCAN_REASONS = ['Scanner unavailable', 'Label damaged', 'Low light'];
/** Display labels for the queue filter selects. */
export const MOCK_PUTAWAY_STORAGE_LABELS: Record<string, string> = {'Biologicals · cold': 'Cold / Biologicals', 'Fertilizer · ambient': 'Ambient / Fertilizer'};
export const MOCK_PUTAWAY_STATUS_LABELS: Record<PutawayStatus, string> = {Ready: 'Ready to scan', Assigned: 'Assigned', 'QC hold': 'Stored · QC hold', 'On hold': 'Quality hold', Stored: 'Stored'};

// ── Put-away allocation, verification and quality release (W8.03 – W8.05) ──
export const MOCK_PUTAWAY_OVERRIDE_REASONS = ['Aisle temporarily blocked', 'Recommended bin blocked for maintenance', 'Consolidate with existing batch', 'Closer to dispatch staging', 'Recommended bin physically full'];
export const MOCK_PUTAWAY_APPROVERS = ['Warehouse manager', 'Shift supervisor', 'Inventory controller'];
/** Who signs off for each approver role in the demo. */
export const MOCK_PUTAWAY_APPROVER_NAMES: Record<string, string> = {'Warehouse manager': 'FarmX Manager', 'Shift supervisor': 'Arjun Mehta', 'Inventory controller': 'Kavitha Reddy'};
export const MOCK_PUTAWAY_DEVIATION_REASONS = ['Assigned bin inaccessible', 'Allocated bin occupied / blocked', 'Allocated bin damaged', 'Temperature alarm at allocated bin', 'Access blocked by equipment'];
export const MOCK_PUTAWAY_HOLD_REASONS = ['Temperature excursion requires review', 'Temperature excursion in transit', 'Damaged packaging', 'COA / documents pending', 'Sample sent to lab', 'Batch / expiry mismatch'];
/** Inspection outcomes; only the "Passed" ones allow a release. */
export const MOCK_PUTAWAY_INSPECTION_RESULTS = ['Passed', 'Passed with remarks', 'Failed', 'Pending lab result'];
