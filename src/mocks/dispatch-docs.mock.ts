/** Dispatch "Documents & Compliance" dashboard + "07.06 Invoice, Challan & E-way Bill" wizard (Figma). */
import type {StatusTone} from '@/types';

export type DocKind = 'Invoice' | 'Challan' | 'E-way Bill' | 'LR' | 'POD';

export const MOCK_DOC_KPIS = [
  {key: 'ready', label: 'Documents Ready', value: 1284, delta: '+8.9%', up: true, tone: 'orange' as StatusTone},
  {key: 'missing', label: 'Missing Files', value: 37, delta: '-22.6%', up: false, tone: 'orange' as StatusTone},
  {key: 'eway', label: 'E-way Bills Generated', value: 1066, delta: '+11.8%', up: true, tone: 'green' as StatusTone},
  {key: 'vehicle', label: 'Vehicle Docs Verified', value: 945, delta: '+6.4%', up: true, tone: 'green' as StatusTone},
  {key: 'holds', label: 'Dispatch Holds', value: 12, delta: '-40.0%', up: false, tone: 'red' as StatusTone},
];

export const MOCK_COMPLIANCE = {
  score: 93,
  delta: '+3.8 pp vs. last 7 days',
  parts: [
    {label: 'Docs Compliance', value: 95},
    {label: 'Vehicle Compliance', value: 92},
    {label: 'Statutory (EWB/GST)', value: 94},
    {label: 'Dispatch Readiness', value: 91},
  ],
};

export const MOCK_GENERATION = [
  {label: 'Invoice', done: 1260, total: 1284},
  {label: 'Challan', done: 1248, total: 1284},
  {label: 'E-way Bill', done: 1066, total: 1284},
  {label: 'LR (Lorry Receipt)', done: 982, total: 1284},
  {label: 'POD Template', done: 615, total: 1284},
];

export const MOCK_READINESS = {
  steps: [
    {label: 'Documents', sub: 'Ready', value: '1,284 / 1,284', done: true},
    {label: 'Compliance', sub: 'Verified', value: '945 / 957', done: true},
    {label: 'Dispatch', sub: 'Ready', value: '132 / 145', done: false},
  ],
  pending: 132,
};

export type DocTemplate = {id: string; name: string; kind: string; updated: string; active: boolean};
export const MOCK_TEMPLATES: DocTemplate[] = [
  {id: 'TPL-INV', name: 'Invoice', kind: 'Invoice', updated: '12 Jan 2025', active: true},
  {id: 'TPL-CHL', name: 'Challan', kind: 'Challan', updated: '10 Jan 2025', active: true},
  {id: 'TPL-EWB', name: 'E-way Bill', kind: 'E-way Bill', updated: '08 Jan 2025', active: true},
  {id: 'TPL-LR', name: 'LR', kind: 'LR', updated: '05 Jan 2025', active: true},
  {id: 'TPL-POD', name: 'POD', kind: 'POD', updated: '02 Jan 2025', active: true},
];

export type CheckItem = {id: string; label: string; verified: boolean; pending: number};
export const MOCK_CHECKLIST: CheckItem[] = [
  {id: 'veh', label: 'Vehicle documents (RC, Insurance, Fitness)', verified: true, pending: 0},
  {id: 'kyc', label: 'Driver KYC & License', verified: true, pending: 0},
  {id: 'ewb', label: 'E-way Bill validity (≥ delivery ETA)', verified: false, pending: 32},
  {id: 'lr', label: 'LR / Consignment copy attached', verified: false, pending: 18},
  {id: 'pod', label: 'POD template (for delivery confirmation)', verified: false, pending: 37},
  {id: 'gst', label: 'GST & invoice details validation', verified: false, pending: 12},
];

