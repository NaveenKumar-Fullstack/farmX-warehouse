/**
 * Sample data for the Receiving & QC and GRN & Consignments Figma screens.
 * Read through src/repositories/grnflow.repository.ts.
 */

/* ───────── Receiving live board (Receiving Queue with hero) ───────── */
export type LiveStatus = 'Yet to Receive' | 'Receiving' | 'Pending QC' | 'QC Hold' | 'QC Failed';
export interface LiveRow {
  asn: string;
  po: string;
  vendor: string;
  items: number;
  date: string;
  status: LiveStatus;
  category: 'Vegetables' | 'Fruits' | 'Grains' | 'Feed';
}
const LIVE_VENDORS = ['GreenHarvest Foods', 'AgroFresh Exports', 'NatureGrow Farms', 'FarmRoot Supplies', 'FreshValley Co.', 'SunValley Produce', 'GreenLeaf Farms'] as const;
const LIVE_SLOTS = ['27 Jan 2025, 10:00 AM', '27 Jan 2025, 11:30 AM', '27 Jan 2025, 01:00 PM', '27 Jan 2025, 02:30 PM', '28 Jan 2025, 09:00 AM', '28 Jan 2025, 10:30 AM', '28 Jan 2025, 12:00 PM'] as const;
const LIVE_ITEMS = [12, 8, 15, 10, 6, 9, 14, 7, 11, 5, 13, 4];
const CATS = ['Vegetables', 'Fruits', 'Grains', 'Feed'] as const;
const liveRows = (status: LiveStatus, count: number, start: number): LiveRow[] =>
  Array.from({length: count}, (_, i) => {
    const n = start + i;
    return {
      asn: `ASN-${10458 + n}`,
      po: `PO-${77821 + n}`,
      vendor: LIVE_VENDORS[n % LIVE_VENDORS.length],
      items: LIVE_ITEMS[n % LIVE_ITEMS.length],
      date: LIVE_SLOTS[n % LIVE_SLOTS.length],
      status,
      category: CATS[n % CATS.length],
    };
  });
export const MOCK_LIVE_ROWS: LiveRow[] = [...liveRows('Yet to Receive', 12, 0), ...liveRows('Receiving', 5, 12), ...liveRows('Pending QC', 4, 17), ...liveRows('QC Hold', 1, 21), ...liveRows('QC Failed', 1, 22)];
export const MOCK_LIVE_PASSED = 18;
export const MOCK_LIVE_UPDATED = '27 Nov 2026, 10:42 AM';

/* ───────── Receiving workspace (scan to receive) ───────── */
export interface WorkItem {
  sku: string;
  name: string;
  pack: string;
  expected: number;
  received: number;
  damaged: number;
}
export const MOCK_WORKSPACE = {
  asn: 'ASN-2025-0487',
  date: '18 Jan 2025',
  po: 'PO-78956',
  dock: 'D-03',
  vendor: 'GreenLeaf Foods',
  type: 'Fruits & Vegetables',
  vehicle: 'HR55 AB 4821',
  temp: '2 – 8 °C (Cold)',
  items: [
    {sku: 'FV-TOM-001', name: 'Tomato (Fresh)', pack: '10 kg crate', expected: 1000, received: 1000, damaged: 0},
    {sku: 'FV-LET-002', name: 'Lettuce (Iceberg)', pack: '5 kg crate', expected: 500, received: 200, damaged: 10},
    {sku: 'FV-CAR-003', name: 'Carrot (Washed)', pack: '10 kg crate', expected: 600, received: 0, damaged: 0},
    {sku: 'FV-POT-004', name: 'Potato (A Grade)', pack: '25 kg bag', expected: 300, received: 0, damaged: 0},
  ] as WorkItem[],
};

