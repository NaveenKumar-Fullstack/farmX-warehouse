/**
 * Mock data for the Figma "Batch & Location" family:
 * 126 Batch & Location · 115 Batch Traceability Details · 128 Stock Movement ·
 * 116 Warehouse Storage Grid · 117 Bin Transfer & Location Move.
 */

// ── 126 · Batch & Location ─────────────────────────────────────────────────────
export type CoaStatus = 'Valid' | 'Pending' | 'Expired';
export type BatchRow = {
  batch: string;
  item: string;
  sku: string;
  /** Short label printed on the product tile (NPK, UREA, DAP…) and its tint. */
  tag: string;
  tagSub: string;
  tint: 'green' | 'blue' | 'orange' | 'purple' | 'amber';
  qty: number;
  location: string;
  zone: string;
  mfg: string;
  expiry: string;
  /** ISO dates used for sorting / expiry grouping. */
  mfgIso: string;
  expiryIso: string;
  coa: CoaStatus;
  manufacturer: string;
  po: string;
  poDate: string;
  grn: string;
  grnDate: string;
  qc: string;
  qcDate: string;
  putawayDate: string;
};

const b = (
  batch: string,
  item: string,
  sku: string,
  tag: string,
  tagSub: string,
  tint: BatchRow['tint'],
  qty: number,
  location: string,
  mfgIso: string,
  expiryIso: string,
  coa: CoaStatus,
  manufacturer: string,
  seq: number,
): BatchRow => {
  const d = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'});
  const plus = (iso: string, n: number) => {
    const x = new Date(`${iso}T00:00:00Z`);
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  };
  return {
    batch,
    item,
    sku,
    tag,
    tagSub,
    tint,
    qty,
    location,
    zone: location.split(' - ')[0],
    mfg: d(mfgIso),
    expiry: d(expiryIso),
    mfgIso,
    expiryIso,
    coa,
    manufacturer,
    po: `PO-${77421 - seq * 7}`,
    poDate: d(mfgIso),
    grn: `GRN-${11234 - seq * 5}`,
    grnDate: d(plus(mfgIso, 1)),
    qc: `QC-${9087 - seq * 3}`,
    qcDate: d(plus(mfgIso, 1)),
    putawayDate: d(plus(mfgIso, 2)),
  };
};

export const MOCK_BATCHES: BatchRow[] = [
  b('BCH-28467', 'NPK 19:19:19', 'FTX-NPK-001', 'NPK', '19:19:19', 'green', 4800, 'A1 - R03 - B05', '2025-01-12', '2027-01-12', 'Valid', 'IFFCO', 0),
  b('BCH-28466', 'Urea (45% N)', 'FTX-URE-045', 'UREA', '45% N', 'blue', 6000, 'A1 - R02 - B08', '2025-01-10', '2027-01-10', 'Valid', 'NFL', 1),
  b('BCH-28465', 'DAP 18:46:00', 'FTX-DAP-1846', 'DAP', '18:46', 'orange', 3200, 'A2 - R01 - B03', '2025-01-08', '2027-01-08', 'Valid', 'Coromandel International', 2),
  b('BCH-28464', 'Potash (MOP)', 'FTX-MOP-060', 'MOP', 'Potash', 'purple', 2400, 'B1 - R04 - B02', '2025-01-05', '2026-01-05', 'Pending', 'IPL', 3),
  b('BCH-28463', 'Zinc Sulphate', 'FTX-ZNS-021', 'ZINC', 'Sulphate', 'green', 1800, 'B1 - R03 - B06', '2025-01-03', '2026-01-03', 'Valid', 'Aries Agro', 4),
  b('BCH-28462', 'SSP (16% P)', 'FTX-SSP-016', 'SSP', '16% P', 'amber', 5200, 'A2 - R02 - B01', '2024-12-28', '2026-12-28', 'Valid', 'Coromandel International', 5),
  b('BCH-28461', 'Calcium Nitrate', 'FTX-CAN-155', 'CN', 'Calcium', 'blue', 1450, 'B2 - R01 - B04', '2024-12-22', '2025-12-30', 'Pending', 'Yara', 6),
  b('BCH-28460', 'NPK 12:32:16', 'FTX-NPK-123', 'NPK', '12:32:16', 'green', 3900, 'A1 - R04 - B02', '2024-12-18', '2026-12-18', 'Valid', 'IFFCO', 7),
  b('BCH-28459', 'Boron 20%', 'FTX-BOR-020', 'B', 'Boron', 'purple', 640, 'B2 - R02 - B07', '2024-12-12', '2025-12-28', 'Expired', 'Aries Agro', 8),
  b('BCH-28458', 'Urea (46% N)', 'FTX-URE-046', 'UREA', '46% N', 'blue', 7200, 'A1 - R01 - B06', '2024-12-08', '2026-12-08', 'Valid', 'NFL', 9),
  b('BCH-28457', 'Magnesium Sulphate', 'FTX-MGS-098', 'MGS', 'Mg 9.6%', 'amber', 980, 'B1 - R02 - B05', '2024-12-02', '2025-12-20', 'Valid', 'Tata Chemicals', 10),
  b('BCH-28456', 'DAP 18:46:00', 'FTX-DAP-1846', 'DAP', '18:46', 'orange', 2750, 'A2 - R03 - B08', '2024-11-26', '2026-11-26', 'Pending', 'Coromandel International', 11),
  b('BCH-28455', 'Potash (MOP)', 'FTX-MOP-060', 'MOP', 'Potash', 'purple', 3100, 'B1 - R04 - B03', '2024-11-20', '2026-05-20', 'Valid', 'IPL', 12),
  b('BCH-28454', 'Ferrous Sulphate', 'FTX-FES-019', 'FE', 'Ferrous', 'green', 560, 'B2 - R03 - B01', '2024-11-14', '2026-01-14', 'Valid', 'Aries Agro', 13),
  b('BCH-28453', 'NPK 19:19:19', 'FTX-NPK-001', 'NPK', '19:19:19', 'green', 4100, 'A1 - R03 - B04', '2024-11-08', '2026-11-08', 'Valid', 'IFFCO', 14),
];