export type RecentDoc = {no: string; type: DocKind; order: string; generated: string; status: string};
export const MOCK_RECENT_DOCS: RecentDoc[] = [
  {no: 'INV-78432', type: 'Invoice', order: 'DSP-3184', generated: '15 Jan, 4:26 PM', status: 'Generated'},
  {no: 'CHL-78432', type: 'Challan', order: 'DSP-3184', generated: '15 Jan, 4:26 PM', status: 'Generated'},
  {no: 'EWB-99321', type: 'E-way Bill', order: 'DSP-3184', generated: '15 Jan, 4:27 PM', status: 'Active'},
  {no: 'LR-66781', type: 'LR', order: 'DSP-3184', generated: '15 Jan, 4:28 PM', status: 'Uploaded'},
  {no: 'POD-TMP-512', type: 'POD', order: 'DSP-3184', generated: '15 Jan, 4:28 PM', status: 'Ready'},
  {no: 'INV-78431', type: 'Invoice', order: 'DSP-3183', generated: '15 Jan, 3:58 PM', status: 'Generated'},
  {no: 'CHL-78431', type: 'Challan', order: 'DSP-3183', generated: '15 Jan, 3:58 PM', status: 'Generated'},
  {no: 'EWB-99318', type: 'E-way Bill', order: 'DSP-3183', generated: '15 Jan, 4:01 PM', status: 'Active'},
];

export const MOCK_PREVIEW = {
  dispatch: 'DSP-3184',
  docs: [
    {type: 'Invoice' as DocKind, no: 'INV-78432'},
    {type: 'Challan' as DocKind, no: 'CHL-78432'},
    {type: 'E-way Bill' as DocKind, no: 'EWB-99321'},
    {type: 'LR' as DocKind, no: 'LR-66781'},
    {type: 'POD' as DocKind, no: 'POD-TMP-512'},
  ],
};

export type AuditEvent = {title: string; detail: string; at: string; by: string; icon: 'doc' | 'shield' | 'upload' | 'truck'};
export const MOCK_AUDIT: AuditEvent[] = [
  {title: 'Documents generated', detail: 'Invoice, Challan & E-way bill generated for DSP-3184', at: '15 Jan, 4:26 PM', by: 'R', icon: 'doc'},
  {title: 'Compliance verified', detail: 'Vehicle & driver documents verified for AP 39 UB 4402', at: '15 Jan, 4:22 PM', by: 'S', icon: 'shield'},
  {title: 'LR uploaded', detail: 'LR-66781 uploaded (signed copy) by transporter', at: '15 Jan, 4:18 PM', by: 'K', icon: 'upload'},
  {title: 'Dispatch marked ready', detail: 'All dispatch documents complete for DSP-3184', at: '15 Jan, 4:28 PM', by: 'A', icon: 'truck'},
  {title: 'E-way Bill extended', detail: 'EWB-99307 validity extended by 1 day (vehicle breakdown)', at: '15 Jan, 3:40 PM', by: 'R', icon: 'doc'},
  {title: 'Dispatch hold released', detail: 'DSP-3176 hold released after GST correction', at: '15 Jan, 3:12 PM', by: 'S', icon: 'shield'},
];

/* ───────────── 07.06 Invoice, Challan & E-way Bill ───────────── */

export const INVOICE_STEPS = ['Basic Details', 'Items & Quantities', 'Tax & Invoice', 'E-way Bill', 'Review'] as const;

export type LineItem = {id: string; product: string; desc: string; sku: string; qty: number; uom: string; price: number; gst: number};
export type SupportDoc = {id: string; name: string; size: number};
export type GeneratedDoc = {id: string; kind: 'Invoice' | 'Challan' | 'E-way Bill'; name: string; size: number; at: string};

export type InvoiceDraft = {
  step: number;
  docType: string;
  invoiceNo: string;
  invoiceDate: string;
  terms: string;
  consignee: string;
  vehicle: string;
  driver: string;
  dispatchDate: string;
  transporter: string;
  distanceKm: number;
  transportMode: string;
  ewbNo: string;
  items: LineItem[];
  supporting: SupportDoc[];
  generated: GeneratedDoc[];
  savedAt?: string;
};