/* ───────── Item verification ───────── */
export interface VerifyItem {
  sku: string;
  name: string;
  expected: number;
  received: number;
  batch: string;
  expiry: string;
  scanned: boolean;
}
export const MOCK_ITEM_VERIFY = {
  asn: 'ASN-2025-0146',
  po: 'PO-2025-0289',
  title: 'Fresh Vegetables – Inbound',
  vendor: 'GreenLeaf Farms Pvt. Ltd.',
  vehicle: 'MH12 AB 4587',
  dock: 'Dock A-03',
  arrival: '14 Jan 2025, 10:24 AM',
  items: [
    {sku: 'SKU-TOM-001', name: 'Fresh Tomato (Grade A)', expected: 1000, received: 1000, batch: 'TM250114', expiry: '21 Jan 2025', scanned: true},
    {sku: 'SKU-POT-002', name: 'Fresh Potato (Regular)', expected: 2000, received: 1950, batch: 'PT250114', expiry: '28 Jan 2025', scanned: true},
    {sku: 'SKU-ONI-003', name: 'Fresh Onion (Large)', expected: 1500, received: 1500, batch: 'ON250114', expiry: '27 Jan 2025', scanned: true},
    {sku: 'SKU-CAR-004', name: 'Fresh Carrot (Premium)', expected: 500, received: 500, batch: 'CR250114', expiry: '25 Jan 2025', scanned: true},
  ] as VerifyItem[],
  history: [
    {at: '14 Jan 2025, 10:31 AM', by: 'Aisha Sheikh', what: 'SKU-TOM-001 · pallet P-01 scanned'},
    {at: '14 Jan 2025, 10:38 AM', by: 'Aisha Sheikh', what: 'SKU-POT-002 · pallet P-02 scanned'},
    {at: '14 Jan 2025, 10:44 AM', by: 'Ravi Kumar', what: 'SKU-ONI-003 · pallet P-03 scanned'},
    {at: '14 Jan 2025, 10:52 AM', by: 'Ravi Kumar', what: 'SKU-CAR-004 · pallet P-04 scanned'},
  ],
};

/* ───────── QC inspection ───────── */
export const MOCK_QC = {
  grn: 'GRN-2025-00456',
  asn: 'ASN-2025-0183',
  receipt: 'RCV-2025-0097',
  item: {name: 'Tomato (Fresh)', sku: 'VEG-TOM-001', received: '1,000 kg', inspection: '1,000 kg', batch: 'BT-250318-01', expiry: '25 Apr 2025'},
  received: [
    {name: 'Tomato (Fresh)', sku: 'VEG-TOM-001', qty: '1,000 kg', status: 'In Inspection'},
    {name: 'Onion (Medium)', sku: 'VEG-ONI-002', qty: '800 kg', status: 'Queued'},
    {name: 'Potato (A Grade)', sku: 'VEG-POT-003', qty: '1,200 kg', status: 'Queued'},
  ],
  history: [
    {id: 'QC-250317-014', item: 'Cucumber (Fresh)', result: 'Pass', at: '17 Mar 2025, 04:10 PM', by: 'Rohit Sharma'},
    {id: 'QC-250317-011', item: 'Lettuce (Iceberg)', result: 'Fail', at: '17 Mar 2025, 11:42 AM', by: 'Aisha Sheikh'},
    {id: 'QC-250316-009', item: 'Carrot (Premium)', result: 'Pass', at: '16 Mar 2025, 02:05 PM', by: 'Dr. Meera'},
  ],
  checks: [
    {param: 'Appearance', spec: 'Fresh, firm, no major damage', pass: true, remark: 'Good appearance'},
    {param: 'Color', spec: 'Uniform red, natural', pass: true, remark: 'Uniform and ripe'},
    {param: 'Size', spec: '60 – 80 mm (avg.)', pass: true, remark: 'Within range'},
    {param: 'Firmness', spec: 'Firm, not mushy', pass: true, remark: 'Acceptable'},
    {param: 'Defects / Damage', spec: '≤ 2% minor defects', pass: true, remark: '< 1% minor defects'},
    {param: 'Foreign Material', spec: 'No soil, pests or foreign matter', pass: true, remark: 'Clean, no foreign material'},
  ],
  inspectors: ['Aisha Sheikh', 'Rohit Sharma', 'Dr. Meera'],
  date: '18 Mar 2025, 11:24 AM',
  notes: 'Overall quality is as per the specification. Lot is acceptable for GRN.',
};

