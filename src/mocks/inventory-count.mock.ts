/** Reconciliation (03.11–03.13), stock adjustment (03.14) and cycle count (03.15–03.17) demo data. */

export type Tone = 'orange' | 'green' | 'red' | 'blue' | 'purple' | 'amber' | 'grey' | 'sky';

// ── 03.11 Reconciliation Dashboard ──────────────────────────────────────────
export type MismatchStatus = 'Pending' | 'Recount Requested' | 'In Review';
export type MismatchRow = {id: string; name: string; sku: string; emoji: string; category: string; counted: number; system: number; status: MismatchStatus};

export const MOCK_RECON_FILTERS = {
  warehouses: ['All Warehouses', 'WH-A (Main)', 'WH-B (Cold)', 'Main Warehouse – Eluru'],
  periods: ['01 Jan 2025 – 31 Jan 2025', '01 Dec 2024 – 31 Dec 2024', '01 Nov 2024 – 30 Nov 2024'],
};

export const MOCK_RECON_KPIS = {
  physical: 1248360,
  physicalDelta: '+2.8%',
  accounting: 1242580,
  accountingDelta: '+2.4%',
  varianceUnits: 5780,
  varianceShare: '0.46%',
  pending: 143,
  pendingValue: '₹ 36.72 L',
  reconciled: 1105,
  totalSkus: 1248,
};

export const MOCK_RECON_CATEGORIES = [
  {label: 'Grains', emoji: '🌽', units: 2840, pct: 49.1},
  {label: 'Inputs', emoji: '🧪', units: 1320, pct: 22.8},
  {label: 'Crop Care', emoji: '🌿', units: 820, pct: 14.2},
  {label: 'Animal Feed', emoji: '🥣', units: 460, pct: 8.0},
  {label: 'Others', emoji: '📦', units: 340, pct: 5.9},
];

const BASE_MISMATCH: MismatchRow[] = [
  {id: 'm1', name: 'Maize (Grade A)', sku: 'FTX-GRN-001', emoji: '🌽', category: 'Grains', counted: 48000, system: 45500, status: 'Pending'},
  {id: 'm2', name: 'Paddy (Milled)', sku: 'FTX-GRN-002', emoji: '🌾', category: 'Grains', counted: 36000, system: 37200, status: 'Pending'},
  {id: 'm3', name: 'Urea (46% N)', sku: 'FTX-INP-001', emoji: '⚪', category: 'Inputs', counted: 12500, system: 12000, status: 'Pending'},
  {id: 'm4', name: 'NPK (20:20:20)', sku: 'FTX-INP-002', emoji: '💗', category: 'Inputs', counted: 8750, system: 9200, status: 'Pending'},
  {id: 'm5', name: 'Glyphosate (1 L)', sku: 'FTX-CRC-001', emoji: '🧴', category: 'Crop care', counted: 5400, system: 5000, status: 'Recount Requested'},
  {id: 'm6', name: 'Cattle Feed (Pellet)', sku: 'FTX-ANF-001', emoji: '🥣', category: 'Animal Feed', counted: 18200, system: 18000, status: 'Pending'},
];
const EXTRA_ITEMS: [string, string, string, string][] = [
  ['Wheat (Sharbati)', 'GRN', '🌾', 'Grains'],
  ['Rice (Basmati)', 'GRN', '🍚', 'Grains'],
  ['DAP (18:46:0)', 'INP', '🧪', 'Inputs'],
  ['Potash (MOP)', 'INP', '🧂', 'Inputs'],
  ['Neem Oil (500 ml)', 'CRC', '🌿', 'Crop care'],
  ['Poultry Feed (Mash)', 'ANF', '🐔', 'Animal Feed'],
  ['Jute Bags (50 kg)', 'OTH', '🛍️', 'Others'],
  ['Soybean', 'OIL', '🫘', 'Grains'],
];
/** 143 mismatch SKUs: the six Figma rows followed by generated ones (86 pending + 1 requested shown in the chips). */
export const MOCK_MISMATCH: MismatchRow[] = [
  ...BASE_MISMATCH,
  ...Array.from({length: 137}, (_, i): MismatchRow => {
    const [name, code, emoji, category] = EXTRA_ITEMS[i % EXTRA_ITEMS.length]!;
    const system = 2000 + ((i * 1370) % 30000);
    const diff = ((i * 97) % 900) - 420 || 120;
    return {id: `m${i + 7}`, name, sku: `FTX-${code}-${String(10 + i).padStart(3, '0')}`, emoji, category, counted: system + diff, system, status: i < 81 ? 'Pending' : 'In Review'};
  }),
];
export const MOCK_MISMATCH_COUNTS = {all: 143, pending: 86, requested: 1};

