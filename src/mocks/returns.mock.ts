/** Figma "Returns & Reverse Logistics" (W8.01 – W8.07) demo data. */

export type ReturnStage = 'Requested' | 'Pickup Scheduled' | 'In Transit' | 'Received' | 'QC Passed' | 'Dispositioned' | 'Closed';
export type ReturnType = 'RTO' | 'Customer return';
export type Disposition = 'Restock' | 'Refurbish' | 'Return to vendor' | 'Scrap';
export type ItemCondition = 'Pending scan' | 'Intact' | 'Seal broken' | 'Damaged' | 'Cold-chain breach';
export type CreditStatus = 'Pending' | 'Issued' | 'Refunded';
export type RtvStatus = 'Candidate' | 'RTV Created' | 'Dispatched';

export interface ReturnCase {
  id: string;
  order: string;
  customer: string;
  pin: string;
  product: string;
  sku: string;
  emoji: string;
  batch: string;
  awb: string;
  qr: string;
  type: ReturnType;
  reason: string;
  qty: number;
  received: number;
  unit: string;
  condition: ItemCondition;
  stage: ReturnStage;
  courier: string;
  pickupSlot?: string;
  qc?: string[];
  disposition?: Disposition;
  vendor: string;
  value: number;
  credit?: {note: string; amount: number; mode: string; status: CreditStatus};
  rtv?: {id?: string; status: RtvStatus};
}

export const MOCK_RETURNS: ReturnCase[] = [
  {id: 'RET-2026-0412', order: 'ORD-10421', customer: 'Sri Lakshmi Poultry', pin: '534001', product: 'ND LaSota Vaccine', sku: 'FX-VET-121', emoji: '💉', batch: 'BCH-45821', awb: 'RAWB-778120', qr: 'QR-RET-0412', type: 'Customer return', reason: 'Cold-chain breach on delivery', qty: 40, received: 0, unit: 'Vials', condition: 'Pending scan', stage: 'In Transit', courier: 'FarmX Fleet · Reefer van', pickupSlot: '09 Dec · 10:00 – 12:00', vendor: 'Godavari Biologicals', value: 18400},
  {id: 'RET-2026-0413', order: 'ORD-10436', customer: 'GreenField Traders', pin: '534211', product: 'Layer Feed 50 kg', sku: 'FX-FD-050', emoji: '🌾', batch: 'LF-2611', awb: 'RAWB-778133', qr: 'QR-RET-0413', type: 'RTO', reason: 'Customer unavailable · RTO', qty: 20, received: 0, unit: 'Bags', condition: 'Pending scan', stage: 'In Transit', courier: 'Delhivery Surface', pickupSlot: '08 Dec · 14:00 – 17:00', vendor: 'AgroMax Seeds', value: 37000},
  {id: 'RET-2026-0414', order: 'ORD-10448', customer: 'Venkata Agro Centre', pin: '533101', product: 'NPK 19:19:19 (50 kg)', sku: 'FX-FZ-019', emoji: '🌱', batch: 'NPK-1911', awb: 'RAWB-778146', qr: 'QR-RET-0414', type: 'Customer return', reason: 'Bag torn in transit', qty: 6, received: 0, unit: 'Bags', condition: 'Pending scan', stage: 'Requested', courier: 'FarmX Fleet · 407 truck', vendor: 'GreenField Fertilizers', value: 9600},
  {id: 'RET-2026-0409', order: 'ORD-10388', customer: 'Krishna Layer Farms', pin: '521001', product: 'Broiler Mineral Premix', sku: 'FX-BIO-088', emoji: '🧴', batch: 'BMP-020', awb: 'RAWB-777981', qr: 'QR-RET-0409', type: 'Customer return', reason: 'Wrong item shipped', qty: 12, received: 12, unit: 'Drums', condition: 'Intact', stage: 'Received', courier: 'Blue Dart', pickupSlot: '05 Dec · 11:00 – 13:00', vendor: 'Nature One', value: 21600},
  {id: 'RET-2026-0407', order: 'ORD-10365', customer: 'Godavari Agri Inputs', pin: '534260', product: 'NPK 19:19:19 (50 kg)', sku: 'FX-FZ-019', emoji: '🌱', batch: 'NPK-1907', awb: 'RAWB-777940', qr: 'QR-RET-0407', type: 'RTO', reason: 'Order cancelled before delivery · RTO', qty: 8, received: 8, unit: 'Bags', condition: 'Intact', stage: 'QC Passed', courier: 'Delhivery Surface', pickupSlot: '04 Dec · 14:00 – 17:00', vendor: 'GreenField Fertilizers', value: 12800, qc: ['all']},
  {id: 'RET-2026-0405', order: 'ORD-10342', customer: 'Sai Ram Hatcheries', pin: '534350', product: 'ND LaSota Vaccine', sku: 'FX-VET-121', emoji: '💉', batch: 'BCH-45790', awb: 'RAWB-777902', qr: 'QR-RET-0405', type: 'Customer return', reason: 'Near expiry on arrival', qty: 25, received: 25, unit: 'Vials', condition: 'Seal broken', stage: 'Dispositioned', courier: 'FarmX Fleet · Reefer van', pickupSlot: '02 Dec · 09:00 – 11:00', vendor: 'Godavari Biologicals', value: 11500, qc: ['all'], disposition: 'Return to vendor', rtv: {status: 'Candidate'}},
  {id: 'RET-2026-0401', order: 'ORD-10297', customer: 'GreenField Traders', pin: '534211', product: 'Layer Feed 50 kg', sku: 'FX-FD-050', emoji: '🌾', batch: 'LF-2598', awb: 'RAWB-777850', qr: 'QR-RET-0401', type: 'RTO', reason: 'Address not serviceable · RTO', qty: 10, received: 10, unit: 'Bags', condition: 'Intact', stage: 'Dispositioned', courier: 'Delhivery Surface', pickupSlot: '29 Nov · 15:00 – 18:00', vendor: 'AgroMax Seeds', value: 18500, qc: ['all'], disposition: 'Restock', credit: {note: 'CN-2026-0188', amount: 18500, mode: 'Wallet credit', status: 'Pending'}},
  {id: 'RET-2026-0398', order: 'ORD-10260', customer: 'Sri Lakshmi Poultry', pin: '534001', product: 'Broiler Mineral Premix', sku: 'FX-BIO-088', emoji: '🧴', batch: 'BMP-018', awb: 'RAWB-777801', qr: 'QR-RET-0398', type: 'Customer return', reason: 'Drum leaking', qty: 4, received: 4, unit: 'Drums', condition: 'Damaged', stage: 'Closed', courier: 'Blue Dart', pickupSlot: '26 Nov · 10:00 – 12:00', vendor: 'Nature One', value: 7200, qc: ['all'], disposition: 'Scrap', credit: {note: 'CN-2026-0181', amount: 7200, mode: 'Bank refund (NEFT)', status: 'Refunded'}},
  {id: 'RET-2026-0392', order: 'ORD-10215', customer: 'Venkata Agro Centre', pin: '533101', product: 'Hybrid Maize Seed 5 kg', sku: 'FX-SD-205', emoji: '🌽', batch: 'HMS-7710', awb: 'RAWB-777744', qr: 'QR-RET-0392', type: 'Customer return', reason: 'Germination complaint', qty: 30, received: 30, unit: 'Packs', condition: 'Intact', stage: 'Closed', courier: 'FarmX Fleet · 407 truck', pickupSlot: '22 Nov · 09:00 – 11:00', vendor: 'AgroMax Seeds', value: 27000, qc: ['all'], disposition: 'Return to vendor', rtv: {id: 'RTV-2026-041', status: 'Dispatched'}, credit: {note: 'CN-2026-0176', amount: 27000, mode: 'Credit against next order', status: 'Issued'}},
];

