/** Figma "Quality & Compliance" guided flow (09 / 1 – 9, W14 / W15 / W16 / W20 codes). */

export const MOCK_Q_KPIS = [
  {label: 'Pending QC', value: '06', hint: 'Sample batches', icon: 'diamond'},
  {label: 'COA verified', value: '264', hint: 'Traceable', icon: 'check'},
  {label: 'Quarantine', value: '12', hint: 'Held inventory', icon: 'alert'},
  {label: 'Cold sensors', value: '18', hint: 'Linked', icon: 'sensor'},
] as const;

export type QcStatus = 'Passed' | 'Pending' | 'Failed';
export interface SampleBatch {
  batch: string;
  product: string;
  sku: string;
  emoji: string;
  manufacturer: string;
  coa: 'Uploaded' | 'Missing';
  status: QcStatus;
}
export const MOCK_SAMPLES: SampleBatch[] = [
  {batch: 'BCH-45821', product: 'ND LaSota Vaccine', sku: 'FX-VET-121', emoji: '💉', manufacturer: 'Godavari Biologicals', coa: 'Uploaded', status: 'Passed'},
  {batch: 'LF-050-22', product: 'Layer Feed 50 kg', sku: 'FX-FD-050', emoji: '🌾', manufacturer: 'AgroMax', coa: 'Uploaded', status: 'Passed'},
  {batch: 'BCH-77219', product: 'NPK Fertilizer 19:19:19', sku: 'FX-FZ-019', emoji: '🌱', manufacturer: 'GreenField', coa: 'Uploaded', status: 'Passed'},
  {batch: 'BMP-020', product: 'Broiler Mineral Premix', sku: 'FX-BIO-088', emoji: '🧴', manufacturer: 'Nature One', coa: 'Uploaded', status: 'Passed'},
];

/** "Held and near-expiry batches" (Quarantine & Expiry and Batch Recall). */
export interface HeldBatch {
  sku: string;
  product: string;
  emoji: string;
  brand: string;
  batch: string;
  expiry: string;
  location: string;
  stock: number;
  unit: string;
  movement: 'Low Stock' | 'Slow Moving' | 'Dead Stock';
  recalled?: boolean;
}
export const MOCK_HELD: HeldBatch[] = [
  {sku: 'FX-VET-121', product: 'ND LaSota Vaccine', emoji: '💉', brand: 'Godavari Biologicals', batch: 'BCH-45821', expiry: '15 Feb 2027', location: 'Cold Room · B1-01-05', stock: 320, unit: 'Vials', movement: 'Low Stock'},
  {sku: 'FX-BIO-088', product: 'Broiler Mineral Premix', emoji: '🧴', brand: 'Nature One', batch: 'BMP-020', expiry: '12 Jun 2027', location: 'Ambient · A1-02-04', stock: 125, unit: 'Drums', movement: 'Slow Moving'},
  {sku: 'FX-CP-341', product: 'Crop Protector 1 L', emoji: '🧪', brand: 'CropPlus', batch: 'BCH-99311', expiry: '10 Aug 2027', location: 'Quarantine · B2-02-02', stock: 340, unit: 'Bottles', movement: 'Dead Stock'},
  {sku: 'FX-IR-010', product: 'Drip Irrigation Kit', emoji: '🚿', brand: 'FarmX Supply', batch: 'BCH-55890', expiry: 'Not applicable', location: 'Ambient · A3-01-01', stock: 760, unit: 'Kits', movement: 'Low Stock'},
];

/** Cold Chain (09 / 2) — no Figma screenshot; built in the same template. */
export interface ColdSensor {
  id: string;
  zone: string;
  range: string;
  current: number;
  max: number;
  status: 'In range' | 'Excursion' | 'Offline';
  updated: string;
}
export const MOCK_SENSORS: ColdSensor[] = [
  {id: 'SN-CR-01', zone: 'Cold Room · B1', range: '2–8 °C', current: 4.2, max: 8, status: 'In range', updated: '10:41'},
  {id: 'SN-CR-02', zone: 'Cold Room · B2', range: '2–8 °C', current: 9.1, max: 8, status: 'Excursion', updated: '10:38'},
  {id: 'SN-RF-07', zone: 'Reefer · MH-201', range: '2–8 °C', current: 5.6, max: 8, status: 'In range', updated: '10:40'},
  {id: 'SN-CR-03', zone: 'Cold Room · B3', range: '2–8 °C', current: 0, max: 8, status: 'Offline', updated: '09:12'},
];

export type ReviewStatus = 'Pending' | 'Under review' | 'Closed';
export interface QualityException {
  id: string;
  sku: string;
  issue: string;
  evidence: string;
  review: ReviewStatus;
  disposition?: string;
}
export const MOCK_Q_EXCEPTIONS: QualityException[] = [
  {id: 'QC-440', sku: 'FX-VET-121', issue: 'Temperature excursion', evidence: 'Logger trace', review: 'Pending'},
  {id: 'QC-441', sku: 'FX-CP-341', issue: 'Short shelf life', evidence: 'Batch COA', review: 'Under review'},
];

export const MOCK_COVERAGE = [
  {label: 'COA verified', pct: 96},
  {label: 'Licences valid', pct: 94},
  {label: 'Rx documented', pct: 90},
];

export interface DocRow {
  id: string;
  ref: string;
  created: string;
  status: 'Generated' | 'Pending';
  action: 'Preview' | 'View';
}
export const MOCK_Q_DOCS: DocRow[] = [
  {id: 'INV-78492', ref: 'ORD-78492', created: '03 Dec 2026', status: 'Generated', action: 'Preview'},
  {id: 'EWB-99013', ref: 'TRIP-101', created: '03 Dec 2026', status: 'Pending', action: 'View'},
];

export const MOCK_PRESCRIPTION = {farm: 'FARM-001', doctor: 'Dr. P. Narayana', ref: 'RX-FX-7842', validity: '03 Dec – 17 Dec', sku: 'ND LaSota Vaccine'};

export interface AuditRow {
  time: string;
  entity: string;
  operation: string;
  actor: string;
  result: 'Approved' | 'Passed' | 'Flagged';
}
export const MOCK_AUDIT: AuditRow[] = [
  {time: '10:42', entity: 'GRN-2026-0091', operation: 'Vendor receipt check', actor: 'Aisha', result: 'Approved'},
  {time: '10:05', entity: 'CNS-2026-884', operation: 'COA review', actor: 'QC Team', result: 'Passed'},
];