// ── 03.12 Reconciliation Session ────────────────────────────────────────────
export type FeedStatus = 'Open' | 'Accepted' | 'Recount' | 'Escalated';
export type FeedItem = {id: string; name: string; sku: string; emoji: string; batch: string; bin: string; category: string; uom: string; system: number; counted: number; status: FeedStatus};
export type TaskRow = {id: string; name: string; sku: string; emoji: string; assignee: string; team: string; status: 'Counted' | 'In Progress' | 'Pending'};

export const MOCK_SESSION = {
  id: 'RCS-03.12-2025',
  warehouse: 'WH-A (Main)',
  scope: 'Zone Z3 – Grains',
  team: ['Rahul S.', 'Neha P.', 'Sanjay K.', 'Priya M.'],
  counted: 214,
  inProgress: 36,
  pending: 66,
  total: 316,
  zones: [
    {id: 'Z3-A', aisles: 'Aisle 01 – 04', done: 84, total: 84},
    {id: 'Z3-B', aisles: 'Aisle 05 – 08', done: 62, total: 86},
    {id: 'Z3-C', aisles: 'Aisle 09 – 12', done: 42, total: 80},
    {id: 'Z3-D', aisles: 'Aisle 13 – 16', done: 26, total: 66},
  ],
  timeline: [
    {label: 'Session Created', at: '24 Jun 2025, 09:00', sub: 'by Amit Verma', state: 'done'},
    {label: 'Team Assigned', at: '24 Jun 2025, 09:05', sub: '4 Members', state: 'done'},
    {label: 'Counting Started', at: '24 Jun 2025, 09:12', sub: '', state: 'done'},
    {label: '68% Completed', at: '214 / 316 SKUs', sub: '24 Jun 2025, 11:28', state: 'current'},
    {label: 'Review & Resolve', at: 'Pending', sub: '', state: 'todo'},
    {label: 'Session Complete', at: 'Pending', sub: '', state: 'todo'},
  ] as {label: string; at: string; sub: string; state: 'done' | 'current' | 'todo'}[],
  notes: [
    {by: 'Amit Verma', at: '24 Jun, 09:02', text: 'Focus on Z3-B and Z3-C first – high movement aisles.'},
    {by: 'Neha P.', at: '24 Jun, 10:40', text: 'Rice (Basmati) bin Z3-B-11 has torn bags, counted by weight.'},
  ],
};

const TASK_NAMES: [string, string, string][] = [
  ['Corn (Yellow)', 'FTX-GRN-001', '🌽'],
  ['Rice (Basmati)', 'FTX-GRN-004', '🍚'],
  ['Wheat (Grade A)', 'FTX-GRN-003', '🌾'],
  ['Soybean', 'FTX-OIL-002', '🫘'],
  ['Maize', 'FTX-GRN-005', '🌽'],
  ['Barley', 'FTX-GRN-006', '🌾'],
  ['Millet (Bajra)', 'FTX-GRN-007', '🌾'],
  ['Chickpea', 'FTX-PUL-001', '🫘'],
];
const ASSIGNEES = ['Rahul S.', 'Neha P.', 'Sanjay K.', 'Priya M.', 'Rahul S.'];
const TASK_STATUS: TaskRow['status'][] = ['Counted', 'Counted', 'In Progress', 'Pending', 'Pending'];
/** 316 assigned count tasks (the five Figma rows first). */
export const MOCK_TASKS: TaskRow[] = Array.from({length: 316}, (_, i) => {
  const [name, sku, emoji] = TASK_NAMES[i % TASK_NAMES.length]!;
  const assignee = ASSIGNEES[i % 5]!;
  return {id: `t${i + 1}`, name, sku: i < 8 ? sku : `${sku.slice(0, 8)}${String(i + 1).padStart(3, '0')}`, emoji, assignee, team: i % 3 === 2 ? 'Team B' : 'My Team', status: i < 5 ? TASK_STATUS[i]! : i < 214 ? 'Counted' : i < 250 ? 'In Progress' : 'Pending'};
});