export const MOCK_RETURN_KPIS = [
  {label: 'Open return requests', icon: 'requests', hint: '+3 since yesterday'},
  {label: 'Awaiting receiving', icon: 'truck', hint: 'RTO + reverse pickup'},
  {label: 'QC / disposition pending', icon: 'qc', hint: 'Target < 24 h'},
  {label: 'Credit notes pending', icon: 'credit', hint: 'Finance sync on issue'},
] as const;

export const MOCK_REVERSE_TIMELINE = ['Return request approved', 'Reverse pickup scheduled', 'In transit to warehouse', 'Received & scanned', 'QC & disposition'];

export const MOCK_QC_CHECKLIST = ['Outer packaging & seal intact', 'Batch / lot matches the original dispatch', 'Expiry date within sellable window', 'Cold-chain log within 2 – 8 °C (if applicable)', 'Quantity matches the return request'];

export const MOCK_DISPOSITIONS: readonly {value: Disposition; hint: string}[] = [
  {value: 'Restock', hint: 'Back to sellable bin; FEFO slot re-assigned'},
  {value: 'Refurbish', hint: 'Re-bag / re-label in the rework zone'},
  {value: 'Return to vendor', hint: 'Raise RTV against the supplier batch'},
  {value: 'Scrap', hint: 'Write-off; Super Admin approval required'},
];

export const MOCK_PICKUP_SLOTS = ['11 Dec · 10:00 – 12:00', '11 Dec · 14:00 – 17:00', '12 Dec · 09:00 – 11:00'];
export const MOCK_REFUND_MODES = ['Wallet credit', 'Bank refund (NEFT)', 'Credit against next order'];