/* ───────── QC discrepancy review ───────── */
export type DiscType = 'Damaged' | 'Short' | 'Excess' | 'Rejected';
export const MOCK_DISCREPANCY = {
  asn: 'ASN-2506-0148',
  po: 'PO-2506-0073',
  vendor: 'Fresh Harvest Co.',
  received: '25 Jun 2025, 10:24 AM',
  dock: 'D-03',
  skus: 4,
  ordered: 2000,
  items: [
    {sku: 'APL-001', name: 'Apple – Red (1 kg)', ordered: 1000, received: 880, type: 'Damaged' as DiscType},
    {sku: 'BAN-002', name: 'Banana – Cavendish (1 kg)', ordered: 600, received: 520, type: 'Short' as DiscType},
    {sku: 'LET-003', name: 'Lettuce – Iceberg (500 g)', ordered: 400, received: 440, type: 'Excess' as DiscType},
  ],
  reasons: ['DAM-01 – Product damage', 'SHT-01 – Short supply', 'EXC-01 – Excess supply', 'QLT-02 – Quality below spec'],
  comment: '120 units of apples found with bruises and crushed packaging during QC.',
  evidence: ['apple_damage_01.jpg', 'packaging_issue.jpg'],
};

/* ───────── GRN & Consignments dashboard ───────── */
export const MOCK_GRN_KPIS = [
  {label: 'Total Consignments', value: '156', delta: '+12% vs last 7 days'},
  {label: 'Pending GRNs', value: '24', delta: '+8% vs last 7 days'},
  {label: 'Received Quantity', value: '48,750 kg', delta: '+16% vs last 7 days'},
  {label: 'QC Holds', value: '6', delta: '+2 vs last 7 days'},
  {label: 'Discrepancies', value: '4', delta: '+1 vs last 7 days'},
];
export const MOCK_GRN_TREND = [
  {day: '12 Jan', kg: 5200, cons: 14},
  {day: '13 Jan', kg: 6400, cons: 17},
  {day: '14 Jan', kg: 6100, cons: 16},
  {day: '15 Jan', kg: 7300, cons: 19},
  {day: '16 Jan', kg: 8450, cons: 21},
  {day: '17 Jan', kg: 6900, cons: 18},
  {day: '18 Jan', kg: 8000, cons: 20},
];
export const MOCK_SUPPLIER_PERF = [
  {label: 'On-time & Accurate', pct: 92},
  {label: 'With Discrepancy', pct: 5},
  {label: 'QC Hold / Blocked', pct: 3},
];
export type GrnTab = 'ready' | 'pending' | 'blocked' | 'generated';
export const MOCK_GRN_TABS: {id: GrnTab; label: string; count: number}[] = [
  {id: 'ready', label: 'Ready for GRN', count: 24},
  {id: 'pending', label: 'Pending Approval', count: 6},
  {id: 'blocked', label: 'Blocked GRN', count: 3},
  {id: 'generated', label: 'Generated GRN', count: 123},
];
export const MOCK_GRN_DASH_ROWS: {cn: string; asn: string; supplier: string; items: number; qty: string; tab: GrnTab}[] = [
  {cn: 'CSN-2025-01456', asn: 'ASN-78901', supplier: 'Fresh Harvest Pvt. Ltd.', items: 12, qty: '6,250 kg', tab: 'ready'},
  {cn: 'CSN-2025-01457', asn: 'ASN-78902', supplier: 'Green Valley Farms', items: 8, qty: '4,500 kg', tab: 'ready'},
  {cn: 'CSN-2025-01458', asn: 'ASN-78903', supplier: 'AgriRoot Foods', items: 15, qty: '7,800 kg', tab: 'ready'},
  {cn: 'CSN-2025-01459', asn: 'ASN-78904', supplier: "Nature's Basket", items: 10, qty: '5,200 kg', tab: 'ready'},
  {cn: 'CSN-2025-01440', asn: 'ASN-78885', supplier: 'SunValley Produce', items: 6, qty: '2,450 kg', tab: 'pending'},
  {cn: 'CSN-2025-01441', asn: 'ASN-78886', supplier: 'GrowWell Traders', items: 4, qty: '480 kg', tab: 'pending'},
  {cn: 'CSN-2025-01449', asn: 'ASN-78894', supplier: 'NatureHarvest Co.', items: 12, qty: '2,400 kg', tab: 'blocked'},
  {cn: 'CSN-2025-01437', asn: 'ASN-78880', supplier: 'PureAgri Exports', items: 10, qty: '1,500 kg', tab: 'generated'},
  {cn: 'CSN-2025-01436', asn: 'ASN-78879', supplier: 'FarmRoots Pvt. Ltd.', items: 6, qty: '900 kg', tab: 'generated'},
];
export const MOCK_GRN_ALERTS = [
  {title: 'Quantity discrepancy', ref: 'CSN-2025-01452 · 350 kg variance', count: 2, tone: 'orange', href: '/receiving/variances'},
  {title: 'QC hold stock', ref: 'CSN-2025-01449 · Awaiting reinspection', count: 3, tone: 'orange', href: '/receiving/inspection'},
  {title: 'Pending GRN approval', ref: 'CSN-2025-01440 · Approval from head', count: 6, tone: 'orange', href: '/inbound/grn/GRN-2025-01486'},
  {title: 'Vendor debit note required', ref: 'CSN-2025-01437 · Damage reported', count: 1, tone: 'grey', href: '/receiving/debit-note'},
];