export const MOCK_FEED: FeedItem[] = [
  {id: 'f1', name: 'Corn (Yellow)', sku: 'FTX-GRN-001', emoji: '🌽', batch: 'BT-24-0567', bin: 'Z3-B-07', category: 'Grains', uom: 'Kg', system: 9000, counted: 9480, status: 'Open'},
  {id: 'f2', name: 'Wheat (Grade A)', sku: 'FTX-GRN-003', emoji: '🌾', batch: 'BT-24-0570', bin: 'Z3-A-02', category: 'Grains', uom: 'Kg', system: 9474, counted: 9114, status: 'Open'},
  {id: 'f3', name: 'Rice (Basmati)', sku: 'FTX-GRN-004', emoji: '🍚', batch: 'BT-24-0568', bin: 'Z3-B-11', category: 'Grains', uom: 'Kg', system: 9524, counted: 9724, status: 'Open'},
  {id: 'f4', name: 'Soybean', sku: 'FTX-OIL-002', emoji: '🫘', batch: 'BT-24-0571', bin: 'Z3-C-04', category: 'Oilseeds', uom: 'Kg', system: 7895, counted: 7745, status: 'Open'},
  {id: 'f5', name: 'Maize', sku: 'FTX-GRN-005', emoji: '🌽', batch: 'BT-24-0572', bin: 'Z3-C-09', category: 'Grains', uom: 'Kg', system: 6400, counted: 6310, status: 'Open'},
  {id: 'f6', name: 'Barley', sku: 'FTX-GRN-006', emoji: '🌾', batch: 'BT-24-0574', bin: 'Z3-D-01', category: 'Grains', uom: 'Kg', system: 4200, counted: 4260, status: 'Open'},
  {id: 'f7', name: 'Millet (Bajra)', sku: 'FTX-GRN-007', emoji: '🌾', batch: 'BT-24-0575', bin: 'Z3-D-03', category: 'Grains', uom: 'Kg', system: 3600, counted: 3540, status: 'Open'},
  {id: 'f8', name: 'Chickpea', sku: 'FTX-PUL-001', emoji: '🫘', batch: 'BT-24-0576', bin: 'Z3-A-06', category: 'Pulses', uom: 'Kg', system: 5100, counted: 5180, status: 'Open'},
  {id: 'f9', name: 'Mustard Seed', sku: 'FTX-OIL-003', emoji: '🟡', batch: 'BT-24-0577', bin: 'Z3-B-02', category: 'Oilseeds', uom: 'Kg', system: 2800, counted: 2760, status: 'Open'},
  {id: 'f10', name: 'Groundnut', sku: 'FTX-OIL-004', emoji: '🥜', batch: 'BT-24-0578', bin: 'Z3-B-04', category: 'Oilseeds', uom: 'Kg', system: 4400, counted: 4470, status: 'Open'},
  {id: 'f11', name: 'Moong Dal', sku: 'FTX-PUL-002', emoji: '🫛', batch: 'BT-24-0579', bin: 'Z3-C-01', category: 'Pulses', uom: 'Kg', system: 2100, counted: 2060, status: 'Open'},
  {id: 'f12', name: 'Sorghum (Jowar)', sku: 'FTX-GRN-008', emoji: '🌾', batch: 'BT-24-0580', bin: 'Z3-C-07', category: 'Grains', uom: 'Kg', system: 3300, counted: 3360, status: 'Open'},
  {id: 'f13', name: 'Paddy (Raw)', sku: 'FTX-GRN-009', emoji: '🌾', batch: 'BT-24-0581', bin: 'Z3-D-05', category: 'Grains', uom: 'Kg', system: 8800, counted: 8720, status: 'Open'},
  {id: 'f14', name: 'Toor Dal', sku: 'FTX-PUL-003', emoji: '🫘', batch: 'BT-24-0582', bin: 'Z3-D-08', category: 'Pulses', uom: 'Kg', system: 2600, counted: 2640, status: 'Open'},
];