export const MOCK_BATCH_KPIS = {
  totalBatches: 2846,
  totalBatchesDelta: '+4.2%',
  totalQty: 124560,
  nearExpiry: 136,
  coaCompliant: 97.8,
};

// ── 115 · Batch Traceability Details ─────────────────────────────────────────────
export const MOCK_TRACE_DETAIL = {
  id: 'BCH-2409-1187',
  category: 'Fertilizer',
  product: 'NPK 19:19:19 (Water Soluble)',
  description: 'Balanced NPK for all crops',
  sku: 'NPK-191919-25KG',
  manufacturer: 'Coromandel International Ltd.',
  expiry: '30 Sep 2026',
  expiryLeft: '18 Months Left',
  ownership: 'SOR',
  grn: 'GRN-004981',
  received: '12 Sep 2024',
  locationPath: ['WH-01', 'Zone A', 'Rack R-04', 'Bin B-03'],
  journey: [
    {title: 'Manufacturer', ref: 'Coromandel Intl. Ltd.', at: '05 Sep 2024, 10:20', icon: 'factory'},
    {title: 'Vendor ASN', ref: 'ASN-77021', at: '08 Sep 2024, 14:35', icon: 'swap'},
    {title: 'Quality Control / COA', ref: 'QC-PASS | COA-5567', at: '09 Sep 2024, 11:20', icon: 'shield'},
    {title: 'GRN', ref: 'GRN-004981', at: '12 Sep 2024, 09:10', icon: 'box'},
    {title: 'QR / Pallet', ref: 'PLT-009872', at: '12 Sep 2024, 09:25', icon: 'qr'},
    {title: 'Storage Bin', ref: 'WH-01 / R-04 / B-03', at: '12 Sep 2024, 10:05', icon: 'pin'},
    {title: 'Reserved Prepaid Order', ref: 'ORD-PRP-44821', at: '15 Jan 2025, 16:40', icon: 'cart'},
  ],
  audit: [
    {event: 'GRN Receipt', ref: 'GRN-004981', from: 'Vendor', to: 'WH-01', qty: '2,000 Bags', at: '12 Sep 2024, 09:10'},
    {event: 'QC Approved', ref: 'QC-009472', from: 'QC Zone', to: '', qty: '2,000 Bags', at: '12 Sep 2024, 10:15'},
    {event: 'Putaway', ref: 'PUT-013987', from: 'QC', to: 'R-04 / B-03', qty: '2,000 Bags', at: '12 Sep 2024, 10:05'},
    {event: 'Reservation', ref: 'RES-004321', from: 'R-04 / B-03', to: '', qty: '400 Bags', at: '15 Jan 2025, 16:40'},
    {event: 'Dispatch', ref: 'DISP-77456', from: 'R-04 / B-03', to: 'Outward', qty: '400 Bags', at: '16 Jan 2025, 09:30'},
  ],
  documents: [
    {name: 'COA-5567.pdf', size: '1.2 MB'},
    {name: 'ASN-77021.pdf', size: '320 KB'},
    {name: 'GRN-004981.pdf', size: '410 KB'},
    {name: 'QC-Report.pdf', size: '620 KB'},
  ],
  warehouse: {wh: 'WH-01', zone: 'Zone A', rack: 'R-04', bin: 'B-03', pallet: 'PLT- 009872', qty: '1,600 Bags', binCode: 'B04-02-03'},
  status: {state: 'Active', received: '2,000 Bags', available: '1,600 Bags', reserved: '400 Bags', dispatched: '400 Bags', pct: 80},
};
export type TraceDetail = typeof MOCK_TRACE_DETAIL;

