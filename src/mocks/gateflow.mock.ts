/**
 * Sample data for the Inbound Operations / Gate & Weighbridge Figma set:
 * Inbound dashboard, Expected Shipments, Shipment detail, ASN Submitted,
 * Vendor ASN review, Gate queue, Vehicle arrival, Gate documents,
 * Weighbridge measurement, Gate variance, Gate approval, Dock board.
 */
import type {StatusTone} from '@/types';

/* ── Inbound Operations dashboard ─────────────────────────────── */
export const MOCK_IB_KPIS = [
  {value: 28, label: 'Expected Shipments', icon: 'box'},
  {value: 12, label: 'At Gate / Inbound', icon: 'truck'},
  {value: 9, label: 'Pending QC', icon: 'shield'},
  {value: 7, label: 'GRN Ready', icon: 'file'},
  {value: 7, label: 'QR Pending', icon: 'qr'},
  {value: 5, label: 'Put-away Pending', icon: 'warehouse'},
] as const;

export type ShipmentFilter = 'all' | 'expected' | 'verified' | 'asn' | 'verification';
export const MOCK_IB_FILTERS: readonly {id: ShipmentFilter; label: string; count: number}[] = [
  {id: 'all', label: 'All', count: 68},
  {id: 'expected', label: 'Expected Shipments', count: 28},
  {id: 'verified', label: 'Verified', count: 15},
  {id: 'asn', label: 'ASN Submitted', count: 8},
  {id: 'verification', label: 'Under Verification', count: 5},
];

export interface InboundShipment {
  id: string;
  po: string;
  vendor: string;
  material: string;
  arrival: string;
  warehouse: string;
  status: string;
  tone: StatusTone;
  action: string;
  href: string;
  filter: ShipmentFilter;
}
export const MOCK_IB_SHIPMENTS: InboundShipment[] = [
  {id: 'CN-2026-0087', po: 'PO-2026-1042', vendor: 'ABC Pharma', material: 'Vaccines / supplements', arrival: '02 Dec · 10:30 AM', warehouse: 'Mother WH – Eluru', status: 'ASN submitted', tone: 'green', action: 'View ASN', href: '/inbound/shipments/CN-2026-0087', filter: 'asn'},
  {id: 'CN-2026-0088', po: 'PO-2026-1048', vendor: 'Godavari Biologicals', material: '125 packs · Cold chain', arrival: '02 Dec · 12:15 PM', warehouse: 'Tanuku C&F', status: 'Docs pending', tone: 'amber', action: 'Review docs', href: '/inbound/asn-review', filter: 'verification'},
  {id: 'CN-2026-0089', po: 'PO-2026-1045', vendor: 'AP Agri Feed · 240 bags', material: 'Ambient feed stock', arrival: '03 Dec · 09:00 AM', warehouse: 'Mother WH – Eluru', status: 'Expected', tone: 'blue', action: 'View PO', href: '/inbound/expected', filter: 'expected'},
  {id: 'CN-2026-0090', po: 'PO-2026-1046', vendor: 'AP Agri Feed · 240 bags', material: 'Ambient feed stock', arrival: '03 Dec · 09:00 AM', warehouse: 'Mother WH – Eluru', status: 'Verified', tone: 'blue', action: 'View', href: '/gate/entry', filter: 'verified'},
  {id: 'CN-2026-0091', po: 'PO-2026-1050', vendor: 'GreenField Fertilizers', material: 'NPK Fertilizer · 2,400 bags', arrival: '03 Dec · 12:30 PM', warehouse: 'Mother WH – Eluru', status: 'Expected', tone: 'blue', action: 'View PO', href: '/inbound/expected', filter: 'expected'},
  {id: 'CN-2026-0092', po: 'PO-2026-1051', vendor: 'CropPlus Agro', material: 'Crop Protector 1 L', arrival: '04 Dec · 04:30 PM', warehouse: 'Tanuku C&F', status: 'ASN submitted', tone: 'green', action: 'View ASN', href: '/inbound/shipments/CN-2026-0092', filter: 'asn'},
  {id: 'CN-2026-0093', po: 'PO-2026-1052', vendor: 'NutriCare', material: 'Mineral mix · 600 bags', arrival: '04 Dec · 10:00 AM', warehouse: 'Mother WH – Eluru', status: 'Verified', tone: 'blue', action: 'View', href: '/gate/entry', filter: 'verified'},
  {id: 'CN-2026-0094', po: 'PO-2026-1053', vendor: 'AgroLife', material: 'Layer Feed 50 kg', arrival: '05 Dec · 11:00 AM', warehouse: 'Mother WH – Eluru', status: 'Docs pending', tone: 'amber', action: 'Review docs', href: '/inbound/asn-review', filter: 'verification'},
];