export const MOCK_SHIPMENT = 'DSP-2501-0842';

export const MOCK_SELLER = {name: 'FarmX Warehouses Pvt. Ltd.', address: 'Mother WH – Eluru, AP – 521102', gstin: '37AABCF1234M1ZL'};

export const MOCK_CONSIGNEES = [
  {id: 'gf', name: 'GreenField Poultry Pvt. Ltd.', lines: ['Plot No. 24, Agro Park, Gannavaram,', 'Krishna, AP – 521101'], gstin: '37AAGFG5678P1Z6'},
  {id: 'sv', name: 'Sri Venkateswara Hatcheries', lines: ['D.No. 4-12, Industrial Estate,', 'Vijayawada, AP – 520007'], gstin: '37AACFS4412K1Z9'},
  {id: 'ka', name: 'Krishna Agro Farms LLP', lines: ['Sy. No. 112, NH-16 Bypass,', 'Guntur, AP – 522001'], gstin: '37AAKFK2201L1Z3'},
];

export const MOCK_CATALOG = [
  {product: 'Layer Feed 50kg', desc: 'Commercial Poultry Pellet Type-2', sku: 'LF-050', uom: 'Bags', price: 1850, gst: 5},
  {product: 'Broiler Mineral Premix', desc: 'Trace Mineral Formulation Batch-D', sku: 'BMP-020', uom: 'Drums', price: 4200, gst: 18},
  {product: 'Broiler Starter Crumble 50kg', desc: 'Pre-starter crumble, 0–10 days', sku: 'BSC-050', uom: 'Bags', price: 2150, gst: 5},
  {product: 'Vitamin AD3E Liquid 5L', desc: 'Water-soluble vitamin supplement', sku: 'VAD-005', uom: 'Cans', price: 1380, gst: 18},
];

export const INVOICE_OPTIONS = {
  docTypes: ['Tax Invoice', 'Bill of Supply', 'Delivery Challan'],
  terms: ['Immediate', '7 Days', '15 Days', '30 Days', '45 Days'],
  drivers: ['Surinder Singh', 'Ravi Kumar', 'Mahesh Babu', 'Anil Yadav'],
  transporters: ['FarmX Fleet', 'VRL Logistics', 'Shree Maruti Courier', 'Gati Ltd.'],
  modes: ['Road', 'Rail', 'Air', 'Ship'],
};

export const MOCK_INVOICE_DRAFT: InvoiceDraft = {
  step: 2,
  docType: 'Tax Invoice',
  invoiceNo: 'INV-25-01-0486',
  invoiceDate: '2025-01-28',
  terms: '7 Days',
  consignee: 'gf',
  vehicle: 'AP 39 UB 4402',
  driver: 'Surinder Singh',
  dispatchDate: '2025-01-28',
  transporter: 'FarmX Fleet',
  distanceKm: 42,
  transportMode: 'Road',
  ewbNo: '',
  items: [
    {id: 'li1', ...MOCK_CATALOG[0], qty: 100},
    {id: 'li2', ...MOCK_CATALOG[1], qty: 25},
  ],
  supporting: [
    {id: 'sd1', name: 'Purchase_Order_PO-7845.pdf', size: 1.4 * 1024 * 1024},
    {id: 'sd2', name: 'Delivery_Instruction.pdf', size: 620 * 1024},
  ],
  generated: [
    {id: 'gd1', kind: 'Invoice', name: 'Invoice_INV-25-01-0486.pdf', size: 1.2 * 1024 * 1024, at: '28 Jan, 10:12 AM'},
    {id: 'gd2', kind: 'Challan', name: 'Challan_CHL-25-01-0486.pdf', size: 980 * 1024, at: '28 Jan, 10:13 AM'},
    {id: 'gd3', kind: 'E-way Bill', name: 'EwayBill_EWB7812.pdf', size: 1.1 * 1024 * 1024, at: '28 Jan, 10:15 AM'},
  ],
};
