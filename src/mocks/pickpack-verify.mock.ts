/** Demo data for Picking & Packing 06.xx: Pick Quantity Verification, Weight & Dimension Check, Picking Review, Picking Exceptions. */

/* ---------- Pick Quantity Verification ---------- */
export type VerifyItem = {sku: string; name: string; barcode: string; required: number; scanned: number; unit: string; emoji: string};
export type CartonId = 'carton' | 'crate' | 'insulated';
export const MOCK_VERIFY = {
  order: 'ORD-45873',
  task: 'PK-1021',
  lastScan: {sku: 'FX-VAC-021', barcode: '8906123456789'},
  items: [
    {sku: 'FX-VAC-021', name: 'Pet Vaccine · 100 ml', barcode: '8906123456789', required: 40, scanned: 40, unit: 'Vials', emoji: '💉'},
    {sku: 'FX-CRP-011', name: 'Crop Care 1L', barcode: '8906123456790', required: 24, scanned: 24, unit: 'Bottles', emoji: '🧴'},
    {sku: 'FX-NPK-005', name: 'NPK Fertilizer · 500 g', barcode: '8906123456791', required: 10, scanned: 10, unit: 'Bags', emoji: '🛍️'},
    {sku: 'FX-DRP-033', name: 'Drip Irrigation Kit', barcode: '8906123456792', required: 12, scanned: 10, unit: 'Kits', emoji: '🚿'},
  ] as VerifyItem[],
  /** "Total Qty 80 Vials" in the Figma summary (vials-equivalent count shown as-is). */
  totalQty: '80 Vials',
  cartons: [
    {id: 'carton', label: 'Carton Box', note: '(Standard Packing)'},
    {id: 'crate', label: 'Crate', note: '(Bulk / Heavy)'},
    {id: 'insulated', label: 'Insulated Box', note: '(Cold-chain)'},
  ] as {id: CartonId; label: string; note: string}[],
  cartonId: 'carton' as CartonId,
  rules: [
    {id: 'capacity', label: 'Item count within carton capacity', ok: true},
    {id: 'hazard', label: 'No restricted hazardous item', ok: true},
    {id: 'allowed', label: 'Packaging type allowed for all items', ok: true},
    {id: 'cold', label: 'Cold-chain required (Pet Vaccine)', ok: false},
    {id: 'fragile', label: 'Fragile handling required (Vials)', ok: true},
  ],
  recommended: {name: 'Medium Carton (M)', dims: 'L 40 cm × W 30 cm × H 30 cm', capacity: 'Capacity: up to 100 vials / 25 kg'},
  flags: [
    {id: 'fragile', label: 'Fragile', on: true},
    {id: 'cold', label: 'Cold-chain (2–8°C)', on: true},
    {id: 'standard', label: 'Standard Handling', on: false},
  ],
  materials: [
    {label: 'Inner protection (Bubble wrap / Cushion)', on: true},
    {label: 'Temperature liner (Cold-chain)', on: true},
    {label: 'Void fill (Paper / Air pillow)', on: true},
    {label: 'Fragile label (Handle with care)', on: false},
    {label: 'Seal tape (Branded / Tamper-evident)', on: false},
  ],
};
export type VerifyStatic = typeof MOCK_VERIFY;

/* ---------- Weight & Dimension Check ---------- */
export const MOCK_WEIGHT = {
  weight: 12.48,
  weightRange: [12.0, 13.0] as [number, number],
  dims: {l: 48.0, w: 32.0, h: 28.0},
  dimRange: {l: [47.0, 49.0], w: [31.0, 33.0], h: [27.0, 29.0]} as Record<'l' | 'w' | 'h', [number, number]>,
  /** Standard (nominal) carton size the variance alert compares against. */
  nominal: {l: 47.0, w: 32.0, h: 28.0} as Record<'l' | 'w' | 'h', number>,
  divisor: 5000,
  shipment: [
    ['Order', 'ORD-45873'],
    ['Picking Task', 'PK-1021'],
    ['SKU (Product)', 'Hybrid Maize Seeds'],
    ['Carton No.', 'CTN-004 / 008'],
    ['Assigned Pallet', 'PLT-042'],
    ['Batch', 'BCH-47211'],
    ['Req. Quantity', '80 Vials'],
    ['Packaging Type', 'Carton (RSC)'],
  ] as [string, string][],
  photos: ['/Forklift with Pallets (2).png', '/Forklift with Pallets (3).png', '/Inbound operations hero.png'],
  stationPhoto: '/Forklift with Pallets (4).png',
};
export type WeightData = typeof MOCK_WEIGHT;