export const MOCK_IB_RULES = [
  {title: 'Vendor owns ASN creation', text: 'Warehouse Manager verifies; no warehouse-side creation'},
  {title: '3PL needs LR copy', text: 'Vendor-uploaded LR is required'},
  {title: 'Goods Received Note (GRN)', text: 'Generated only after quantity, QC and documents are clear'},
  {title: 'QR includes traceability', text: 'Manufacturer, consignment, batch and COA'},
  {title: 'No credit / postpaid', text: 'Not an inbound payment workflow'},
] as const;

export const MOCK_IB_STEPS = [
  {n: '1.ASN', text: 'Vendor Shipment (Review &Verify)', icon: 'box', href: '/gate/asn'},
  {n: '2.Gate', text: 'Vehicle Entry& Dock Schedule', icon: 'truck', href: '/gate'},
  {n: '3.QC', text: 'Receiving & Quality Check', icon: 'shield', href: '/receiving/quality'},
  {n: '4.GRN', text: 'Goods Received Note', icon: 'file', href: '/inbound'},
  {n: '5.QR', text: 'Label Generation & Printing', icon: 'qr', href: '/qr-label'},
  {n: '6.Put-away', text: 'Storage & Inventory Update', icon: 'warehouse', href: '/put-away'},
] as const;

/* ── Active consignment / shipment detail ─────────────────────── */
export const MOCK_CONSIGNMENT = {
  id: 'CN-2026-0087',
  vendor: 'ABC Pharma',
  summary: 'ABC Pharma · Poultry vaccine & feed supplements',
  status: 'ASN submitted',
  vehicle: 'AP 39 VT 8821',
  ownership: 'SOR',
  carrier: 'Third-party logistics',
  expected: '02 Dec, 10:30 AM',
  warehouse: 'Mother Warehouse – Eluru',
  po: 'PO-2026-1042',
};

/* ── Expected Shipments (vendor ASN queue) ────────────────────── */
export const MOCK_EXP_KPIS = [
  {label: 'Expected Today', value: 14, hint: 'Vendor shipments'},
  {label: 'ASN Received', value: 8, hint: 'Awaiting review'},
  {label: 'In Transit', value: 9, hint: 'On the road'},
  {label: 'At Gate', value: 6, hint: 'Pending checks'},
] as const;
export interface ExpectedRow {
  asn: string;
  po: string;
  vendor: string;
  eta: string;
  qty: string;
  state: string;
  tone: StatusTone;
  action: 'Review' | 'Gate' | 'View';
  received: boolean;
}
export const MOCK_EXP_ROWS: ExpectedRow[] = [
  {asn: 'ASN-7842', po: 'PO-FX-7842', vendor: 'ABC Feeds', eta: 'Today 10:30', qty: '4,800 bags', state: 'LR Pending', tone: 'red', action: 'Review', received: false},
  {asn: 'ASN-7843', po: 'PO-FX-7843', vendor: 'Greenfield', eta: 'Today 12:30', qty: '2,800 bags', state: 'Ready', tone: 'green', action: 'Gate', received: false},
  {asn: 'ASN-7844', po: 'PO-FX-7844', vendor: 'CropPlus', eta: 'Tomorrow', qty: '5,600 bags', state: 'In transit', tone: 'blue', action: 'View', received: false},
  {asn: 'ASN-7845', po: 'PO-FX-7845', vendor: 'NutriCare', eta: 'Tomorrow', qty: '1,200 bags', state: 'Docs pending', tone: 'amber', action: 'Review', received: false},
  {asn: 'ASN-7838', po: 'PO-FX-7838', vendor: 'AgroLife', eta: 'Yesterday 16:00', qty: '3,000 bags', state: 'Overdue', tone: 'red', action: 'View', received: false},
  {asn: 'ASN-7831', po: 'PO-FX-7831', vendor: 'Green Feed', eta: '24 Nov 09:00', qty: '2,000 bags', state: 'Received', tone: 'green', action: 'View', received: true},
];