// ── 128 · Stock Movement ─────────────────────────────────────────────────────────
export type MovementType = 'Adjustment' | 'Outbound' | 'Transfer' | 'Inward' | 'Cycle Count';
export type MovementRow = {
  id: string;
  at: string; // ISO local timestamp
  type: MovementType;
  source: string;
  destination: string;
  qty: number;
  user: string;
  ref: string;
  sku: string;
  item: string;
  batch: string;
};

const SKU = 'FTX-TOM-001';
const ITEM = 'Tomato Seeds (Hybrid)';
const BATCH = 'BT-24-0567';
const A = 'WH-A · Z1 · R1 · B04';
type Seed = [string, MovementType, string, string, number, string, string];
/** 36 movements of FTX-TOM-001 / BT-24-0567 in Jan 2025 (first ten are the Figma rows). */
const SEEDS: Seed[] = [
  ['2025-01-24T14:32:18', 'Adjustment', A, A, 200, 'A. Verma', 'ADJ-00291'],
  ['2025-01-24T11:08:45', 'Outbound', A, 'Customer', -5000, 'R. Sharma', 'SO-014722'],
  ['2025-01-23T16:21:09', 'Transfer', A, 'WH-B · Z2 · R3 · B11', -3000, 'P. Singh', 'TRF-00865'],
  ['2025-01-22T10:24:37', 'Inward', 'Supplier', A, 24000, 'S. Kumar', 'GRN-000458'],
  ['2025-01-20T15:46:12', 'Outbound', A, 'Customer', -8000, 'R. Sharma', 'SO-014701'],
  ['2025-01-18T13:15:26', 'Transfer', A, 'WH-C · Z1 · R2 · B07', -2000, 'P. Singh', 'TRF-00857'],
  ['2025-01-16T09:28:54', 'Inward', 'Supplier', A, 18000, 'S. Kumar', 'GRN-000444'],
  ['2025-01-14T17:03:11', 'Cycle Count', A, A, 0, 'A. Verma', 'CC-00329'],
  ['2025-01-12T11:40:22', 'Outbound', A, 'Customer', -10000, 'R. Sharma', 'SO-014660'],
  ['2025-01-10T09:12:05', 'Inward', 'Supplier', A, 24000, 'S. Kumar', 'GRN-000430'],
  ['2025-01-10T08:02:41', 'Outbound', A, 'Customer', -1200, 'R. Sharma', 'SO-014651'],
  ['2025-01-09T18:22:10', 'Adjustment', A, A, -150, 'A. Verma', 'ADJ-00284'],
  ['2025-01-09T12:45:33', 'Inward', 'Supplier', 'WH-A · Z1 · R2 · B02', 6000, 'S. Kumar', 'GRN-000422'],
  ['2025-01-09T10:05:17', 'Transfer', 'WH-A · Z1 · R2 · B02', A, 4000, 'P. Singh', 'TRF-00849'],
  ['2025-01-08T16:40:02', 'Outbound', A, 'Customer', -2500, 'R. Sharma', 'SO-014633'],
  ['2025-01-08T11:12:48', 'Inward', 'Supplier', A, 3000, 'S. Kumar', 'GRN-000417'],
  ['2025-01-07T17:55:29', 'Outbound', A, 'Customer', -1800, 'M. Reddy', 'SO-014618'],
  ['2025-01-07T09:31:14', 'Transfer', A, 'WH-B · Z1 · R1 · B03', -1500, 'P. Singh', 'TRF-00841'],
  ['2025-01-06T15:20:51', 'Inward', 'Supplier', A, 5000, 'S. Kumar', 'GRN-000409'],
  ['2025-01-06T10:44:36', 'Adjustment', A, A, 80, 'A. Verma', 'ADJ-00279'],
  ['2025-01-05T18:10:09', 'Outbound', A, 'Customer', -3200, 'R. Sharma', 'SO-014597'],
  ['2025-01-05T12:02:57', 'Inward', 'Supplier', A, 2400, 'S. Kumar', 'GRN-000401'],
  ['2025-01-04T16:35:44', 'Outbound', A, 'Customer', -900, 'M. Reddy', 'SO-014583'],
  ['2025-01-04T09:48:20', 'Transfer', 'WH-C · Z1 · R2 · B07', A, 1200, 'P. Singh', 'TRF-00833'],
  ['2025-01-03T17:27:13', 'Inward', 'Supplier', A, 3600, 'S. Kumar', 'GRN-000396'],
  ['2025-01-03T13:14:02', 'Outbound', A, 'Customer', -2200, 'R. Sharma', 'SO-014569'],
  ['2025-01-03T08:50:38', 'Cycle Count', A, A, 0, 'A. Verma', 'CC-00321'],
  ['2025-01-02T18:06:25', 'Outbound', A, 'Customer', -1600, 'M. Reddy', 'SO-014552'],
  ['2025-01-02T14:39:51', 'Inward', 'Supplier', A, 4200, 'S. Kumar', 'GRN-000388'],
  ['2025-01-02T10:22:47', 'Adjustment', A, A, -60, 'A. Verma', 'ADJ-00271'],
  ['2025-01-02T08:15:30', 'Transfer', A, 'WH-A · Z2 · R4 · B05', -800, 'P. Singh', 'TRF-00826'],
  ['2025-01-01T19:44:16', 'Outbound', A, 'Customer', -2100, 'R. Sharma', 'SO-014540'],
  ['2025-01-01T16:28:03', 'Inward', 'Supplier', A, 2800, 'S. Kumar', 'GRN-000381'],
  ['2025-01-01T13:02:59', 'Outbound', A, 'Customer', -1400, 'M. Reddy', 'SO-014531'],
  ['2025-01-01T10:37:42', 'Inward', 'Supplier', A, 1900, 'S. Kumar', 'GRN-000376'],
  ['2025-01-01T08:11:08', 'Outbound', A, 'Customer', -700, 'R. Sharma', 'SO-014524'],
];
/** Movements of other SKUs / months — hidden by the default SKU, batch and date filters. */
const OTHER: Seed[] = [
  ['2025-01-21T12:10:44', 'Inward', 'Supplier', 'WH-B · Z2 · R3 · B11', 9000, 'S. Kumar', 'GRN-000452'],
  ['2025-01-19T15:33:21', 'Outbound', 'WH-B · Z2 · R3 · B11', 'Customer', -4000, 'M. Reddy', 'SO-014712'],
  ['2025-01-15T11:05:09', 'Transfer', 'WH-C · Z1 · R2 · B07', 'WH-A · Z1 · R1 · B04', 1500, 'P. Singh', 'TRF-00853'],
  ['2024-12-28T10:44:00', 'Inward', 'Supplier', A, 12000, 'S. Kumar', 'GRN-000361'],
  ['2024-12-20T16:18:35', 'Outbound', A, 'Customer', -6000, 'R. Sharma', 'SO-014488'],
  ['2024-12-12T09:52:13', 'Cycle Count', A, A, 0, 'A. Verma', 'CC-00311'],
];
const OTHER_ITEMS: [string, string, string][] = [
  ['FTX-CHL-014', 'Chilli Seeds (Teja)', 'BT-24-0611'],
  ['FTX-CHL-014', 'Chilli Seeds (Teja)', 'BT-24-0611'],
  ['FTX-OKR-007', 'Okra Seeds', 'BT-24-0588'],
  [SKU, ITEM, 'BT-24-0532'],
  [SKU, ITEM, 'BT-24-0532'],
  [SKU, ITEM, BATCH],
];

