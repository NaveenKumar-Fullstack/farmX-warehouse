/**
 * "Receiving & Inbound Management" dashboard (Figma, Inbound pill of the top nav).
 * Values are for Main Warehouse · Today; the repository scales them per warehouse and day.
 */

export type InboundStatus = 'In Progress' | 'Receiving' | 'Scheduled' | 'Pending' | 'In Transit' | 'At Dock' | 'Received';

export interface InboundKpi {
  id: string;
  label: string;
  value: number;
  /** % change vs previous period; omitted when Figma shows none. */
  delta?: number;
  icon: 'cube' | 'calendar' | 'download' | 'check' | 'shield' | 'layers';
}
export const MOCK_INBOUND_KPIS: InboundKpi[] = [
  {id: 'incoming', label: 'Incoming Shipments', value: 36, delta: 12, icon: 'cube'},
  {id: 'scheduled', label: 'Scheduled Today', value: 18, delta: 20, icon: 'calendar'},
  {id: 'receiving', label: 'In Receiving', value: 7, icon: 'download'},
  {id: 'received', label: 'Received (GRN)', value: 24, delta: 14, icon: 'check'},
  {id: 'qc', label: 'Pending QC', value: 3, icon: 'shield'},
  {id: 'putaway', label: 'Put-away Pending', value: 5, icon: 'layers'},
];

export interface ScheduleItem {
  po: string;
  supplier: string;
  time: string;
  status: InboundStatus;
}
export const MOCK_RECEIVING_SCHEDULE: ScheduleItem[] = [
  {po: 'PO-FX-7842', supplier: 'AgroMax Seeds', time: '10:00 AM', status: 'In Progress'},
  {po: 'PO-FX-7843', supplier: 'GreenField Fertilizers', time: '12:30 PM', status: 'Scheduled'},
  {po: 'PO-FX-7844', supplier: 'CropPlus Agro', time: '02:00 PM', status: 'Scheduled'},
  {po: 'PO-FX-7845', supplier: 'Nature One Agri', time: '04:30 PM', status: 'Pending'},
  {po: 'PO-FX-7846', supplier: 'Kisan Agro Inputs', time: '05:30 PM', status: 'Scheduled'},
  {po: 'PO-FX-7847', supplier: 'AgroMax Seeds', time: '06:15 PM', status: 'Pending'},
];

export interface DockSlot {
  dock: string;
  status: InboundStatus;
  po: string;
  window: string;
}
export const MOCK_DOCK_APPOINTMENTS: DockSlot[] = [
  {dock: 'A1', status: 'Receiving', po: 'PO-FX-7842', window: '10:00 – 11:30 AM'},
  {dock: 'A2', status: 'Scheduled', po: 'PO-FX-7843', window: '12:30 – 02:00 PM'},
  {dock: 'B1', status: 'Scheduled', po: 'PO-FX-7844', window: '02:00 – 03:30 PM'},
  {dock: 'B2', status: 'Pending', po: 'PO-FX-7845', window: '04:30 – 06:00 PM'},
];

/** Receiving progress split (counts; percentages are derived). */
export const MOCK_RECEIVING_PROGRESS = [
  {label: 'Received', value: 24, color: 'var(--brand)'},
  {label: 'In Receiving', value: 7, color: '#fb923c'},
  {label: 'QC Pending', value: 3, color: '#fed7aa'},
  {label: 'Put-away Pending', value: 2, color: '#9ca3af'},
];

export const MOCK_INBOUND_TREND = [
  {day: 'Mon', value: 18},
  {day: 'Tue', value: 22},
  {day: 'Wed', value: 17},
  {day: 'Thu', value: 21},
  {day: 'Fri', value: 24},
  {day: 'Sat', value: 29},
  {day: 'Sun', value: 36},
];

export interface IncomingShipment {
  asn: string;
  po: string;
  supplier: string;
  items: number;
  qty: number;
  eta: string;
  status: InboundStatus;
  dock: string;
  vehicle: string;
}
const SUPPLIERS = ['AgroMax Seeds', 'GreenField Fertilizers', 'CropPlus Agro', 'Nature One Agri', 'Kisan Agro Inputs', 'BharatAgri Chem'];
const STATUS_PLAN: InboundStatus[] = [
  'Receiving', 'Scheduled', 'In Transit', 'Pending',
  ...Array<InboundStatus>(5).fill('In Transit'),
  ...Array<InboundStatus>(7).fill('At Dock'),
  ...Array<InboundStatus>(6).fill('Receiving'),
  ...Array<InboundStatus>(10).fill('Received'),
  'Scheduled', 'Scheduled', 'Scheduled', 'Pending',
];
const FIRST = [
  {items: 12, qty: 4200, eta: '10:00 AM'},
  {items: 8, qty: 2800, eta: '12:30 PM'},
  {items: 15, qty: 5600, eta: '02:00 PM'},
  {items: 10, qty: 3200, eta: '04:30 PM'},
];
/** 36 shipments; the first four are the rows shown in Figma. */
export const MOCK_INCOMING_SHIPMENTS: IncomingShipment[] = STATUS_PLAN.map((status, i) => {
  const f = FIRST[i];
  const h = 6 + ((i * 5) % 13);
  return {
    asn: `ASN-${7842 + i}`,
    po: `PO-FX-${7842 + i}`,
    supplier: SUPPLIERS[i < 4 ? i : (i * 7) % SUPPLIERS.length]!,
    items: f?.items ?? 4 + ((i * 3) % 14),
    qty: f?.qty ?? 800 + ((i * 370) % 5200),
    eta: f?.eta ?? `${String(h > 12 ? h - 12 : h).padStart(2, '0')}:${i % 2 ? '30' : '00'} ${h >= 12 ? 'PM' : 'AM'}`,
    status,
    dock: ['A1', 'A2', 'B1', 'B2'][i % 4]!,
    vehicle: `AP-${String(10 + (i % 30)).padStart(2, '0')}-TX-${4100 + i * 17}`,
  };
});

export interface TopSupplier {
  name: string;
  share: number;
  units: number;
  icon: 'sprout' | 'leaf' | 'flower' | 'wheat' | 'more';
}
export const MOCK_TOP_SUPPLIERS: TopSupplier[] = [
  {name: 'AgroMax Seeds', share: 28, units: 10200, icon: 'sprout'},
  {name: 'GreenField Fertilizers', share: 24, units: 8640, icon: 'leaf'},
  {name: 'CropPlus Agro', share: 18, units: 6480, icon: 'flower'},
  {name: 'Nature One Agri', share: 12, units: 4320, icon: 'wheat'},
  {name: 'Others', share: 18, units: 6480, icon: 'more'},
];