export const MOCK_COUNT_SHEETS = [
  {id: 'CS-Z3A-01', zone: 'Z3-A', counter: 'Rahul S.', lines: 84, done: 84},
  {id: 'CS-Z3B-01', zone: 'Z3-B', counter: 'Neha P.', lines: 86, done: 62},
  {id: 'CS-Z3C-01', zone: 'Z3-C', counter: 'Sanjay K.', lines: 80, done: 42},
  {id: 'CS-Z3D-01', zone: 'Z3-D', counter: 'Priya M.', lines: 66, done: 26},
];

// ── 03.13 Variance Investigation ────────────────────────────────────────────
export const MOCK_VARIANCE = {
  item: {name: 'Tomato (Fresh)', sku: 'FTX-TOM-001', emoji: '🍅', category: 'Fresh Produce', uom: 'Kg', type: 'Perishable'},
  physical: 48000,
  system: 50000,
  status: 'Under Investigation',
  filters: {
    warehouse: ['WH-A (Main)', 'WH-B (Cold)'],
    zone: ['Z1', 'Z2', 'Z3'],
    location: ['R1 › B04', 'R1 › B05', 'R2 › B07'],
    reference: ['PC-25-0132', 'PC-25-0128', 'PC-25-0119'],
    countedOn: ['24 Jun 2025', '17 Jun 2025', '10 Jun 2025'],
  },
  batches: [
    {batch: 'BT-24-0567', expiry: '18 Jul 2025', physical: 20000, system: 21000},
    {batch: 'BT-24-0568', expiry: '20 Jul 2025', physical: 16000, system: 17000},
    {batch: 'BT-24-0569', expiry: '22 Jul 2025', physical: 12000, system: 12000},
  ],
  locations: [
    {loc: 'R1 › B04', zone: 'Z1', physical: 48000, system: 50000},
    {loc: 'R1 › B05', zone: 'Z1', physical: 0, system: 0},
    {loc: 'R2 › B07', zone: 'Z1', physical: 0, system: 0},
  ],
  timeline: [
    {at: '24 Jun 2025, 10:24 AM', type: 'Physical Count', icon: 'count', detail: 'Counted 48,000 Kg at WH-A › Z1 › R1 › B04', ref: 'PC-25-0132'},
    {at: '23 Jun 2025, 04:32 PM', type: 'Stock Transfer (Out)', icon: 'transfer', detail: '−5,000 Kg to WH-B › Z2', ref: 'ST-25-0489'},
    {at: '22 Jun 2025, 11:10 AM', type: 'GRN (Receipt)', icon: 'grn', detail: '+10,000 Kg (PO: PO-25-0311)', ref: 'GRN-000458'},
    {at: '21 Jun 2025, 03:28 PM', type: 'Stock Adjustment', icon: 'adjust', detail: '−500 Kg (Damage – Quality check)', ref: 'ADJ-25-0176'},
    {at: '20 Jun 2025, 09:05 AM', type: 'GRN (Receipt)', icon: 'grn', detail: '+45,500 Kg (PO: PO-25-0298)', ref: 'GRN-000457'},
  ],
  reasons: ['Mis-pick', 'Damage', 'Shrinkage', 'GRN Pending', 'System Error'],
  photos: [
    {id: 'p1', src: '/Forklift with Pallets (3).png', label: 'Crate count – R1 › B04'},
    {id: 'p2', src: '', label: 'Evidence tray 02', emoji: '🍅'},
  ] as {id: string; src: string; label: string; emoji?: string}[],
  documents: [
    {id: 'd1', name: 'PC-25-0132_Count_Sheet.pdf', kind: 'PDF', meta: 'Physical count sheet • 428 KB'},
    {id: 'd2', name: 'ADJ-25-0176_Damage_Report.pdf', kind: 'PDF', meta: 'Adjustment (damage) • 312 KB'},
    {id: 'd3', name: 'Variance_Investigation_Notes.xlsx', kind: 'XLS', meta: 'Investigation notes • 96 KB'},
  ],
};

