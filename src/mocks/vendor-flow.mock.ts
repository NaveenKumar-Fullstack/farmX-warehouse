/** Figma "Vendor & Settlement" guided flow (11 / 1 – 7, W19.01 – W19.09). */

export type Movement = 'Low Stock' | 'Fast Moving' | 'Moderate' | 'Slow Moving' | 'Dead Stock';
export interface VendorStockLine {
  sku: string;
  product: string;
  emoji: string;
  brand: string;
  batch: string;
  expiry: string;
  location: string;
  stock: number;
  unit: string;
  movement: Movement;
  ownership: 'SOR' | 'Purchase';
}
export const MOCK_VENDOR_STOCK: VendorStockLine[] = [
  {sku: 'FX-VET-121', product: 'ND LaSota Vaccine', emoji: '💉', brand: 'Godavari Biologicals', batch: 'BCH-45821', expiry: '15 Feb 2027', location: 'Cold Room · B1-01-05', stock: 320, unit: 'Vials', movement: 'Low Stock', ownership: 'SOR'},
  {sku: 'FX-FD-050', product: 'Layer Feed 50 kg', emoji: '🌾', brand: 'AgroMax', batch: 'LF-050-22', expiry: '30 May 2027', location: 'Ambient · A2-01-03', stock: 2400, unit: 'Bags', movement: 'Fast Moving', ownership: 'Purchase'},
  {sku: 'FX-FZ-019', product: 'NPK Fertilizer 19:19:19', emoji: '🌱', brand: 'GreenField', batch: 'BCH-77219', expiry: '30 Jan 2028', location: 'Ambient · B1-01-01', stock: 2850, unit: 'Bags', movement: 'Moderate', ownership: 'Purchase'},
  {sku: 'FX-BIO-088', product: 'Broiler Mineral Premix', emoji: '🧴', brand: 'Nature One', batch: 'BMP-020', expiry: '12 Jun 2027', location: 'Ambient · A1-02-04', stock: 125, unit: 'Drums', movement: 'Slow Moving', ownership: 'SOR'},
  {sku: 'FX-CP-341', product: 'Crop Protector 1 L', emoji: '🧪', brand: 'CropPlus', batch: 'BCH-99311', expiry: '10 Aug 2027', location: 'Quarantine · B2-02-02', stock: 340, unit: 'Bottles', movement: 'Dead Stock', ownership: 'SOR'},
  {sku: 'FX-IR-010', product: 'Drip Irrigation Kit', emoji: '🚿', brand: 'FarmX Supply', batch: 'BCH-55890', expiry: 'Not applicable', location: 'Ambient · A3-01-01', stock: 760, unit: 'Kits', movement: 'Low Stock', ownership: 'Purchase'},
];

/** Consignment Ageing shows the three slow / near-expiry SOR lots. */
export const MOCK_AGEING_SKUS = ['FX-VET-121', 'FX-BIO-088', 'FX-CP-341'];
export const MOCK_AGEING_LADDER = ['90 days', '60 days', '30 days', 'Expiry block', 'Vendor disposition'];

export const MOCK_OWNERSHIP = {sor: 55, purchase: 45};

export type SettlementStatus = 'Pending' | 'Approved' | 'Paid';
export interface Settlement {
  vendor: string;
  consignment: string;
  value: number;
  trigger: string;
  status: SettlementStatus;
}
export const MOCK_SETTLEMENTS: Settlement[] = [
  {vendor: 'Godavari Biologicals', consignment: 'CNS-2026-884', value: 204500, trigger: 'Confirmed fulfilment', status: 'Pending'},
  {vendor: 'AgroMax Seeds', consignment: 'CNS-2026-885', value: 416800, trigger: 'Confirmed fulfilment', status: 'Approved'},
];

export type DeductionStatus = 'Under review' | 'Disputed' | 'Accepted';
export interface Deduction {
  vendor: string;
  reason: string;
  reference: string;
  amount: number;
  status: DeductionStatus;
}
export const MOCK_DEDUCTIONS: Deduction[] = [{vendor: 'AgroMax Seeds', reason: 'Short receipt', reference: 'GRN-2026-0091', amount: 1200, status: 'Under review'}];

export const MOCK_VENDOR_ACTIVITY = [
  {label: 'Consignment ageing', pct: 64},
  {label: 'Delivery performance', pct: 94},
  {label: 'COA completeness', pct: 96},
];