/* ───────── GRN queue (with side panel) ───────── */
export type GrnStatus = 'Ready for GRN' | 'Pending Approval' | 'Blocked' | 'Generated';
export interface GrnQueueRow {
  asn: string;
  po: string;
  vendor: string;
  items: number;
  qty: number;
  status: GrnStatus;
  grn?: string;
  cn: string;
  asnDate: string;
  expected: string;
  dock: string;
  lines: {name: string; qty: string; status: 'Accepted' | 'Rejected' | 'Pending'}[];
}
const LINES = [
  {name: 'Tomato (SKU-TM-001)', qty: '300 Kg', status: 'Accepted' as const},
  {name: 'Onion (SKU-ON-002)', qty: '200 Kg', status: 'Accepted' as const},
  {name: 'Potato (SKU-PT-003)', qty: '400 Kg', status: 'Accepted' as const},
];
export const MOCK_GRN_QUEUE: GrnQueueRow[] = [
  {asn: 'ASN-100784', po: 'PO-450021', vendor: 'AgriFresh Supplies', items: 8, qty: 1200, status: 'Ready for GRN', cn: 'CS-784512', asnDate: '08 Jan 2025', expected: '10 Jan 2025', dock: 'Dock – D02', lines: LINES},
  {asn: 'ASN-100785', po: 'PO-450022', vendor: 'GreenLeaf Foods', items: 5, qty: 600, status: 'Pending Approval', cn: 'CS-784513', asnDate: '08 Jan 2025', expected: '10 Jan 2025', dock: 'Dock – D01', lines: LINES.slice(0, 2)},
  {asn: 'ASN-100786', po: 'PO-450023', vendor: 'NatureHarvest Co.', items: 12, qty: 2400, status: 'Blocked', cn: 'CS-784514', asnDate: '09 Jan 2025', expected: '11 Jan 2025', dock: 'Dock – D03', lines: [LINES[0], {name: 'Cabbage (SKU-CB-004)', qty: '150 Kg', status: 'Rejected'}]},
  {asn: 'ASN-100787', po: 'PO-450024', vendor: 'FarmRoots Pvt. Ltd.', items: 6, qty: 900, status: 'Ready for GRN', cn: 'CS-784515', asnDate: '09 Jan 2025', expected: '11 Jan 2025', dock: 'Dock – D02', lines: LINES},
  {asn: 'ASN-100788', po: 'PO-450025', vendor: 'PureAgri Exports', items: 10, qty: 1500, status: 'Generated', grn: 'GRN-2025-01480', cn: 'CS-784516', asnDate: '10 Jan 2025', expected: '12 Jan 2025', dock: 'Dock – D04', lines: LINES},
  {asn: 'ASN-100789', po: 'PO-450026', vendor: 'GrowWell Traders', items: 4, qty: 480, status: 'Generated', grn: 'GRN-2025-01481', cn: 'CS-784517', asnDate: '10 Jan 2025', expected: '12 Jan 2025', dock: 'Dock – D01', lines: LINES.slice(1)},
  {asn: 'ASN-100790', po: 'PO-450027', vendor: 'SunValley Produce', items: 7, qty: 1050, status: 'Ready for GRN', cn: 'CS-784518', asnDate: '11 Jan 2025', expected: '13 Jan 2025', dock: 'Dock – D03', lines: LINES},
  {asn: 'ASN-100791', po: 'PO-450028', vendor: 'GreenHarvest Foods', items: 9, qty: 1320, status: 'Pending Approval', cn: 'CS-784519', asnDate: '11 Jan 2025', expected: '13 Jan 2025', dock: 'Dock – D02', lines: LINES},
];
export const MOCK_GRN_QUEUE_KPIS = {variance: '1.8%', total: 102, generatedBase: 84};