// ── 03.14 Stock Adjustment Request ──────────────────────────────────────────
export type AdjSku = {sku: string; name: string; emoji: string; location: string; batch: string; qty: number; uom: string};
export const MOCK_ADJ_SKUS: AdjSku[] = [
  {sku: 'FTX-TOM-001', name: 'Tomato (Fresh)', emoji: '🍅', location: 'WH-A > Z1 > R1 > B04', batch: 'BT-24-0567', qty: 48000, uom: 'Kg'},
  {sku: 'FTX-ONI-002', name: 'Onion (Red)', emoji: '🧅', location: 'WH-A > Z1 > R1 > B06', batch: 'BT-24-0590', qty: 72500, uom: 'Kg'},
  {sku: 'FTX-POT-003', name: 'Potato (A Grade)', emoji: '🥔', location: 'WH-A > Z2 > R3 > B01', batch: 'BT-24-0601', qty: 120000, uom: 'Kg'},
  {sku: 'FTX-APP-004', name: 'Apple (Royal)', emoji: '🍎', location: 'WH-B > C1 > R2 > B02', batch: 'BT-24-0612', qty: 36000, uom: 'Kg'},
  {sku: 'FTX-GRN-001', name: 'Maize (Grade A)', emoji: '🌽', location: 'WH-A > Z3 > R4 > B02', batch: 'BT-24-0567', qty: 48000, uom: 'Kg'},
  {sku: 'FTX-INP-001', name: 'Urea (46% N)', emoji: '⚪', location: 'WH-A > Z5 > R1 > B09', batch: 'BT-24-0433', qty: 12500, uom: 'Bags'},
];
export const MOCK_ADJ_FORM = {
  sku: 'FTX-TOM-001',
  diff: -2000,
  reason: 'Damage / Spoilage',
  category: 'Stock Correction',
  comments: '2,000 Kg of tomatoes found spoiled during quality inspection (signs of over-ripening). Adjusted to correct physical stock.',
  reasons: ['Damage / Spoilage', 'Shrinkage', 'Mis-pick', 'Counting Error', 'Theft / Loss', 'Found Stock'],
  categories: ['Stock Correction', 'Write-off', 'Quality Hold', 'Audit Adjustment'],
  attachments: [
    {id: 'a1', name: 'spoiled_crate_01.jpg', kind: 'img', emoji: '🍅', size: '2.1 MB'},
    {id: 'a2', name: 'spoiled_crate_02.jpg', kind: 'img', emoji: '🍅', size: '1.8 MB'},
    {id: 'a3', name: 'QC_Inspection_Report.pdf', kind: 'pdf', emoji: '', size: '1.2 MB'},
  ] as {id: string; name: string; kind: 'img' | 'pdf'; emoji: string; size: string}[],
  approvers: [
    {role: 'Warehouse Manager', initial: 'A', note: 'Verify request and stock impact', status: 'Pending'},
    {role: 'Inventory Head', initial: 'H', note: 'Review and approve adjustment', status: 'Pending'},
    {role: 'Finance (If Required)', initial: 'F', note: 'Acknowledge accounting impact', status: 'Optional'},
  ],
};

