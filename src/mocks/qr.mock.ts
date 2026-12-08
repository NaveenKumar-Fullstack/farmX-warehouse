/**
 * QR labelling module (Figma W7.01 queue, W7.02 hierarchy, W7.05 generated labels,
 * W7.06 printed label details, W7.08 vendor barcode / GS1, W7.09 relabel & repack).
 * Served through `qrRepository`; the API returns the same shapes.
 */

export type QrCnStatus = 'Pending' | 'In Progress' | 'Completed';
export type QrCnProduct = {sku: string; name: string; qty: number};
export type QrConsignment = {
  cn: string;
  po: string;
  vendor: string;
  product: string;
  spec?: string;
  batch: string;
  uom: string;
  packaging: string;
  status: QrCnStatus;
  printed: boolean;
  receivedOn: string; // ISO date
  products: QrCnProduct[];
};

const C = (cn: number, po: number, vendor: string, product: string, batch: string, packaging: string, status: QrCnStatus, day: number, products: QrCnProduct[], spec?: string, printed = false): QrConsignment => ({
  cn: `CN-2026-${String(cn).padStart(4, '0')}`,
  po: `PO-${po}`,
  vendor,
  product,
  spec,
  batch,
  uom: 'Bags',
  packaging,
  status,
  printed,
  receivedOn: `2026-11-${String(day).padStart(2, '0')}`,
  products,
});
const one = (sku: string, name: string, qty: number) => [{sku, name, qty}];