/* ── Vendor ASN review page ───────────────────────────────────── */
export const MOCK_ASN_DOCS = [
  {name: 'Vendor delivery challan', sub: 'Document verification', ok: true},
  {name: 'PO / Proforma', sub: 'Document verification', ok: true},
  {name: 'Third-party LR copy', sub: 'Required for third-party vehicle', ok: false},
  {name: 'COA / Batch certificate', sub: 'Document verification', ok: true},
] as const;
export const MOCK_ASN_OWNERSHIP = [
  ['Created by', 'Vendor'],
  ['Warehouse role', 'Review / Request correction'],
  ['3PL vehicle', 'LR copy mandatory'],
  ['Consignment', 'CNS-2026-884'],
  ['Manufacturer / COA', 'Attached to unit traceability'],
] as const;
export interface DockRow {
  asn: string;
  vendor: string;
  product: string;
  qty: string;
  arrival: string;
  dock: string;
  status: string;
  tone: StatusTone;
}
export const MOCK_ASN_PO_LIST: DockRow[] = [
  {asn: 'ASN-7842', vendor: 'AgroMax Seeds', product: 'Layer Feed 50 kg', qty: '4,800 Bags', arrival: '10:00 AM', dock: 'A1', status: 'Receiving', tone: 'blue'},
  {asn: 'ASN-7843', vendor: 'GreenField Fertilizers', product: 'NPK Fertilizer', qty: '2,400 Bags', arrival: '12:30 PM', dock: 'A2', status: 'QC Pending', tone: 'orange'},
  {asn: 'ASN-7844', vendor: 'Godavari Biologicals', product: 'ND LaSota Vaccine', qty: '1,200 Vials', arrival: '02:00 PM', dock: 'B1', status: 'Scheduled', tone: 'orange'},
  {asn: 'ASN-7845', vendor: 'CropPlus Agro', product: 'Crop Protector 1 L', qty: '3,200 Bottles', arrival: '04:30 PM', dock: 'B2', status: 'In transit', tone: 'orange'},
];
export const MOCK_TIMELINE = [
  {at: '26 Nov · 08:45', text: 'ASN submitted by ABC Feeds'},
  {at: '26 Nov · 09:00', text: 'PO matched by Aisha'},
  {at: '26 Nov · 09:15', text: 'LR requested from vendor'},
] as const;

