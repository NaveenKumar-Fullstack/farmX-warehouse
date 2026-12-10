/** Picking & Packing — Overview, Pick List queue, Assigned Pallet & Bin Location, Scan Product & Pallet (Figma 06.01 – 06.04). */
import type {StatusTone} from '@/types';

/* ------------------------------- Overview -------------------------------- */
export type PickKpi = {key: string; label: string; value: string; delta?: string; deltaNote?: string; ring?: number; icon: 'list' | 'pallet' | 'lock' | 'box' | 'check' | 'shield'; badge?: 'menu' | 'check'};
export const MOCK_PICK_KPIS: PickKpi[] = [
  {key: 'lists', label: 'Pick Lists', value: '312', delta: '+12.8%', deltaNote: 'vs. yesterday', icon: 'list', badge: 'menu'},
  {key: 'pallets', label: 'Assigned Pallets', value: '912', delta: '+9.4%', deltaNote: 'vs. yesterday', icon: 'pallet', badge: 'menu'},
  {key: 'picking', label: 'In Picking', value: '258', ring: 28, icon: 'lock'},
  {key: 'packing', label: 'In Packing', value: '146', ring: 16, icon: 'box'},
  {key: 'packed', label: 'Packed Today', value: '684', delta: '+18.9%', deltaNote: 'vs. yesterday', icon: 'check', badge: 'check'},
  {key: 'accuracy', label: 'Packing Accuracy', value: '99.4%', delta: '+0.8 pp', deltaNote: 'vs. yesterday', icon: 'shield', badge: 'check'},
];

export type VerifyItem = {label: string; done: boolean; note?: string};
export const MOCK_PACKAGE_VERIFICATION: VerifyItem[] = [
  {label: 'Items match pick list', done: true, note: '12 / 12'},
  {label: 'Correct quantity', done: true},
  {label: 'Carton sealed properly', done: true},
  {label: 'Label attached (barcode)', done: false},
  {label: 'Ready for dispatch', done: false},
];

export const MOCK_CARTON_LABEL = {orderId: 'ORD-784521', carton: 'CTN-003 / 005', pickList: 'PL-10928', items: '12 Items / 48 Units'};

export type ActiveStatus = 'In Picking' | 'In Packing' | 'Completed' | 'Awaiting Pick';
export type ActivePickList = {id: string; order: string; assignee: string; items: string; status: ActiveStatus};
export const MOCK_ACTIVE_PICK_LISTS: ActivePickList[] = [
  {id: 'PL-10928', order: 'ORD-784521', assignee: 'Ravi K.', items: '12 Items (48 Units)', status: 'In Picking'},
  {id: 'PL-10927', order: 'ORD-784518', assignee: 'Sneha P.', items: '8 Items (32 Units)', status: 'In Packing'},
  {id: 'PL-10926', order: 'ORD-784517', assignee: 'Arun M.', items: '15 Items (60 Units)', status: 'In Picking'},
  {id: 'PL-10925', order: 'ORD-784510', assignee: 'Divya S.', items: '10 Items (40 Units)', status: 'In Packing'},
  {id: 'PL-10924', order: 'ORD-784506', assignee: 'Kiran V.', items: '6 Items (24 Units)', status: 'Awaiting Pick'},
  {id: 'PL-10923', order: 'ORD-784502', assignee: 'Meena R.', items: '9 Items (36 Units)', status: 'Completed'},
  {id: 'PL-10922', order: 'ORD-784498', assignee: 'Suresh T.', items: '4 Items (16 Units)', status: 'Completed'},
];
export const MOCK_ACTIVE_COUNTS = {all: 312, 'In Picking': 258, 'In Packing': 146, Completed: 684} as const;