export const MOCK_MOVEMENTS: MovementRow[] = [
  ...SEEDS.map(([at, type, source, destination, qty, user, ref], i) => ({id: `MV-${1000 + i}`, at, type, source, destination, qty, user, ref, sku: SKU, item: ITEM, batch: BATCH})),
  ...OTHER.map(([at, type, source, destination, qty, user, ref], i) => ({id: `MV-${2000 + i}`, at, type, source, destination, qty, user, ref, sku: OTHER_ITEMS[i][0], item: OTHER_ITEMS[i][1], batch: OTHER_ITEMS[i][2]})),
];

export const MOCK_MOVEMENT_KPIS = {
  total: 36,
  inCount: 18,
  inUnits: 42800,
  outCount: 17,
  outUnits: 40200,
  net: 2600,
  documents: 36,
};

export const MOVEMENT_SKUS = [`${SKU} – Tomato Seeds (Hybrid)`, 'FTX-CHL-014 – Chilli Seeds (Teja)', 'FTX-OKR-007 – Okra Seeds'];
export const MOVEMENT_BATCHES = [BATCH, 'BT-24-0532', 'BT-24-0611', 'BT-24-0588'];
export const DATE_RANGES = ['01 Jan 2025 – 31 Jan 2025', '01 Dec 2024 – 31 Dec 2024', 'All Dates'] as const;