/* ── Gate & weighbridge (queue) ───────────────────────────────── */
export const MOCK_GQ_KPIS = [
  {label: 'Total Weighment', value: '85', delta: '+14.2%', hint: 'vs yesterday', icon: 'scale', tone: 'blue'},
  {label: 'Completed', value: '80', delta: '94.1%', hint: 'process throughput', icon: 'check', tone: 'green'},
  {label: 'Active Weighting', value: '5', delta: '', hint: 'Avg wait 7.2 mins', icon: 'bars', tone: 'blue'},
  {label: 'Held', value: '1', delta: '!', hint: 'Need Attention', icon: 'clock', tone: 'red'},
] as const;
export const MOCK_GQ_ACTIVITY = [
  {vehicle: 'MH-12-AB-1234', text: 'Gate In • 10:25 AM', tag: 'Bay 03', out: false},
  {vehicle: 'RJ-01-CD-5678', text: 'Gate Out • 10:20 AM', tag: 'Weighed', out: true},
  {vehicle: 'GJ-05-FF-9012', text: 'Gate In • 09:50 AM', tag: 'Bay 01', out: false},
] as const;
export type QueueTab = 'cleared' | 'expected' | 'hold' | 'gate' | 'weigh' | 'dock';
export const MOCK_GQ_TABS: readonly {id: QueueTab; label: string; count: number}[] = [
  {id: 'cleared', label: 'Cleared', count: 14},
  {id: 'expected', label: 'Expected Vehicles', count: 28},
  {id: 'hold', label: 'On Hold', count: 3},
  {id: 'gate', label: 'At Gate', count: 12},
  {id: 'weigh', label: 'Weighbridge', count: 10},
  {id: 'dock', label: 'Dock Schedule', count: 6},
];
export interface GateVehicleRow {
  vehicle: string;
  vendor: string;
  asn: string;
  arrival: string;
  status: string;
  tone: StatusTone;
  dock: string;
  action: string;
  href?: string;
  tabs: QueueTab[];
}
export const MOCK_GQ_ROWS: GateVehicleRow[] = [
  {vehicle: 'AP 39 VT 8821', vendor: 'ABC Pharma', asn: 'ASN-03872', arrival: '14 Jan, 10:24 AM', status: 'At Gate', tone: 'blue', dock: '—', action: 'Verify Documents', tabs: ['expected', 'gate']},
  {vehicle: 'TS 09 UA 5567', vendor: 'GreenHarvest Co.', asn: 'ASN-03871', arrival: '14 Jan, 10:36 AM', status: 'Weighbridge', tone: 'amber', dock: '—', action: 'Record Weight', href: '/gate/weighbridge', tabs: ['expected', 'weigh']},
  {vehicle: 'AP 16 TX 2290', vendor: 'NatureFresh Ltd.', asn: 'ASN-03870', arrival: '14 Jan, 11:02 AM', status: 'Documents Pending', tone: 'red', dock: '—', action: 'Verify Documents', tabs: ['expected', 'hold']},
  {vehicle: 'TN 22 BQ 7715', vendor: 'AgriSource Pvt. Ltd.', asn: 'ASN-03869', arrival: '14 Jan, 11:20 AM', status: 'Gate Approved', tone: 'green', dock: 'B3', action: 'Assign Dock', href: '/gate/dock', tabs: ['expected', 'cleared']},
  {vehicle: 'AP 37 HX 3344', vendor: 'Orchard Supplies', asn: 'ASN-03868', arrival: '14 Jan, 11:35 AM', status: 'Dock Allocated', tone: 'green', dock: 'B1', action: 'Send to Receiving', href: '/receiving', tabs: ['expected', 'dock', 'cleared']},
  {vehicle: 'KA 01 MN 4410', vendor: 'CropPlus Agro', asn: 'ASN-03867', arrival: '14 Jan, 11:50 AM', status: 'At Gate', tone: 'blue', dock: '—', action: 'Verify Documents', tabs: ['expected', 'gate']},
  {vehicle: 'AP 05 KL 9021', vendor: 'NutriCare', asn: 'ASN-03866', arrival: '14 Jan, 12:05 PM', status: 'Weighbridge', tone: 'amber', dock: '—', action: 'Record Weight', href: '/gate/weighbridge', tabs: ['expected', 'weigh']},
];
export const MOCK_GQ_MODAL = {
  shipment: 'SHP-2026-001',
  recipient: 'Shri Laxmi  Poultry Farm',
  recipientSub: 'Farm ID: VND-001 • Hyderabad',
  po: 'PO-2026-1234',
  eta: '26 Nov 2026, 10:30 AM',
  vehicleType: 'Multi-Axle Truck',
  vehicle: 'AP 37 BC 2210',
  driver: 'Ramesh Kumar',
  mobile: '+91 98765 43210',
  location: 'Weighbridge Terminal Bay 04',
  docs: [
    {name: 'Purchase Order', file: 'PO-2026-1234.pdf • 1.4 MB'},
    {name: 'Delivery Challan', file: 'DC-88912.pdf • 840 KB'},
    {name: 'E-way Bill', file: 'EWB-2026-9921.pdf • Valid till 28 Nov'},
  ],
  lines: [
    {name: 'Layer Feed 50kg', sku: 'LF- 050', qty: 100},
    {name: 'Layer Feed 50kg', sku: 'LF- 050', qty: 25},
  ],
  compliance: [
    {name: 'Vendor delivery challan', sub: 'Must correspond to the approved procurement PO'},
    {name: 'Purchase order reference', sub: 'Required for inbound document matching'},
    {name: 'Applicable e-way bill', sub: 'Verify where required for the shipment'},
    {name: '3PL logistics receipt (LR copy)', sub: 'Mandatory for third-party logistics; vendor uploads LR'},
    {name: 'Manufacturer COA / quality documents', sub: 'Required for applicable SKU and batch'},
  ],
};