/** Picking productivity series (items picked). Hourly matches the Figma curve; peak 208 items at 2:00 PM. */
export const MOCK_PRODUCTIVITY = {
  Hourly: {labels: ['9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM', '4 PM'], values: [20, 110, 105, 160, 140, 208, 170, 190], peak: 5, peakLabel: '2:00 PM'},
  Daily: {labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Today'], values: [140, 172, 158, 196, 210, 188, 132, 184], peak: 4, peakLabel: 'Fri'},
};

export const MOCK_PACKING_ACCURACY = {pct: 99.4, rows: [
  {label: 'Packed Correctly', value: 679},
  {label: 'Packing Exceptions', value: 4},
  {label: 'Reworks', value: 1},
], total: 684};

export const MOCK_PACK_COMPLETION = {pct: 78, parts: [
  {label: 'Completed', value: 684, pct: 78, color: '#ff5a14'},
  {label: 'In Progress', value: 146, pct: 16, color: '#fbbf24'},
  {label: 'Pending', value: 54, pct: 6, color: '#cbd5e1'},
]};

export const MOCK_TASK_DISTRIBUTION = [
  {label: 'Picking', value: 258, pct: 42, color: 'linear-gradient(90deg,#ff5a14,#fbbf24)'},
  {label: 'Packing', value: 146, pct: 24, color: '#fbbf24'},
  {label: 'Verification', value: 78, pct: 13, color: '#fde68a'},
  {label: 'Labeling', value: 66, pct: 11, color: '#cbd5e1'},
  {label: 'Staging', value: 54, pct: 9, color: '#cbd5e1'},
];

export const MOCK_FLOW_STEPS = [
  {title: 'Assigned Pallet', sub: 'Allocate pick list & pallets', state: 'done' as const},
  {title: 'Scan', sub: 'Scan items / pallets', state: 'active' as const},
  {title: 'Pack', sub: 'Pack into cartons / cases', state: 'todo' as const},
  {title: 'Verify', sub: 'Verify, label & move to dispatch', state: 'todo' as const},
];

export type QueueStatus = 'Picking' | 'Packing' | 'Allocated' | 'Dispatch ready';
export type PickerQueueRow = {task: string; order: string; product: string; sku: string; emoji: string; pallet: string; assigned: string; status: QueueStatus};
export const MOCK_PICKER_QUEUE: PickerQueueRow[] = [
  {task: 'PL-420', order: 'ORD-78492', product: 'ND LaSota Vaccine', sku: 'FX-VET-121', emoji: '💉', pallet: 'PLT-0087', assigned: 'Ramesh', status: 'Picking'},
  {task: 'PL-421', order: 'ORD-78487', product: 'Layer Feed 50 kg', sku: 'FX-FD-050', emoji: '🌾', pallet: 'PLT-0088', assigned: 'Ramesh', status: 'Packing'},
  {task: 'PL-422', order: 'ORD-78481', product: 'NPK Fertilizer 19:19:19', sku: 'FX-FZ-019', emoji: '🌱', pallet: 'PLT-0089', assigned: 'Ramesh', status: 'Allocated'},
  {task: 'PL-423', order: 'ORD-78475', product: 'Broiler Mineral Premix', sku: 'FX-BIO-088', emoji: '🧴', pallet: 'PLT-0090', assigned: 'Ramesh', status: 'Dispatch ready'},
];
export const QUEUE_TONE: Record<QueueStatus, StatusTone> = {Picking: 'orange', Packing: 'blue', Allocated: 'blue', 'Dispatch ready': 'green'};

/* ------------------------------ Pick List -------------------------------- */
export type Priority = 'Urgent' | 'High' | 'Standard';
export type TaskStatus = 'In Progress' | 'Assigned' | 'Completed';
export type PickTask = {id: string; order: string; product: string; lines: string; location: string; batch: string; priority: Priority; status: TaskStatus; picker: string};

const PRODUCTS: [string, string, string, string][] = [
  ['Hybrid Maize Seeds', '3 lines · 120 bags', 'A-03-02', 'BCH-45821'],
  ['Pet Vaccine', '2 lines · 80 vials', 'Cold B1-01', 'BCH-47211'],
  ['NPK Fertilizer', '4 lines · 160 bags', 'B-01-05', 'BCH-99831'],
  ['Crop Care 1L', '2 lines · 24 bottles', 'C-02-04', 'BCH-99311'],
  ['Wheat Seeds', '5 lines · 210 bags', 'A-04-02', 'BCH-55322'],
  ['Drip Irrigation Kit', '1 line · 12 kits', 'D-01-01', 'BCH-55890'],
];
const FIRST: Omit<PickTask, 'id' | 'order' | 'product' | 'lines' | 'location' | 'batch'>[] = [
  {priority: 'Urgent', status: 'In Progress', picker: 'Ravi K.'},
  {priority: 'High', status: 'Assigned', picker: 'Sneha P.'},
  {priority: 'Standard', status: 'Assigned', picker: 'Arun M.'},
  {priority: 'High', status: 'Assigned', picker: 'Divya S.'},
  {priority: 'Standard', status: 'Assigned', picker: 'Kiran V.'},
  {priority: 'Standard', status: 'Completed', picker: 'Ramesh'},
];
const PICKERS = ['Ravi K.', 'Sneha P.', 'Arun M.', 'Divya S.', 'Kiran V.', 'Ramesh'];
const PRIOS: Priority[] = ['Standard', 'High', 'Standard', 'Urgent', 'Standard', 'High', 'Standard'];
const STATS: TaskStatus[] = ['Assigned', 'Assigned', 'In Progress', 'Assigned', 'Completed', 'Assigned', 'Completed'];

/** 124 assigned tasks; the first six are exactly the Figma rows. */
export const MOCK_PICK_TASKS: PickTask[] = Array.from({length: 124}, (_, i) => {
  const [product, lines, location, batch] = PRODUCTS[i % PRODUCTS.length]!;
  const meta = i < 6 ? FIRST[i]! : {priority: PRIOS[i % PRIOS.length]!, status: STATS[i % STATS.length]!, picker: PICKERS[i % PICKERS.length]!};
  return {id: `PK-${1020 + i}`, order: `ORD-${45870 + i}`, product, lines, location, batch: i < 6 ? batch : `BCH-${45000 + ((i * 731) % 54000)}`, ...meta};
});
export const PRIORITY_TONE: Record<Priority, StatusTone> = {Urgent: 'red', High: 'orange', Standard: 'amber'};
export const TASK_TONE: Record<TaskStatus, StatusTone> = {'In Progress': 'blue', Assigned: 'amber', Completed: 'green'};

/* ----------------------- Assigned Pallet & Bin Location ------------------ */
export type BinState = 'source' | 'dest' | 'occupied' | 'empty';
export const BIN_COLS = ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08'];
export const BIN_ROWS = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'];
/** Occupied map copied from the Figma grid (row-major, 1 = occupied). Source pallet is R2/B01. */
const OCC = ['01000100', '00100000', '01100101', '01000100', '01100101', '01000100', '01000100', '01100101'];
export const MOCK_BIN_GRID: BinState[][] = OCC.map((row, r) => row.split('').map((c, ci) => (r === 1 && ci === 0 ? 'source' : c === '1' ? 'occupied' : 'empty')));
export const BIN_ZONES = ['Zone A', 'Zone B', 'Zone C', 'Zone D'];

export type BinDetail = {code: string; used: number; capacity: number; product: string; sku: string; maker: string; emoji: string; batch: string; expiry: string; temp: string; pickQty: string};
export const MOCK_ASSIGNED_BIN: BinDetail = {code: 'B01-01-05', used: 228, capacity: 500, product: 'Pet Vaccine · 100 ml', sku: 'FX-VAC-021', maker: 'ABC Pharma', emoji: '💉', batch: 'BCH-47211', expiry: '15 Feb 2027', temp: '3.4 °C', pickQty: '80 Vials'};
const OTHER_PRODUCTS: Omit<BinDetail, 'code' | 'used' | 'capacity' | 'pickQty'>[] = [
  {product: 'ND LaSota Vaccine', sku: 'FX-VET-121', maker: 'Venky’s Bio', emoji: '💉', batch: 'BCH-47108', expiry: '02 Jan 2027', temp: '3.8 °C'},
  {product: 'Poultry Vitamin Mix', sku: 'FX-VIT-014', maker: 'ABC Pharma', emoji: '🧴', batch: 'BCH-46520', expiry: '28 Nov 2026', temp: '4.1 °C'},
  {product: 'IBD Live Vaccine', sku: 'FX-VET-133', maker: 'Hester Bio', emoji: '💉', batch: 'BCH-47355', expiry: '10 Mar 2027', temp: '3.2 °C'},
];
/** Detail for any grid cell (deterministic demo data). */
export function binDetail(r: number, c: number, state: BinState): BinDetail {
  if (state === 'source') return MOCK_ASSIGNED_BIN;
  const code = `B${String(c + 1).padStart(2, '0')}-${String(r + 1).padStart(2, '0')}-05`;
  if (state === 'empty') return {code, used: 0, capacity: 500, product: 'Empty bin', sku: '—', maker: '—', emoji: '📭', batch: '—', expiry: '—', temp: '3.6 °C', pickQty: '—'};
  const p = OTHER_PRODUCTS[(r + c) % OTHER_PRODUCTS.length]!;
  return {code, used: 120 + ((r * 37 + c * 53) % 330), capacity: 500, pickQty: 'Not assigned', ...p};
}

/* -------------------------- Scan Product & Pallet ------------------------ */
export const MOCK_SCAN_EXPECTED = {
  task: 'PK-1021',
  product: 'Pet Vaccine · 100 ml',
  sku: 'FX-VAC-021',
  emoji: '💉',
  order: 'ORD-45873',
  pallet: 'PLT-042',
  bin: 'Cold B1-01-05',
  batch: 'BCH-47211',
  expiry: 'Feb 2027',
  qty: '80 Vials',
  ownership: 'SOR',
};