/* ───────── Consignments list ───────── */
export interface ConsignmentRow {
  id: string;
  supplier: string;
  vehicle: string;
  expected: number;
  received: number;
  dock: string;
  arrival: string;
  grn: 'Ready for GRN' | 'Pending Approval' | 'Generated' | 'Blocked';
  qc: 'Passed' | 'Failed';
}
const CN_SUPPLIERS = ['FreshHarvest Foods', 'GreenFields Agro', 'NutriGrow Exports', 'SunValley Produce', 'Organic Valley', 'AgroFresh Exports', 'FarmRoot Supplies', 'GreenLeaf Farms', 'PureAgri Exports'];
const CN_GRN: ConsignmentRow['grn'][] = ['Ready for GRN', 'Pending Approval', 'Generated', 'Blocked', 'Ready for GRN', 'Ready for GRN', 'Generated', 'Ready for GRN', 'Pending Approval', 'Ready for GRN', 'Generated', 'Pending Approval', 'Ready for GRN', 'Generated', 'Ready for GRN', 'Pending Approval', 'Generated', 'Ready for GRN'];
const CN_VEH = ['MH12 AB 4587', 'DL1L AC 9821', 'GJ05 HT 7734', 'MH14 JK 6654', 'UP32 KL 9090', 'KA03 MN 2211', 'TS09 EF 4410', 'AP16 CD 8802', 'RJ14 GH 5523'];
const CN_EXP = [4200, 3000, 5000, 2500, 3600, 2800, 4100, 1900, 3300];
const CN_DIFF = [0, -20, 0, -50, 0, 0, -15, 0, 10];
const CN_TIME = ['06 Jan, 10:24 AM', '06 Jan, 09:52 AM', '05 Jan, 04:17 PM', '05 Jan, 01:08 PM', '05 Jan, 10:12 AM', '04 Jan, 05:40 PM', '04 Jan, 02:15 PM', '04 Jan, 11:02 AM', '03 Jan, 03:30 PM'];
export const MOCK_CONSIGNMENTS: ConsignmentRow[] = CN_GRN.map((grn, i) => {
  const k = i % 9;
  return {
    id: `CON-2025-${String(456 - i).padStart(5, '0')}`,
    supplier: CN_SUPPLIERS[k],
    vehicle: CN_VEH[k],
    expected: CN_EXP[k],
    received: CN_EXP[k] + CN_DIFF[k],
    dock: `D-0${(i % 4) + 1}`,
    arrival: CN_TIME[k],
    grn,
    qc: grn === 'Blocked' ? 'Failed' : 'Passed',
  };
});