export const MOCK_QR_CONSIGNMENTS: QrConsignment[] = [
  C(48, 7845, 'AgroVet India', 'DAP Fertilizer', 'DAP-261105', 'Carton + Unit', 'Pending', 16, [
    {sku: 'DAP-50', name: 'DAP Fertilizer 50 kg', qty: 120},
    {sku: 'DAP-25', name: 'DAP Fertilizer 25 kg', qty: 50},
    {sku: 'DAP-10', name: 'DAP Fertilizer 10 kg', qty: 30},
  ], 'NPK 18:46:0'),
  C(47, 7844, 'Krishi Chem', 'NPK 19:19:19', 'NPK-261104', 'Carton', 'Pending', 15, [
    {sku: 'NPK-1919', name: 'NPK 19:19:19 50 kg', qty: 100},
    {sku: 'NPK-1919-25', name: 'NPK 19:19:19 25 kg', qty: 50},
  ]),
  C(46, 7843, 'GreenGrow', 'Zinc Sulphate', 'ZS-261103', 'Unit', 'In Progress', 14, one('ZN-25', 'Zinc Sulphate 25 kg', 80)),
  C(45, 7842, 'AgroVet India', 'Urea', 'URE-261102', 'Pallet + Carton', 'Pending', 13, [
    {sku: 'URE-45', name: 'Urea 45 kg', qty: 300},
    {sku: 'URE-25', name: 'Urea 25 kg', qty: 100},
    {sku: 'NCU-45', name: 'Neem coated urea 45 kg', qty: 80},
    {sku: 'URE-10', name: 'Urea 10 kg', qty: 20},
  ]),
  C(44, 7841, 'Bharat Agro', 'Potash (MOP)', 'MOP-261101', 'Carton', 'Pending', 12, [
    {sku: 'MOP-50', name: 'Potash (MOP) 50 kg', qty: 80},
    {sku: 'MOP-25', name: 'Potash (MOP) 25 kg', qty: 40},
  ]),
  C(43, 7840, 'Krishi Chem', 'SSP Granular', 'SSP-261031', 'Carton', 'Pending', 11, one('SSP-50', 'SSP Granular 50 kg', 220)),
  C(42, 7839, 'GreenGrow', 'Gypsum', 'GYP-261030', 'Pallet + Carton', 'Pending', 10, one('GYP-50', 'Agricultural gypsum 50 kg', 300)),
  C(41, 7838, 'Bharat Agro', 'Calcium Nitrate', 'CAN-261029', 'Carton', 'Pending', 9, one('CAN-25', 'Calcium nitrate 25 kg', 90)),
  C(40, 7837, 'AgroVet India', 'Magnesium Sulphate', 'MGS-261028', 'Unit', 'Pending', 8, one('MGS-25', 'Magnesium sulphate 25 kg', 60)),
  C(39, 7836, 'Krishi Chem', 'Boron 20%', 'BOR-261027', 'Unit', 'Pending', 7, one('BOR-1', 'Boron 20% 1 kg', 400), undefined),
  C(38, 7835, 'GreenGrow', 'Vermicompost', 'VER-261026', 'Pallet + Carton', 'Pending', 6, one('VER-40', 'Vermicompost 40 kg', 250)),
  C(37, 7834, 'Bharat Agro', 'NPK 12:32:16', 'NPK-261025', 'Carton', 'Pending', 5, one('NPK-1232', 'NPK 12:32:16 50 kg', 180)),
  C(36, 7833, 'AgroVet India', 'Ammonium Sulphate', 'AMS-261024', 'Carton', 'Pending', 4, one('AMS-50', 'Ammonium sulphate 50 kg', 140)),
  C(35, 7832, 'Krishi Chem', 'Sulphur 90% WDG', 'SUL-261023', 'Unit', 'Pending', 3, one('SUL-3', 'Sulphur 90% WDG 3 kg', 160)),
  C(34, 7831, 'GreenGrow', 'Bio NPK', 'BIO-261022', 'Unit', 'Pending', 2, one('BIO-1', 'Bio NPK consortia 1 L', 120)),
  C(33, 7830, 'Bharat Agro', 'Humic Acid', 'HUM-261021', 'Carton', 'In Progress', 2, one('HUM-5', 'Humic acid 5 kg', 90)),
  C(32, 7829, 'AgroVet India', 'Seaweed Extract', 'SWE-261020', 'Carton', 'In Progress', 1, one('SWE-1', 'Seaweed extract 1 L', 200)),
  C(31, 7828, 'Krishi Chem', 'Micronutrient Mix', 'MIC-261019', 'Unit', 'In Progress', 1, one('MIC-5', 'Micronutrient mix 5 kg', 75)),
  C(30, 7827, 'GreenGrow', 'Neem Cake', 'NEM-261018', 'Pallet + Carton', 'In Progress', 1, one('NEM-50', 'Neem cake 50 kg', 260)),
  C(29, 7826, 'Bharat Agro', 'Rock Phosphate', 'ROP-261017', 'Carton', 'In Progress', 1, one('ROP-50', 'Rock phosphate 50 kg', 150)),
  C(28, 7825, 'AgroVet India', 'DAP Fertilizer', 'DAP-261016', 'Carton + Unit', 'Completed', 1, one('DAP-50', 'DAP Fertilizer 50 kg', 200), 'NPK 18:46:0', true),
  C(27, 7824, 'Krishi Chem', 'Urea', 'URE-261015', 'Pallet + Carton', 'Completed', 1, one('URE-45', 'Urea 45 kg', 400), undefined, true),
  C(26, 7823, 'GreenGrow', 'Zinc Sulphate', 'ZS-261014', 'Unit', 'Completed', 1, one('ZN-25', 'Zinc Sulphate 25 kg', 100), undefined, true),
  C(25, 7822, 'Bharat Agro', 'Potash (MOP)', 'MOP-261013', 'Carton', 'Completed', 1, one('MOP-50', 'Potash (MOP) 50 kg', 160), undefined, true),
  C(24, 7821, 'AgroVet India', 'SSP Granular', 'SSP-261012', 'Carton', 'Completed', 1, one('SSP-50', 'SSP Granular 50 kg', 120), undefined, true),
  C(23, 7820, 'Krishi Chem', 'NPK 19:19:19', 'NPK-261011', 'Carton', 'Completed', 1, one('NPK-1919', 'NPK 19:19:19 50 kg', 90)),
  C(22, 7819, 'GreenGrow', 'Gypsum', 'GYP-261010', 'Pallet + Carton', 'Completed', 1, one('GYP-50', 'Agricultural gypsum 50 kg', 210)),
  C(21, 7818, 'Bharat Agro', 'Calcium Nitrate', 'CAN-261009', 'Carton', 'Completed', 1, one('CAN-25', 'Calcium nitrate 25 kg', 70)),
];

/** Received consignments that are not yet in the QR queue ("Import CN"). */
export const MOCK_QR_IMPORTABLE: QrConsignment[] = [
  C(49, 7846, 'Krishi Chem', 'NPK 20:20:0', 'NPK-261106', 'Carton', 'Pending', 17, one('NPK-2020', 'NPK 20:20:0 50 kg', 140)),
  C(50, 7847, 'GreenGrow', 'Zinc EDTA', 'ZED-261107', 'Unit', 'Pending', 17, one('ZED-1', 'Zinc EDTA 12% 1 kg', 300)),
];

// ── Label hierarchy (W7.02) ──
export const MOCK_PACK_TYPES = ['Pallet', 'Carton', 'Case', 'Unit (Bag)'] as const;
export type PackType = (typeof MOCK_PACK_TYPES)[number];
export type HierarchyLevel = {type: PackType; perParent: number};