/* ── Vehicle arrival / documents / weighbridge / variance / approval ── */
export const MOCK_VEHICLE = {
  vehicle: 'AP 39 VT 8821',
  asn: 'ASN-03872',
  po: 'PO-10421',
  driver: 'Ramesh Kumar',
  contact: '+91 98765 43210',
  license: 'DL08AB1234',
  transporter: 'Sri Venkateswara Logistics',
  transporterShort: 'SR Logistics',
  vendor: 'FreshFields Foods',
  qty: '1,200 Cases',
  items: '12 SKUs',
  seal: 'SL-778943',
  appointment: '14 Jan, 2025 | 10:00 AM',
  actual: '14 Jan, 2025 | 10:18 AM',
};
export const MOCK_ARRIVAL_FILES = [
  {name: 'Commercial Invoice.pdf', size: '2.4 MB'},
  {name: 'Packing List.pdf', size: '1.8 MB'},
  {name: 'E-way Bill.pdf', size: '1.2 MB'},
];
export const MOCK_ARRIVAL_TIMELINE = [
  {title: 'ASN Verified', sub: 'Shipment and documents verified.', at: '14 Jan, 09:40 AM'},
  {title: 'Vehicle At Gate (Current)', sub: 'Arrival details capturing in progress.', at: '14 Jan, 10:18 AM', current: true},
  {title: 'Document Verification', sub: 'Verify and validate mandatory documents.'},
  {title: 'Gate Approved', sub: 'Allow vehicle entry and assign dock.'},
  {title: 'Send to Receiving', sub: 'Move to unloading and receiving.'},
] as const;
export interface GateDocRow {
  name: string;
  ref: string;
  file: string;
  ok: boolean;
}
export const MOCK_GATE_DOCS: GateDocRow[] = [
  {name: 'Delivery Challan', ref: 'DC No: DC-78941 | Date: 14 Jan, 2025', file: 'Delivery_Challan.pdf (482 KB)', ok: true},
  {name: 'Invoice', ref: 'Invoice No: INV-4721 | Date: 14 Jan, 2025', file: 'Invoice_INV-4721.pdf (560 KB)', ok: true},
  {name: 'E-way Bill', ref: 'EWB No: 5612 8947 3210 | Valid Till: 15 Jan, 2025', file: 'EwayBill_5612894.pdf (382 KB)', ok: true},
  {name: 'Driver License', ref: 'DL No: AP392014567890 | Valid Till: 22 Feb, 2028', file: 'DL_RameshKumar.jpg (298 KB)', ok: true},
  {name: 'Vehicle Registration (RC)', ref: 'RC No: AP39VT8821', file: 'Not Uploaded', ok: false},
];
export const MOCK_WEIGH = {gross: 18560, tare: 7420, expected: 10800, time: '14 Jan, 2025 | 10:24 AM', operator: 'Aisha Sheikh', sync: '14 Jan 2025, 10:24 AM'};
export const MOCK_WEIGH_HISTORY = [
  {no: 'WB-2026-0047', at: '14 Jan 2025, 10:24 AM', vehicle: 'AP 39 VT 8821', gross: 18560, tare: 7420, net: 11140, variance: '+340 kg (+3.2%)', status: 'Captured', op: 'Aisha Sheikh'},
  {no: 'WB-2026-0046', at: '14 Jan 2025, 09:52 AM', vehicle: 'TS 09 UA 5567', gross: 16240, tare: 6980, net: 9260, variance: '+40 kg (+0.4%)', status: 'Captured', op: 'Aisha Sheikh'},
  {no: 'WB-2026-0045', at: '14 Jan 2025, 09:18 AM', vehicle: 'GJ-05-FF-9012', gross: 14250, tare: 8750, net: 5500, variance: '0 kg (0%)', status: 'Captured', op: 'Ravi Kumar'},
];
export const MOCK_VARIANCE = {gross: 22200, tare: 10000, net: 12200, expected: 12000, tolerancePct: 1, vendor: 'FreshFields Foods', seal: 'FX-784563'};
export const VARIANCE_TYPES = ['Overweight / Excess Load', 'Underweight / Short Load', 'Document Mismatch', 'Seal Tampered'] as const;
export const VARIANCE_REASONS = ['Moisture / Packaging Weight Variance', 'Pallet weight not declared', 'Vendor over-supply', 'Scale calibration drift'] as const;
export const MOCK_APPROVAL = {
  vendor: 'ABC Pharma Ltd.',
  consignment: 'CN-2026-0087',
  docs: ['ASN Copy (ASN-03872)', 'Purchase Order (PO-10421)', 'Invoice', 'Packing List', 'COA / Test Report'],
  gross: 18420,
  tare: 7860,
  expected: 10500,
  seal: {no: 'FX-784563', condition: 'Intact', by: 'Ravi Kumar', at: '14 Jan, 2025 · 10:24 AM'},
  checks: ['Valid ASN and PO reference', 'All required documents available', 'Weight within allowed variance (±2%)', 'Seal intact and matches record', 'Vehicle and driver details verified'],
};

