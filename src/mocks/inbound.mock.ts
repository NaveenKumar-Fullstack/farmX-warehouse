/**
 * Mock data for the Inbound Operations screens from the Figma set:
 * 02 Inbound Receiving & GRN, Vendor ASN (W5.12) and its review, Gate Entry (W5.05),
 * Document Verification (W5.06), Gate Pass (W5.07), Receiving verification + GRN,
 * QR labelling (W7.03 – W7.05) and Put-away (W8.01 – W8.05).
 * Read only through repositories/inbound.repository.ts.
 */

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