// ── 116 · Warehouse Storage Grid ─────────────────────────────────────────────────
export type ZoneKind = 'Cold Room' | 'Ambient' | 'Rx Cage' | 'Quarantine';
export type Pallet = {pallet: string; product: string; batch: string; qty: number; condition: string};
export type GridCell = {
  code: string;
  row: number; // 1..8
  col: number; // 1..8
  capacity: number;
  used: number;
  temperature: string;
  productClass: string;
  pallets: Pallet[];
};
export type StorageZoneGrid = {id: string; kind: ZoneKind; temperature: string; productClass: string; cells: GridCell[]};

/** Occupied (row → columns) per zone; Z1 is the Figma pattern. */
const OCCUPIED: Record<string, Record<number, number[]>> = {
  Z1: {1: [2, 6], 2: [1, 3], 3: [2, 3, 6, 8], 4: [2, 6], 5: [2, 3, 6, 8], 6: [2, 6], 7: [2, 6], 8: [2, 3, 6, 8]},
  Z2: {1: [1, 4, 5], 2: [2, 7], 3: [1, 3, 8], 4: [4, 5, 6], 5: [2], 6: [1, 7, 8], 7: [3, 4], 8: [5, 6]},
  Z3: {1: [3], 2: [3, 4], 3: [5], 4: [1, 8], 5: [4], 6: [2, 6], 7: [7], 8: [1]},
  Z4: {1: [8], 2: [2], 3: [], 4: [5], 5: [], 6: [3], 7: [], 8: [7]},
};
const ZONE_META: [string, ZoneKind, string, string][] = [
  ['Z1', 'Cold Room', '3.4°C', 'Biologicals'],
  ['Z2', 'Ambient', '26.1°C', 'Fertilizers'],
  ['Z3', 'Rx Cage', '22.8°C', 'Controlled Rx'],
  ['Z4', 'Quarantine', '24.5°C', 'On hold'],
];
const PRODUCTS: Record<ZoneKind, [string, string][]> = {
  'Cold Room': [
    ['Pet Vaccine', 'BCH-47211'],
    ['Poultry Vaccine', 'BCH-47302'],
    ['Bio-Fungicide', 'BCH-46118'],
  ],
  Ambient: [
    ['NPK 19:19:19', 'BCH-28467'],
    ['Urea (45% N)', 'BCH-28466'],
    ['DAP 18:46:00', 'BCH-28465'],
  ],
  'Rx Cage': [
    ['Oxytetracycline Inj.', 'BCH-51840'],
    ['Ivermectin 1%', 'BCH-51922'],
  ],
  Quarantine: [
    ['Maize Seeds', 'BCH-99151'],
    ['Mineral Premix', 'BCH-44211'],
  ],
};