/* ── Dock Scheduling Board ────────────────────────────────────── */
export const MOCK_DOCK_KPIS = [
  {value: 12, title: 'Dock Schedule', hint: "Today's planned dockings", icon: 'calendar', tone: 'orange'},
  {value: 8, title: 'Cleared Vehicles', hint: 'Completed unloading', icon: 'truck', tone: 'green'},
  {value: 2, title: 'On Hold', hint: 'Pending clearance / issue', icon: 'hold', tone: 'red'},
  {value: 1, title: 'Available Docks', hint: 'Ready for assignment', icon: 'warehouse', tone: 'blue'},
] as const;
export type DockState = 'Receiving' | 'Scheduled' | 'Available';
export const MOCK_DOCKS: {id: string; slot: string; state: DockState}[] = [
  {id: 'A1', slot: '09:00–10:30', state: 'Receiving'},
  {id: 'A2', slot: '11:00–12:30', state: 'Scheduled'},
  {id: 'B1', slot: '13:00–14:30', state: 'Scheduled'},
  {id: 'B2', slot: '09:00–10:30', state: 'Available'},
  {id: 'C1', slot: '12:00–13:30', state: 'Available'},
  {id: 'C2', slot: '15:00–16:30', state: 'Available'},
  {id: 'D2', slot: '10:00–11:30', state: 'Available'},
  {id: 'D1', slot: '14:00–15:30', state: 'Available'},
];
export const MOCK_DOCK_VEHICLE = {
  vehicle: 'AP 39 VT 8821',
  asn: 'ASN-03872',
  po: 'PO-10421',
  rows: [
    ['Vendor', 'GreenHarvest Co.'],
    ['Items', '12 SKUs (1,200 Cases)'],
    ['Unloading Duration', '60 Minutes'],
    ['Assigned Dock', 'Dock 02'],
    ['Storage Requirement', 'Ambient (15–25°C)'],
  ],
};