// ── Generated labels (W7.05) ──
export type LabelType = 'Pallet' | 'Carton' | 'Case' | 'Unit';
export type GeneratedRun = {cn: string; po: string; vendor: string; products: number; generatedAt: string; product: string; sku: string; batch: string; expiry: string; prefix: string; start: number; counts: Partial<Record<LabelType, number>>; units: number; printedEvery: number};
/** The run the Figma shows for CN-2026-0048: Carton 10, Case 50, Unit 480 (540 labels). */
export const MOCK_GENERATED_RUNS: GeneratedRun[] = [
  {cn: 'CN-2026-0048', po: 'PO-7845', vendor: 'AgroVet India', products: 3, generatedAt: '16 Nov 2026, 10:32 AM', product: 'DAP Fertilizer', sku: 'DAP-500', batch: 'B2408', expiry: '30 Nov 2027', prefix: 'FX-QR-', start: 24501, counts: {Carton: 10, Case: 50, Unit: 480}, units: 480, printedEvery: 5},
];

// ── Printed label details (W7.06) ──
export type PrintStatus = 'Verified' | 'Invalid' | 'Printed';
export type PrintedLabel = {id: string; cn: string; product: string; sku: string; batch: string; printedAt: string; printedBy: string; status: PrintStatus; reason?: string; reprints: number; history: {label: string; at: string; status: string}[]};
const P = (id: string, cn: string, product: string, sku: string, batch: string, printedAt: string, status: PrintStatus, reprints = 0, reason?: string): PrintedLabel => ({
  id,
  cn,
  product,
  sku,
  batch,
  printedAt,
  printedBy: 'Aisha Khan',
  status,
  reason,
  reprints,
  history: [{label: 'Original', at: printedAt, status: 'Printed'}, ...Array.from({length: reprints}, (_, i) => ({label: `Reprint ${i + 1}`, at: printedAt.replace(/\d+:\d+ (AM|PM)$/, '11:07 AM'), status: 'Printed'}))],
});
export const MOCK_PRINTED_LABELS: PrintedLabel[] = [
  P('QR-DAP-0007846', 'CN-2026-0048', 'DAP Fertilizer (50 KG)', 'DAP-50KG', 'DAP-261105', '16 Nov 2026, 10:42 AM', 'Verified'),
  P('QR-DAP-0007847', 'CN-2026-0048', 'DAP Fertilizer (50 KG)', 'DAP-50KG', 'DAP-261105', '16 Nov 2026, 10:42 AM', 'Verified'),
  P('QR-DAP-0007848', 'CN-2026-0048', 'DAP Fertilizer (50 KG)', 'DAP-50KG', 'DAP-261105', '16 Nov 2026, 10:43 AM', 'Invalid', 0, 'QR not found'),
  P('QR-NPK-0003211', 'CN-2026-0047', 'NPK 19:19:19 (50 KG)', 'NPK-50KG', 'NPK-261104', '15 Nov 2026, 05:47 PM', 'Verified', 1),
  P('QR-URE-0005561', 'CN-2026-0045', 'Urea (45 KG)', 'UREA-50KG', 'URE-261103', '14 Nov 2026, 04:20 PM', 'Printed'),
  P('QR-DAP-0007849', 'CN-2026-0048', 'DAP Fertilizer (50 KG)', 'DAP-50KG', 'DAP-261105', '16 Nov 2026, 10:44 AM', 'Printed'),
  P('QR-DAP-0007850', 'CN-2026-0048', 'DAP Fertilizer (50 KG)', 'DAP-50KG', 'DAP-261105', '16 Nov 2026, 10:44 AM', 'Verified'),
  P('QR-NPK-0003212', 'CN-2026-0047', 'NPK 19:19:19 (50 KG)', 'NPK-50KG', 'NPK-261104', '15 Nov 2026, 05:48 PM', 'Verified'),
  P('QR-NPK-0003213', 'CN-2026-0047', 'NPK 19:19:19 (50 KG)', 'NPK-50KG', 'NPK-261104', '15 Nov 2026, 05:48 PM', 'Invalid', 0, 'Label damaged'),
  P('QR-ZS-0001104', 'CN-2026-0046', 'Zinc Sulphate (25 KG)', 'ZN-25KG', 'ZS-261103', '14 Nov 2026, 11:15 AM', 'Verified', 2),
  P('QR-ZS-0001105', 'CN-2026-0046', 'Zinc Sulphate (25 KG)', 'ZN-25KG', 'ZS-261103', '14 Nov 2026, 11:15 AM', 'Printed'),
  P('QR-URE-0005562', 'CN-2026-0045', 'Urea (45 KG)', 'UREA-50KG', 'URE-261103', '14 Nov 2026, 04:21 PM', 'Verified'),
  P('QR-MOP-0002210', 'CN-2026-0044', 'Potash MOP (50 KG)', 'MOP-50KG', 'MOP-261101', '13 Nov 2026, 09:30 AM', 'Verified', 1),
  P('QR-MOP-0002211', 'CN-2026-0044', 'Potash MOP (50 KG)', 'MOP-50KG', 'MOP-261101', '13 Nov 2026, 09:31 AM', 'Printed'),
];

