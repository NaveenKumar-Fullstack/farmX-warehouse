/** Vendor & Settlement dashboard (Figma W11.01) mock data. Values in ₹ Cr unless noted. */

export const MOCK_VENDOR_KPIS = {
  totalVendors: 246,
  totalVendorsDelta: 12,
  activeSupply: 198,
  activeSupplyDelta: 8,
  sorStockCr: 3.92,
  purchaseStockCr: 8.76,
  pendingSettlementCr: 1.24,
};

/** Supply & Consumption trend: stacked SOR + Purchase bars (units 0–100) plus consumption line. */
export const MOCK_SUPPLY_TREND = {
  months: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
  sor: [18, 20, 24, 23, 25, 34],
  purchase: [8, 13, 25, 19, 30, 43],
  consumption: [32, 53, 66, 63, 74, 98],
};

export const MOCK_VENDOR_PERFORMANCE = {
  onTimeSupply: 92,
  metrics: [
    {key: 'delivery', label: 'On-time Delivery', pct: 92},
    {key: 'quality', label: 'Quality Compliance', pct: 96},
    {key: 'fill', label: 'Order Fill Rate', pct: 90},
    {key: 'sla', label: 'SLA Adherence', pct: 94},
  ],
};

export const MOCK_SETTLEMENT_STATUS = {
  pendingCr: 1.24,
  parts: [
    {key: 'settled', label: 'Settled', valueCr: 7.56, pct: 78},
    {key: 'pending', label: 'Pending', valueCr: 1.24, pct: 13},
    {key: 'overdue', label: 'Overdue', valueCr: 0.84, pct: 9},
  ],
};

export const MOCK_PROCUREMENT_CATEGORIES = {
  totalCr: 12.68,
  parts: [
    {label: 'Seeds', pct: 28},
    {label: 'Fertilizers', pct: 20},
    {label: 'Crop Care', pct: 18},
    {label: 'Animal Feed', pct: 15},
    {label: 'Equipment', pct: 12},
    {label: 'Others', pct: 7},
  ],
};

/** Purchase vs SOR value per month (₹ Cr). */
export const MOCK_PURCHASE_VS_SOR = {
  months: ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
  purchase: [0.85, 1.25, 1.55, 2.4, 3.0, 3.75],
  sor: [0.55, 0.75, 1.0, 1.35, 2.2, 2.5],
};

export type TopVendor = {code: string; name: string; category: string; valueCr: number; delta: number; tone: 'orange' | 'blue' | 'green'};
export const MOCK_TOP_VENDORS: TopVendor[] = [
  {code: 'ABC', name: 'ABC Pharma Ltd.', category: 'Vaccines & Biologicals', valueCr: 2.86, delta: 18, tone: 'orange'},
  {code: 'HB', name: 'Hester Biosciences', category: 'Feed & Nutrition', valueCr: 2.14, delta: 12, tone: 'blue'},
  {code: 'GA', name: 'Godrej Agrovet', category: 'Animal Health Products', valueCr: 1.72, delta: 9, tone: 'green'},
];

export type VendorTxnType = 'Purchase' | 'SOR';
export type VendorTxnStatus = 'Received' | 'In Use' | 'GRN Completed' | 'Settlement Due';
export type VendorTxn = {
  ref: string;
  vendor: string;
  type: VendorTxnType;
  material: string;
  qty: string;
  value: number;
  status: VendorTxnStatus;
  date: string;
  warehouse: string;
};
export const MOCK_VENDOR_TXNS: VendorTxn[] = [
  {ref: 'PO-2026-4871', vendor: 'ABC Pharma Ltd.', type: 'Purchase', material: 'Cold Chain Vaccines', qty: '1,200 Vials', value: 1440000, status: 'Received', date: '08 Dec 2026', warehouse: 'Mother WH - Eluru'},
  {ref: 'SOR-2026-3387', vendor: 'Godrej Agrovet', type: 'SOR', material: 'Feed Premix', qty: '5,000 Kg', value: 875000, status: 'In Use', date: '07 Dec 2026', warehouse: 'Mother WH - Eluru'},
  {ref: 'PO-2026-4720', vendor: 'Hester Biosciences', type: 'Purchase', material: 'Mineral Premix', qty: '2,000 Kg', value: 920000, status: 'GRN Completed', date: '05 Dec 2026', warehouse: 'Mother WH - Eluru'},
  {ref: 'SOR-2026-3299', vendor: 'Bayer Crop Science', type: 'SOR', material: 'Crop Protection', qty: '500 L', value: 360000, status: 'Settlement Due', date: '02 Dec 2026', warehouse: 'Mother WH - Eluru'},
];