// ── 03.15 Cycle Count Planner ───────────────────────────────────────────────
export type Abc = 'A' | 'B' | 'C';
export type PlanRow = {id: string; zone: string; category: string; abc: Abc; items: number; date: string; team: string; status: 'Planned' | 'In Progress' | 'Completed'};
export const MOCK_PLANNER = {
  kpis: {planned: 36, plannedDelta: '+12.5%', due: 8, overdue: 3, overdueDelta: '+50.0%', abcFocus: '60.0%', total: 284760},
  zones: ['All Zones', 'Z1 – Receiving', 'Z2 – Bulk', 'Z3 – Picking', 'Z4 – Dispatch', 'Z5 – QC / Hold', 'Z6 – Cold'],
  categories: ['All Categories', 'Grains', 'Inputs', 'Crop Care', 'Animal Feed'],
  ranges: ['03 Feb 2025 – 09 Feb 2025', '10 Feb 2025 – 16 Feb 2025', '27 Jan 2025 – 02 Feb 2025'],
  abcCounts: {A: 12, B: 16, C: 8},
  workload: [
    {d: 'Mon', date: '03 Feb', v: 28400},
    {d: 'Tue', date: '04 Feb', v: 42600},
    {d: 'Wed', date: '05 Feb', v: 56200},
    {d: 'Thu', date: '06 Feb', v: 48000},
    {d: 'Fri', date: '07 Feb', v: 40800},
    {d: 'Sat', date: '08 Feb', v: 32000},
    {d: 'Sun', date: '09 Feb', v: 22400},
  ],
  teams: [
    {id: 'A', name: 'Team A', crew: '2 Supervisors • 4 Counters', used: 102000, cap: 120000, tone: 'orange' as Tone},
    {id: 'B', name: 'Team B', crew: '1 Supervisor • 4 Counters', used: 86400, cap: 120000, tone: 'red' as Tone},
    {id: 'C', name: 'Team C', crew: '1 Supervisor • 3 Counters', used: 81000, cap: 90000, tone: 'purple' as Tone},
  ],
  schedule: [
    {team: 'Team A', letter: 'A', cap: 20000, cells: [['Z1 – A (12.0K)', 'soft'], ['Z1 – B (16.0K)', 'pale'], ['Z2 – A (20.0K)', 'strong'], ['Z2 – B (18.0K)', 'pale'], ['Z3 – A (16.0K)', 'strong'], ['Z3 – C (12.0K)', 'pink'], null]},
    {team: 'Team B', letter: 'B', cap: 20000, cells: [['Z4 – B (14.0K)', 'pale'], ['Z4 – A (20.0K)', 'strong'], ['Z5 – B (18.0K)', 'pale'], ['Z5 – A (20.0K)', 'strong'], ['Z6 – B (16.0K)', 'pale'], ['Z6 – C (12.4K)', 'pink'], null]},
    {team: 'Team C', letter: 'C', cap: 15000, cells: [['Cat: Grains (8.4K)', 'pale'], ['Cat: Inputs (12.6K)', 'purple'], ['Cat: Crop Care (18.2K)', 'pale'], ['Cat: Animal Feed (10.0K)', 'pale'], ['Cat: Grains (8.8K)', 'pale'], ['Cat: Inputs (7.6K)', 'purple'], null]},
  ] as {team: string; letter: string; cap: number; cells: ([string, 'soft' | 'pale' | 'strong' | 'pink' | 'purple'] | null)[]}[],
  plans: [
    {id: 'CCP-000421', zone: 'Z1 – Receiving', category: 'Grains', abc: 'A', items: 48000, date: '05 Feb 2025', team: 'Team A', status: 'Planned'},
    {id: 'CCP-000422', zone: 'Z2 – Bulk', category: 'Inputs', abc: 'A', items: 20000, date: '05 Feb 2025', team: 'Team A', status: 'Planned'},
    {id: 'CCP-000423', zone: 'Z3 – Picking', category: 'Crop Care', abc: 'B', items: 16000, date: '07 Feb 2025', team: 'Team A', status: 'Planned'},
    {id: 'CCP-000424', zone: 'Z4 – Dispatch', category: 'Animal Feed', abc: 'B', items: 14000, date: '03 Feb 2025', team: 'Team B', status: 'Planned'},
    {id: 'CCP-000425', zone: 'Z5 – QC / Hold', category: 'Grains', abc: 'C', items: 12000, date: '08 Feb 2025', team: 'Team C', status: 'Planned'},
  ] as PlanRow[],
};
const PLAN_ZONES = ['Z1 – Receiving', 'Z2 – Bulk', 'Z3 – Picking', 'Z4 – Dispatch', 'Z5 – QC / Hold', 'Z6 – Cold'];
const PLAN_CATS = ['Grains', 'Inputs', 'Crop Care', 'Animal Feed'];
const PLAN_DAYS = ['03', '04', '05', '06', '07', '08', '09'];
/** 36 scheduled counts: A 12 / B 16 / C 8 (Figma rows first). */
export const MOCK_PLANS: PlanRow[] = [
  ...MOCK_PLANNER.plans,
  ...Array.from({length: 31}, (_, i): PlanRow => {
    const abc: Abc = i < 10 ? 'A' : i < 24 ? 'B' : 'C';
    return {
      id: `CCP-${String(426 + i).padStart(6, '0')}`,
      zone: PLAN_ZONES[i % 6]!,
      category: PLAN_CATS[i % 4]!,
      abc,
      items: 2000 + ((i * 1730) % 16000),
      date: `${PLAN_DAYS[i % 7]} Feb 2025`,
      team: `Team ${'ABC'[i % 3]}`,
      status: 'Planned',
    };
  }),
];