/* ───────── Create GRN ───────── */
export const MOCK_CREATE_GRN = {
  suppliers: ['GreenHarvest Foods Pvt. Ltd.', 'FreshHarvest Foods', 'GreenFields Agro', 'AgriFresh Supplies'],
  supplierCodes: {'GreenHarvest Foods Pvt. Ltd.': 'SUP-000438', 'FreshHarvest Foods': 'SUP-000412', 'GreenFields Agro': 'SUP-000377', 'AgriFresh Supplies': 'SUP-000455'} as Record<string, string>,
  pos: ['PO-2025-01482', 'PO-2025-01476', 'PO-2025-01468'],
  asn: 'ASN-2025-00876',
  consignment: 'CON-2503-0678',
  receiving: 'RCV-2503-0192',
  date: '2025-03-12',
  warehouses: ['Main Warehouse (WH-01)', 'Mother WH – Eluru', 'Tanuku C&F'],
  vehicle: 'MH12AB4567',
  driver: 'Rakesh Kumar',
  gate: 'GATE-2503-1024',
  docks: ['D-01', 'D-02', 'D-03', 'D-04'],
  items: [
    {sku: 'SKU-VEG-001', name: 'Fresh Tomato', grade: 'Grade A', ordered: 1000, received: 1000, accepted: 1000, batch: 'TM250312A', expiry: '25 Mar 2025', qc: 'Passed'},
    {sku: 'SKU-VEG-002', name: 'Potato', grade: 'Grade A', ordered: 2000, received: 1980, accepted: 1980, batch: 'PT250312B', expiry: '10 Apr 2025', qc: 'Passed'},
    {sku: 'SKU-VEG-003', name: 'Onion', grade: 'Medium Size', ordered: 1500, received: 1500, accepted: 1500, batch: 'ON250312A', expiry: '15 Apr 2025', qc: 'Passed'},
    {sku: 'SKU-VEG-004', name: 'Carrot', grade: 'Premium', ordered: 500, received: 520, accepted: 520, batch: 'CR250312A', expiry: '20 Mar 2025', qc: 'Review'},
  ],
  attachments: [
    {name: 'Delivery_Challan.pdf', size: '1.2 MB'},
    {name: 'COA_Batch_TM250312A.pdf', size: '856 KB'},
  ],
};

/* ───────── GRN detail ───────── */
export const MOCK_GRN_DETAIL = {
  id: 'GRN-2025-01486',
  supplier: 'FreshFields Foods',
  asn: 'ASN-2025-00987',
  po: 'PO-2025-00456',
  cn: 'CON-250118-01',
  gate: 'GE-2025-00721',
  receiving: 'RCV-2025-00618',
  date: '20 Jan 2025',
  vehicle: 'MH12 AB 4587',
  items: [
    {name: 'Fresh Tomato (Grade A)', sku: 'SKU-FT-001', ordered: 500, received: 500},
    {name: 'Fresh Cucumber', sku: 'SKU-FC-002', ordered: 400, received: 385},
    {name: 'Lettuce (Iceberg)', sku: 'SKU-LT-003', ordered: 300, received: 300},
  ],
  remarks: 'Short receipt for Cucumber (-15 Units) as per receiving and QC verification.',
  inspector: 'Rohit Sharma',
  inspected: '20 Jan 2025, 10:42 AM',
  comments: [{by: 'Rohit Sharma', at: '20 Jan 2025, 10:45 AM', text: 'All items QC passed. Short receipt of Cucumber (-15 Units) recorded as variance.'}],
  history: [
    {id: 'GRN-2025-01481', vendor: 'GrowWell Traders', at: '18 Jan 2025', status: 'Generated'},
    {id: 'GRN-2025-01480', vendor: 'PureAgri Exports', at: '18 Jan 2025', status: 'Generated'},
    {id: 'GRN-2025-01474', vendor: 'NatureHarvest Co.', at: '17 Jan 2025', status: 'Rejected'},
  ],
};