/* ---------- Picking Review ---------- */
export type ReviewLine = {name: string; sku: string; pack: string; requested: number; picked: number; unit: string; status: 'exact' | 'shortfall' | 'substituted'; emoji: string};
export const MOCK_REVIEW = {
  order: {id: 'ORD-45873', customer: 'Andhra Agri Traders', type: 'Prepaid', priority: 'High', route: 'RT-ELU-04', lines: 5, created: 'Jun 18, 10:24 AM', status: 'Picked · Ready for Packing'},
  picker: {name: 'Rohan Kumar', id: 'WH-OP-017', pickedAt: 'Jun 18, 03:12 PM', duration: '24 min'},
  lines: [
    {name: 'Hybrid Maize Seeds', sku: 'HY-MZ-001', pack: '10 kg bag', requested: 120, picked: 120, unit: 'bags', status: 'exact', emoji: '🌽'},
    {name: 'Pet Vaccine (PPR)', sku: 'PV-100', pack: '100 ml', requested: 80, picked: 80, unit: 'vials', status: 'exact', emoji: '💉'},
    {name: 'NPK Fertilizer (19:19:19)', sku: 'NPK-1919', pack: '50 kg bag', requested: 160, picked: 160, unit: 'bags', status: 'exact', emoji: '🌱'},
    {name: 'Wheat Seeds (HD-2967)', sku: 'WS-HD-2967', pack: '20 kg bag', requested: 210, picked: 200, unit: 'bags', status: 'shortfall', emoji: '🌾'},
    {name: 'Drip Irrigation Kit (16 mm)', sku: 'DRIP-16', pack: '1 kit', requested: 12, picked: 12, unit: 'kits', status: 'substituted', emoji: '🚿'},
  ] as ReviewLine[],
  pallet: {id: 'PLT-042', type: 'Standard Pallet', bin: 'Cold B1-01', scanTime: 'Jun 18, 03:05 PM', photo: '/Forklift with Pallets (3).png'},
  exceptions: [
    {title: 'Shortfall – Wheat Seeds', note: 'Requested 210 · Picked 200 (-10)', status: 'Resolved'},
    {title: 'Substitution – Drip Irrigation Kit', note: 'Original: DRIP-16 → Substitute: DRIP-16B', status: 'Approved'},
  ],
  checklist: ['All items picked and quantities verified', 'Exceptions reviewed and resolved', 'Pallet / cart scanned and confirmed'],
  accuracy: '98.3%',
};
export type ReviewStatic = typeof MOCK_REVIEW;

/* ---------- Picking Exceptions ---------- */
export type ExceptionType = 'short' | 'sku' | 'damaged';
export const MOCK_EXCEPTION = {
  task: 'PK-1021',
  types: [
    {id: 'short', label: 'Short Quantity'},
    {id: 'sku', label: 'Wrong SKU / Batch'},
    {id: 'damaged', label: 'Damaged Item'},
  ] as {id: ExceptionType; label: string}[],
  reference: 'ORD-45873 / PK-1021',
  product: 'Pet Vaccine · BCH-47211',
  expected: 80,
  available: 74,
  unit: 'vials',
  reason: 'Physical stock in assigned pallet is six units fewer than system inventory. Request allocation review and cycle count.',
  steps: [
    {title: 'Submit Exception', note: 'Operator submits discrepancy and evidence'},
    {title: 'Warehouse Review', note: 'Supervisor validates quantity and stock trail'},
    {title: 'Allocation Resolution', note: 'System allocates alternate eligible stock only if approved'},
    {title: 'Resume & Re-scan', note: 'Picking continues with verified replacement'},
  ],
  rule: 'Critical rule: no manual FEFO selection; blocked inventory cannot be dispatched. An unresolved exception holds packing.',
};
export type ExceptionStatic = typeof MOCK_EXCEPTION;
export type ExceptionRecord = {
  id: string;
  type: ExceptionType;
  reference: string;
  product: string;
  expected: number;
  available: number;
  shortage: number;
  unit: string;
  reason: string;
  evidence: string[];
  status: 'Submitted';
  at: string;
};