// ── 03.16 Cycle Count Scanner ───────────────────────────────────────────────
export type ScanItem = {id: string; name: string; sku: string; emoji: string; uom: string; system: number; counted: number};
export const MOCK_SCAN = {
  cycle: 'CC-2025-0316',
  bins: ['WH-A > Z3 > R4 > B02', 'WH-A > Z3 > R4 > B03', 'WH-A > Z3 > R4 > B04', 'WH-A > Z3 > R5 > B01'],
  binMeta: {warehouse: 'WH-A (Main)', zone: 'Z3', rack: 'R4', type: 'Picking'},
  binsDone: 14,
  binsTotal: 20,
  itemsCounted: 768,
  itemsTotal: 1124,
  /** Bin-level totals for the 48 / 60 items in this bin (5 lines shown, the rest summarised). */
  binItems: 48,
  binTotal: 60,
  otherCounted: 4000,
  otherSystem: 4020,
  items: [
    {id: 's1', name: 'Tomato (Fresh)', sku: 'FTX-TOM-001', emoji: '🍅', uom: 'Kg', system: 2000, counted: 2400},
    {id: 's2', name: 'Onion (Red)', sku: 'FTX-ONI-002', emoji: '🧅', uom: 'Kg', system: 1500, counted: 1500},
    {id: 's3', name: 'Potato (A Grade)', sku: 'FTX-POT-003', emoji: '🥔', uom: 'Kg', system: 3000, counted: 2920},
    {id: 's4', name: 'Apple (Royal)', sku: 'FTX-APP-004', emoji: '🍎', uom: 'Kg', system: 1200, counted: 1200},
    {id: 's5', name: 'Banana (Cavendish)', sku: 'FTX-BAN-005', emoji: '🍌', uom: 'Kg', system: 800, counted: 660},
  ] as ScanItem[],
};