/** Bin code: B{col}-{level pair}-{0405}, e.g. column 1 / row 2 → B01-01-05. */
export const cellCode = (row: number, col: number) => `B0${col}-0${Math.ceil(row / 2)}-0${row % 2 ? 4 : 5}`;

export const MOCK_STORAGE_ZONES: StorageZoneGrid[] = ZONE_META.map(([id, kind, temperature, productClass], zi) => ({
  id,
  kind,
  temperature,
  productClass,
  cells: Array.from({length: 64}, (_, i) => {
    const row = Math.floor(i / 8) + 1;
    const col = (i % 8) + 1;
    const occ = OCCUPIED[id][row]?.includes(col);
    const figma = id === 'Z1' && row === 2 && col === 1;
    const used = figma ? 228 : occ ? 60 + ((row * 37 + col * 53 + zi * 11) % 380) : 0;
    const [product, batch] = PRODUCTS[kind][(row + col) % PRODUCTS[kind].length];
    const pallets: Pallet[] = figma
      ? [
          {pallet: 'PLT-042', product: 'Pet Vaccine', batch: 'BCH-47211', qty: 228, condition: 'Cold'},
          {pallet: 'PLT-059', product: 'Mineral Premix', batch: 'BCH-44211', qty: 110, condition: 'Reserved'},
          {pallet: 'PLT-088', product: 'Maize Seeds', batch: 'BCH-99151', qty: 60, condition: 'QC hold'},
        ]
      : occ
        ? [
            {pallet: `PLT-${String(100 + zi * 64 + i).padStart(3, '0')}`, product, batch, qty: used, condition: kind === 'Quarantine' ? 'QC hold' : kind === 'Cold Room' ? 'Cold' : 'Good'},
            ...(used > 250 ? [{pallet: `PLT-${String(400 + zi * 64 + i).padStart(3, '0')}`, product, batch, qty: Math.round(used / 3), condition: 'Reserved'}] : []),
          ]
        : [];
    return {code: cellCode(row, col), row, col, capacity: 500, used, temperature, productClass, pallets};
  }),
}));
export const STORAGE_WAREHOUSES = ['WH-A', 'WH-B'];
export const STORAGE_EXCEPTION_TYPES = ['Damaged pallet', 'Temperature excursion', 'Quantity mismatch', 'Wrong location', 'Expired stock'];

// ── 117 · Bin Transfer & Location Move ───────────────────────────────────────────
export type TransferBatch = {batch: string; mfg: string; expiry: string; qty: number};
export type TransferItem = {name: string; sku: string; category: string; uom: string; emoji: string; total: number; available: number; qcHold: number; blocked: number; batches: TransferBatch[]};
export type TransferLogRow = {id: string; item: string; sku: string; emoji: string; batch: string; from: string; to: string; qty: number; uom: string; status: 'Completed' | 'In Progress' | 'Draft'; at: string};

export const MOCK_TRANSFER_ITEMS: TransferItem[] = [
  {
    name: 'Corn Grain (Premium)',
    sku: 'FTX-COR-001',
    category: 'Grains',
    uom: 'Kg',
    emoji: '🌽',
    total: 48600,
    available: 42800,
    qcHold: 3600,
    blocked: 2200,
    batches: [
      {batch: 'BT-24-0567', mfg: '12 Nov 2024', expiry: '12 Nov 2025', qty: 1800},
      {batch: 'BT-24-0568', mfg: '15 Nov 2024', expiry: '15 Nov 2025', qty: 900},
      {batch: 'BT-24-0569', mfg: '18 Nov 2024', expiry: '18 Nov 2025', qty: 500},
    ],
  },
  {
    name: 'Rice (Sona Masoori)',
    sku: 'FTX-RIC-002',
    category: 'Grains',
    uom: 'Kg',
    emoji: '🍚',
    total: 36200,
    available: 31800,
    qcHold: 2600,
    blocked: 1800,
    batches: [
      {batch: 'BT-24-0491', mfg: '02 Nov 2024', expiry: '02 Nov 2025', qty: 2000},
      {batch: 'BT-24-0492', mfg: '06 Nov 2024', expiry: '06 Nov 2025', qty: 1200},
    ],
  },
  {
    name: 'Soybean',
    sku: 'FTX-SOY-001',
    category: 'Pulses',
    uom: 'Kg',
    emoji: '🫘',
    total: 22400,
    available: 20100,
    qcHold: 1500,
    blocked: 800,
    batches: [
      {batch: 'BT-24-0468', mfg: '20 Oct 2024', expiry: '20 Oct 2025', qty: 800},
      {batch: 'BT-24-0470', mfg: '25 Oct 2024', expiry: '25 Oct 2025', qty: 1400},
      {batch: 'BT-24-0471', mfg: '28 Oct 2024', expiry: '28 Oct 2025', qty: 600},
    ],
  },
];

