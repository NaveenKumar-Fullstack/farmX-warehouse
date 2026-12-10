/**
 * Warehouse Transfers.
 * - Dashboard (Figma 190, /transfer): KPIs, trend, type split, products, warehouses, recent TR-INV requests.
 * - Guided flow (Figma W12.01 – W12.10, /transfer/*): TRF transfers between Mother WH and C&F nodes.
 */

/* ───────────── Dashboard (/transfer) ───────────── */

export type WhCode = 'WH-01' | 'WH-02' | 'WH-03' | 'WH-04' | 'WH-05';
export type TransferWarehouse = {code: WhCode; name: string};
export const MOCK_TR_WAREHOUSES: TransferWarehouse[] = [
  {code: 'WH-01', name: 'Eluru'},
  {code: 'WH-02', name: 'Vijayawada'},
  {code: 'WH-03', name: 'Guntur'},
  {code: 'WH-04', name: 'Hyderabad'},
  {code: 'WH-05', name: 'Ongole'},
];

export type TransferProduct = {sku: string; name: string; short: string};
export const MOCK_TR_PRODUCTS: TransferProduct[] = [
  {sku: 'FX-FD-LF50', name: 'Layer Feed 50kg', short: 'LF'},
  {sku: 'FX-FT-NPK25', name: 'Fertilizer NPK 25kg', short: 'NPK'},
  {sku: 'FX-VT-VP01', name: 'Vitamin Premix 1kg', short: 'VP'},
  {sku: 'FX-CP-CP1L', name: 'Crop Protection 1L', short: 'CP'},
];

export type RecentTransfer = {id: string; from: string; to: string; items: number; qty: number; mine?: boolean};
export const MOCK_TR_RECENT: RecentTransfer[] = [
  {id: 'TR-INV-0482', from: 'Eluru (WH-01)', to: 'Vijayawada (WH-02)', items: 12, qty: 1240},
  {id: 'TR-INV-0481', from: 'Eluru (WH-01)', to: 'Guntur (WH-03)', items: 8, qty: 820},
  {id: 'TR-INV-0480', from: 'Hyderabad (WH-04)', to: 'Eluru (WH-01)', items: 15, qty: 2500, mine: true},
  {id: 'TR-INV-0479', from: 'Guntur (WH-03)', to: 'Vijayawada (WH-02)', items: 6, qty: 480},
  {id: 'TR-INV-0478', from: 'Eluru (WH-01)', to: 'Ongole (WH-05)', items: 10, qty: 1100},
];

export const MOCK_TR_KPIS = {total: 184, inTransit: 28, completed: 142, pending: 14, exceptions: 3};
export const MOCK_TR_TREND = {
  months: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
  in: [52, 46, 62, 70, 78, 118],
  out: [40, 68, 60, 56, 60, 106],
  line: [64, 98, 88, 112, 116, 158],
};
export const MOCK_TR_BY_TYPE = [
  {label: 'Warehouse to Warehouse', pct: 52},
  {label: 'Location to Location', pct: 28},
  {label: 'Zone Transfer', pct: 12},
  {label: 'Return to Main WH', pct: 8},
];
export const MOCK_TR_TOP_PRODUCTS = [
  {sku: 'FX-FD-LF50', pct: 32},
  {sku: 'FX-FT-NPK25', pct: 24},
  {sku: 'FX-VT-VP01', pct: 18},
  {sku: 'FX-CP-CP1L', pct: 12},
];
export const MOCK_TR_BY_WAREHOUSE: Record<WhCode, number> = {'WH-01': 124, 'WH-02': 96, 'WH-03': 68, 'WH-04': 42, 'WH-05': 28};

/* ───────────── Guided flow (/transfer/*) ───────────── */

export const TR_NODES = ['Mother WH', 'Tanuku C&F', 'Eluru C&F', 'Nuzvid C&F'] as const;
export type TrNode = (typeof TR_NODES)[number];

export type FlowStatus = 'Pending' | 'Approved' | 'Rejected' | 'In transit' | 'Received' | 'Completed';
export type TrLine = {sku: string; qty: number};
export type FlowTransfer = {
  id: string;
  from: TrNode;
  to: TrNode;
  sku: string;
  qty: number;
  unit: string;
  status: FlowStatus;
  reason: string;
  event: string;
  lines?: TrLine[];
  asn?: string;
  vehicle?: string;
  driver?: string;
  weight?: number;
};