// ── 03.17 Count Result Review ───────────────────────────────────────────────
export type ResultKind = 'Matched' | 'Variance' | 'Recount';
export type ResultRow = {id: string; name: string; sku: string; emoji: string; uom: string; system: number; counted: number; zone: string; category: string; result: ResultKind};
const REVIEW_BASE: ResultRow[] = [
  {id: 'r1', name: 'Tomato (Fresh)', sku: 'FTX-TOM-001', emoji: '🍅', uom: 'Kg', system: 48000, counted: 47520, zone: 'Z1 – Receiving', category: 'Vegetables', result: 'Variance'},
  {id: 'r2', name: 'Onion (Red)', sku: 'FTX-ONI-002', emoji: '🧅', uom: 'Kg', system: 72500, counted: 72500, zone: 'Z1 – Receiving', category: 'Vegetables', result: 'Matched'},
  {id: 'r3', name: 'Potato (A Grade)', sku: 'FTX-POT-003', emoji: '🥔', uom: 'Kg', system: 120000, counted: 118400, zone: 'Z1 – Receiving', category: 'Vegetables', result: 'Variance'},
  {id: 'r4', name: 'Apple (Royal)', sku: 'FTX-APP-004', emoji: '🍎', uom: 'Kg', system: 36000, counted: 36240, zone: 'Z1 – Receiving', category: 'Fruits', result: 'Variance'},
  {id: 'r5', name: 'Banana (Cavendish)', sku: 'FTX-BAN-005', emoji: '🍌', uom: 'Kg', system: 22800, counted: 22800, zone: 'Z1 – Receiving', category: 'Fruits', result: 'Matched'},
  {id: 'r6', name: 'Maize (Dry)', sku: 'FTX-MAI-006', emoji: '🌽', uom: 'Kg', system: 15000, counted: 15450, zone: 'Z1 – Receiving', category: 'Grains', result: 'Recount'},
  {id: 'r7', name: 'Rice (Paddy)', sku: 'FTX-RIC-007', emoji: '🍚', uom: 'Kg', system: 50000, counted: 49200, zone: 'Z1 – Receiving', category: 'Grains', result: 'Variance'},
  {id: 'r8', name: 'Wheat (Grain)', sku: 'FTX-WHE-008', emoji: '🌾', uom: 'Kg', system: 64000, counted: 64000, zone: 'Z1 – Receiving', category: 'Grains', result: 'Matched'},
];
const REVIEW_EXTRA: [string, string, string, string][] = [
  ['Carrot', 'CAR', '🥕', 'Vegetables'],
  ['Cabbage', 'CAB', '🥬', 'Vegetables'],
  ['Mango (Alphonso)', 'MAN', '🥭', 'Fruits'],
  ['Grapes (Green)', 'GRA', '🍇', 'Fruits'],
  ['Soybean', 'SOY', '🫘', 'Grains'],
  ['Chilli (Green)', 'CHI', '🌶️', 'Vegetables'],
];
/** 1,247 counted items: 842 matched / 246 variance (incl. 128 pending approval) / 31 recount. */
export const MOCK_REVIEW_ROWS: ResultRow[] = [
  ...REVIEW_BASE,
  ...Array.from({length: 1239}, (_, i): ResultRow => {
    const [name, code, emoji, category] = REVIEW_EXTRA[i % REVIEW_EXTRA.length]!;
    const result: ResultKind = i < 839 ? 'Matched' : i < 1209 ? 'Variance' : 'Recount';
    const system = 1000 + ((i * 733) % 40000);
    const diff = result === 'Matched' ? 0 : ((i * 37) % 600) - 300 || 80;
    return {id: `r${i + 9}`, name, sku: `FTX-${code}-${String(9 + i).padStart(3, '0')}`, emoji, uom: 'Kg', system, counted: system + diff, zone: 'Z1 – Receiving', category, result};
  }),
];
export const MOCK_REVIEW = {
  info: {countNo: '03.17', type: 'Cycle Count', warehouse: 'WH-A (Main)', zone: 'Z1 – Receiving', countedBy: 'Ravi Sharma', completedOn: '17 Mar 2025, 04:26 PM', status: 'Completed'},
  kpis: {matched: 842, variance: 246, pending: 128, recount: 31, total: 1247},
  trend: [
    {label: '02.25', a: 12.4},
    {label: '02.28', a: 11.2},
    {label: '03.03', a: 13.6},
    {label: '03.10', a: 13.8},
    {label: '03.17', a: 19.7},
  ],
  filters: {
    result: ['All Results', 'Matched', 'Variance', 'Recount'],
    zone: ['All Zones', 'Z1 – Receiving', 'Z2 – Bulk', 'Z3 – Picking'],
    warehouse: ['WH-A (Main)', 'WH-B (Cold)'],
    category: ['All Categories', 'Vegetables', 'Fruits', 'Grains'],
  },
};