/** Transfer rack map (R4 top → R1 bottom): occupied columns per row. */
export const TRANSFER_OCCUPIED: Record<number, number[]> = {4: [2, 6], 3: [7], 2: [2, 3, 6, 8], 1: [1, 5]};
export const TRANSFER_BIN = {capacity: 5000, sourceStock: 3200, destStock: 1000};

export const MOCK_TRANSFER_LOG: TransferLogRow[] = [
  {id: 'TRF-25-0138', item: 'Corn Grain (Premium)', sku: 'FTX-COR-001', emoji: '🌽', batch: 'BT-24-0566', from: 'WH-A > Z1 > R2 > B03', to: 'WH-A > Z1 > R1 > B08', qty: 1500, uom: 'Kg', status: 'Completed', at: '24 Jun 2025, 10:42'},
  {id: 'TRF-25-0137', item: 'Rice (Sona Masoori)', sku: 'FTX-RIC-002', emoji: '🍚', batch: 'BT-24-0491', from: 'WH-A > Z2 > R4 > B05', to: 'WH-A > Z2 > R3 > B01', qty: 2000, uom: 'Kg', status: 'Completed', at: '24 Jun 2025, 09:18'},
  {id: 'TRF-25-0136', item: 'Soybean', sku: 'FTX-SOY-001', emoji: '🫘', batch: 'BT-24-0468', from: 'WH-A > Z1 > R1 > B02', to: 'WH-A > Z1 > R3 > B06', qty: 800, uom: 'Kg', status: 'In Progress', at: '24 Jun 2025, 08:05'},
  {id: 'TRF-25-0135', item: 'Corn Grain (Premium)', sku: 'FTX-COR-001', emoji: '🌽', batch: 'BT-24-0560', from: 'WH-A > Z1 > R4 > B06', to: 'WH-A > Z1 > R2 > B02', qty: 1200, uom: 'Kg', status: 'Completed', at: '23 Jun 2025, 17:31'},
  {id: 'TRF-25-0134', item: 'Soybean', sku: 'FTX-SOY-001', emoji: '🫘', batch: 'BT-24-0462', from: 'WH-A > Z1 > R2 > B08', to: 'WH-A > Z1 > R1 > B05', qty: 650, uom: 'Kg', status: 'Completed', at: '23 Jun 2025, 14:02'},
  {id: 'TRF-25-0133', item: 'Rice (Sona Masoori)', sku: 'FTX-RIC-002', emoji: '🍚', batch: 'BT-24-0488', from: 'WH-A > Z2 > R1 > B04', to: 'WH-A > Z2 > R2 > B07', qty: 900, uom: 'Kg', status: 'Completed', at: '23 Jun 2025, 11:47'},
];

export const MOCK_TRANSFER_ACTIVITY = [
  {at: '24 Jun 2025, 10:42', who: 'Amit Verma', text: 'Completed TRF-25-0138 · 1,500 Kg Corn Grain B03 → B08'},
  {at: '24 Jun 2025, 09:18', who: 'Amit Verma', text: 'Completed TRF-25-0137 · 2,000 Kg Rice B05 → B01'},
  {at: '24 Jun 2025, 08:05', who: 'P. Singh', text: 'Started TRF-25-0136 · 800 Kg Soybean B02 → B06'},
  {at: '23 Jun 2025, 17:31', who: 'Amit Verma', text: 'Completed TRF-25-0135 · 1,200 Kg Corn Grain B06 → B02'},
];