/* ───────── Consignment detail ───────── */
export const MOCK_CONSIGNMENT_DETAIL = {
  id: 'CSN-2025-00487',
  asn: 'ASN-2025-0234',
  po: 'PO-2025-1187',
  arrival: '24 Jan 2025, 10:24 AM',
  grn: 'GRN-2025-00487',
  steps: [
    {label: 'ASN Verified', at: '24 Jan, 09:12 AM'},
    {label: 'Gate Entry', at: '24 Jan, 10:24 AM'},
    {label: 'Unloading', at: '24 Jan, 11:05 AM'},
    {label: 'Receiving', at: '24 Jan, 11:42 AM'},
    {label: 'QC Passed', at: '24 Jan, 01:10 PM'},
    {label: 'GRN Completed', at: 'GRN-2025-00487'},
  ],
  supplier: {name: 'FreshGrow Agro Pvt. Ltd.', code: 'SUP-00045', city: 'Mumbai, Maharashtra', phone: '+91 98765 43210'},
  vehicle: {no: 'MH12 AB 4590', driver: 'Ravi Kumar', contact: '+91 98204 56789'},
  dock: {dock: 'Dock D-03', scheduled: '10:00 AM – 12:00 PM', unloading: '24 Jan, 11:05 AM'},
  grnInfo: {no: 'GRN-2025-00487', date: '24 Jan 2025, 01:25 PM', by: 'Aisha Sheikh'},
  items: [
    {sku: 'SKU-FT-001', name: 'Fresh Tomato (10 kg)', unit: 'Cartons', ordered: 100, received: 100, accepted: 100},
    {sku: 'SKU-ON-002', name: 'Onion (20 kg Bag)', unit: 'Bags', ordered: 200, received: 198, accepted: 198},
    {sku: 'SKU-PT-003', name: 'Potato (25 kg Bag)', unit: 'Bags', ordered: 150, received: 150, accepted: 150},
  ],
  docs: [
    {name: 'Commercial Invoice.pdf', size: '2.4 MB'},
    {name: 'Packing List.pdf', size: '1.1 MB'},
    {name: 'Certificate of Analysis (COA).pdf', size: '1.6 MB'},
    {name: 'Transport / LR Copy.pdf', size: '1.2 MB'},
  ],
  qc: [
    {param: 'Appearance & freshness', result: 'Pass'},
    {param: 'Packaging integrity', result: 'Pass'},
    {param: 'Temperature on arrival (4 °C)', result: 'Pass'},
    {param: 'Foreign material', result: 'Pass'},
  ],
  log: [
    {at: '24 Jan, 01:25 PM', text: 'GRN-2025-00487 generated by Aisha Sheikh'},
    {at: '24 Jan, 01:10 PM', text: 'QC passed by Rohit Sharma · 4 of 4 checks'},
    {at: '24 Jan, 11:42 AM', text: 'Receiving complete · Onion short by 2 bags'},
    {at: '24 Jan, 11:05 AM', text: 'Unloading started at Dock D-03'},
    {at: '24 Jan, 10:24 AM', text: 'Gate entry · MH12 AB 4590'},
    {at: '24 Jan, 09:12 AM', text: 'ASN-2025-0234 verified'},
  ],
};

/* ───────── GRN Queue (ready list) & Consignment Ledger ───────── */
export type ManifestTab = 'ready' | 'yet' | 'generated' | 'variance';
export interface ManifestRow {
  id: string;
  vendor: string;
  product: string;
  po: string;
  expected: number;
  accepted?: number;
  rejected?: number;
  tab: ManifestTab;
}
const MANIFEST_BASE = [
  {vendor: 'ABC Feeds', product: 'Poultry Feed Mix (50kg bags)', po: 'PO-4578', expected: 1000},
  {vendor: 'NutriCare', product: 'Vitamin Mineral Premix', po: 'PO-4579', expected: 500},
  {vendor: 'AgroLife', product: 'Organic Fertilizer Concentrate', po: 'PO-4581', expected: 2000},
  {vendor: 'Green Feed', product: 'Silage Bales Grade A', po: 'PO-4582', expected: 1500},
  {vendor: 'Kisan Agro', product: 'Calf Starter 25 kg', po: 'PO-4585', expected: 800},
  {vendor: 'VetPlus', product: 'Layer Feed 50 kg', po: 'PO-4588', expected: 1200},
];
export const MOCK_MANIFESTS: ManifestRow[] = [
  ...MANIFEST_BASE.map((m, i) => ({...m, id: `SHP-2026-00${i + 1}`, tab: 'ready' as const})),
  ...MANIFEST_BASE.slice(0, 3).map((m, i) => ({...m, id: `SHP-2026-01${i + 1}`, tab: 'yet' as const})),
  ...MANIFEST_BASE.slice(0, 5).map((m, i) => ({...m, id: `SHP-2025-09${i + 1}`, tab: 'generated' as const, accepted: m.expected - [5, 0, 12, 0, 3][i], rejected: [5, 0, 12, 0, 3][i]})),
  ...MANIFEST_BASE.slice(1, 4).map((m, i) => ({...m, id: `SHP-2026-02${i + 1}`, tab: 'variance' as const, accepted: m.expected - [12, 30, 8][i], rejected: [12, 30, 8][i]})),
];
export const MOCK_MANIFEST_COUNTS = {ready: 6, yet: 3, generated: 48, variance: 3};