// ── Vendor barcode / GS1 mapping (W7.08) ──
export type Gs1Mapping = {id: string; barcode: string; gs1: string; sku: string; product: string; batch: string; validFrom: string; status: 'Active' | 'Inactive'; endedOn?: string};
export const MOCK_GS1_SKUS = [
  {sku: 'DAP-50', product: 'DAP Fertilizer'},
  {sku: 'NPK-1919', product: 'NPK 19:19:19'},
  {sku: 'ZN-25', product: 'Zinc Sulphate'},
  {sku: 'URE-45', product: 'Urea'},
  {sku: 'MOP-50', product: 'Potash (MOP)'},
  {sku: 'SSP-50', product: 'SSP Granular'},
  {sku: 'GYP-50', product: 'Agricultural Gypsum'},
  {sku: 'CAN-25', product: 'Calcium Nitrate'},
];
const G = (n: number, sku: string, product: string, batch: string, validFrom = '2026-11-01', status: Gs1Mapping['status'] = 'Active', endedOn?: string): Gs1Mapping => ({
  id: `MAP-${String(n).padStart(3, '0')}`,
  barcode: `890123456${String(7890 + n - 1).padStart(4, '0')}`,
  gs1: `0890123456${String(7897 + n - 1).padStart(4, '0')}`,
  sku,
  product,
  batch,
  validFrom,
  status,
  endedOn,
});
export const MOCK_GS1_MAPPINGS: Gs1Mapping[] = [
  G(1, 'DAP-50', 'DAP Fertilizer', 'B2408'),
  G(2, 'NPK-1919', 'NPK 19:19:19', 'N1911'),
  G(3, 'ZN-25', 'Zinc Sulphate', '22405'),
  G(4, 'URE-45', 'Urea', 'U2410'),
  G(5, 'MOP-50', 'Potash (MOP)', 'M2402'),
  G(6, 'SSP-50', 'SSP Granular', 'S2409', '2026-10-15'),
  G(7, 'GYP-50', 'Agricultural Gypsum', 'G2407', '2026-10-15'),
  G(8, 'CAN-25', 'Calcium Nitrate', 'C2411', '2026-10-20'),
  G(9, 'DAP-50', 'DAP Fertilizer', 'B2409', '2026-10-20'),
  G(10, 'NPK-1919', 'NPK 19:19:19', 'N1912', '2026-10-25'),
  G(11, 'URE-45', 'Urea', 'U2411', '2026-10-25'),
  G(12, 'MOP-50', 'Potash (MOP)', 'M2403', '2026-10-28'),
  G(13, 'DAP-50', 'DAP Fertilizer', 'B2312', '2026-06-01', 'Inactive', '2026-10-31'),
  G(14, 'ZN-25', 'Zinc Sulphate', '22311', '2026-05-12', 'Inactive', '2026-09-30'),
  G(15, 'URE-45', 'Urea', 'U2306', '2026-04-02', 'Inactive', '2026-08-31'),
];

// ── Relabel & repack (W7.09) ──
export type RelabelSource = {code: string; product: string; sku: string; batch: string; qty: number; uom: string; kgPerUnit: number};
export const MOCK_RELABEL_SOURCES: RelabelSource[] = [
  {code: 'FX-QR-00048291', product: 'DAP Fertilizer', sku: 'DAP-50', batch: 'B2408', qty: 50, uom: 'Bags', kgPerUnit: 50},
  {code: 'FX-QR-00048292', product: 'NPK 19:19:19', sku: 'NPK-1919', batch: 'N1911', qty: 40, uom: 'Bags', kgPerUnit: 50},
  {code: 'FX-QR-00048293', product: 'Urea', sku: 'URE-45', batch: 'U2410', qty: 60, uom: 'Bags', kgPerUnit: 45},
];
export const MOCK_RELABEL_REASONS = ['Damaged Label', 'Faded print', 'Wrong label applied', 'Packaging changed'];
export const MOCK_REPACK_SIZES = [25, 10, 5]; // kg per retail pack