/** W12.01 "Transfer overview". */
export const MOCK_TRF_OVERVIEW: FlowTransfer[] = [
  {id: 'TRF-7762', from: 'Mother WH', to: 'Tanuku C&F', sku: 'FX-FD-050', qty: 500, unit: 'Bags', status: 'In transit', reason: 'Low stock', event: '03 Dec 2026'},
  {id: 'TRF-7763', from: 'Tanuku C&F', to: 'Eluru C&F', sku: 'FX-VET-121', qty: 120, unit: 'Vials', status: 'Received', reason: 'Cold-chain redistribution', event: '03 Dec 2026'},
];
/** W12.03 "Transfer approvals". */
export const MOCK_TRF_APPROVALS: FlowTransfer[] = [
  {id: 'TRF-7762', from: 'Mother WH', to: 'Tanuku C&F', sku: 'FX-FD-050', qty: 500, unit: 'Bags', status: 'Pending', reason: 'Low stock', event: '03 Dec 2026'},
  {id: 'TRF-7763', from: 'Eluru C&F', to: 'Nuzvid C&F', sku: 'FX-VET-121', qty: 80, unit: 'Vials', status: 'Approved', reason: 'Cold-chain redistribution', event: '03 Dec 2026'},
];
/** W12.07 "Transfer history" (completed). */
export const MOCK_TRF_COMPLETED: FlowTransfer[] = [
  {id: 'TRF-7762', from: 'Mother WH', to: 'Tanuku C&F', sku: 'FX-FD-050', qty: 500, unit: 'Bags', status: 'Completed', reason: 'Low stock', event: '03 Dec 2026'},
];

/** W12.04 / W12.06 scanner tables. */
export type TrStockLine = {sku: string; name: string; emoji: string; brand: string; batch: string; expiry: string; zone: string; loc: string; stock: number; unit: string; movement: string; asn: string};
export const MOCK_TRF_STOCK: TrStockLine[] = [
  {sku: 'FX-VET-121', name: 'ND LaSota Vaccine', emoji: '💉', brand: 'Godavari Biologicals', batch: 'BCH-45821', expiry: '15 Feb 2027', zone: 'Cold Room', loc: 'B1-01-05', stock: 320, unit: 'Vials', movement: 'Low Stock', asn: 'ASN-7842'},
  {sku: 'FX-FD-050', name: 'Layer Feed 50 kg', emoji: '🌾', brand: 'AgroMax', batch: 'LF-050-22', expiry: '30 May 2027', zone: 'Ambient', loc: 'A2-01-03', stock: 2400, unit: 'Bags', movement: 'Fast Moving', asn: 'ASN-7843'},
];

/** W12.08 documents. */
export type DocStatus = 'Uploaded' | 'Missing' | 'Requested';
export type TrDocument = {id: string; name: string; note: string; status: DocStatus};
export const MOCK_TRF_DOCUMENTS: TrDocument[] = [
  {id: 'vdc', name: 'Vendor delivery challan', note: 'Document verification', status: 'Uploaded'},
  {id: 'po', name: 'PO / Proforma', note: 'Document verification', status: 'Uploaded'},
  {id: 'lr', name: 'Third-party LR copy', note: 'Required for third-party vehicle', status: 'Missing'},
  {id: 'coa', name: 'COA / Batch certificate', note: 'Document verification', status: 'Uploaded'},
];

/** W12.09 node replenishment suggestions. */
export type TrReplenishment = {sku: string; from: TrNode; to: TrNode; qty: number; unit: string; purpose: string};
export const MOCK_TRF_REPLENISHMENT: TrReplenishment[] = [
  {sku: 'FX-VET-121', from: 'Mother WH', to: 'Eluru C&F', qty: 380, unit: 'Vials', purpose: 'Replenishment'},
  {sku: 'FX-FD-050', from: 'Mother WH', to: 'Tanuku C&F', qty: 500, unit: 'Bags', purpose: 'Replenishment'},
];

/** W12.02 form options (defaults = Figma values). */
export const TRF_PURPOSES = ['Inbound consignment', 'Replenishment', 'Low stock', 'Cold-chain redistribution', 'Stock rebalancing'] as const;
export const TRF_ASNS = ['ASN-7842', 'ASN-7843', 'ASN-7851'] as const;
export const TRF_DEFAULTS = {purpose: 'Inbound consignment', asn: 'ASN-7842', vehicle: 'AP 39 TB 4920', driver: '9876543210', weight: '18560', to: 'Mother WH' as TrNode};

/** W12.10 variance reporting. */
export const TRF_VARIANCE_REASONS = ['Short received', 'Damaged', 'Unscanned units', 'Excess received'] as const;
export type TrVariance = {id: string; tr: string; sku: string; expected: number; counted: number; reason: string; date: string};

/** W12.01 KPI baselines (month to date). */
export const MOCK_TRF_KPIS = {requests: 24, inTransit: 10, received: 12, variance: 2};
