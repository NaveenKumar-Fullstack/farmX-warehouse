/** Team & Tasks (Figma 237 – 241): dashboard, staff task board, priorities & SLA, shifts, approvals. */

export type Stage = 'Assigned' | 'In Progress' | 'Needs Review' | 'Completed';
export type Priority = 'High' | 'Medium' | 'Low';
export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'On leave';
export type RecordStatus = 'Ready' | 'Pending' | 'Approved' | 'Rejected';

export type Staff = {
  id: string;
  name: string;
  role: string;
  shift: 'Morning' | 'Evening' | 'Night';
  dept: string;
  assigned: number;
  completed: number;
  accuracy: number;
  productivity: number;
  phone: string;
  status: 'Active' | 'On leave';
};
export type TeamTask = {id: string; title: string; owner: string; stage: Stage; priority: Priority; sla: string; type: string};
export type Attendance = {name: string; shift: string; checkIn: string; dept: string; status: AttendanceStatus};
export type ReviewItem = {id: string; from: string; type: string; owner: string; status: 'Under Review' | 'Pending'};
export type ApprovalRecord = {ref: string; name: string; sku: string; emoji: string; location: string; status: RecordStatus; requestedBy: string; reason: string; qty: string};
export type TeamKpis = {assigned: number; pending: number; risk: number; active: number};

export const STAGES: readonly Stage[] = ['Assigned', 'In Progress', 'Needs Review', 'Completed'];
export const PRIORITIES: readonly Priority[] = ['High', 'Medium', 'Low'];
export const SLAS = ['30 min', '1 hr', '2 hr', '4 hr', 'End of shift'] as const;
export const ROLES = ['Picker', 'Packer', 'QC Staff', 'Receiver', 'Store Keeper', 'Supervisor', 'Forklift Operator'] as const;
export const SHIFTS = ['Morning', 'Evening', 'Night'] as const;
export const DEPTS = ['Picking', 'QC', 'Receiving', 'Packing', 'Storage', 'Dispatch'] as const;
export const TASK_TEMPLATES = ['Pick 80 vaccine vials', 'QC GRN-0091', 'Scan rack A1', 'Put-away – 320 Units', 'Pick & Pack – ORD-9874', 'Cycle Count – Aisle B', 'Receive & QC – PO #PO-7821', 'Order picking – ORD-9902'] as const;

export const MOCK_TEAM_KPIS: TeamKpis = {assigned: 348, pending: 42, risk: 7, active: 24};

export const MOCK_STAFF: Staff[] = [
  {id: 'ST-01', name: 'Ramesh', role: 'Picker', shift: 'Morning', dept: 'Picking', assigned: 12, completed: 8, accuracy: 99, productivity: 92, phone: '+91 98480 11201', status: 'Active'},
  {id: 'ST-02', name: 'Priya', role: 'QC Staff', shift: 'Morning', dept: 'QC', assigned: 8, completed: 7, accuracy: 98, productivity: 90, phone: '+91 98480 11202', status: 'Active'},
  {id: 'ST-03', name: 'Kumar', role: 'Receiver', shift: 'Evening', dept: 'Receiving', assigned: 11, completed: 9, accuracy: 96, productivity: 86, phone: '+91 98480 11203', status: 'Active'},
  {id: 'ST-04', name: 'Ravi Singh', role: 'Supervisor', shift: 'Morning', dept: 'Receiving', assigned: 6, completed: 5, accuracy: 97, productivity: 88, phone: '+91 98480 11204', status: 'Active'},
  {id: 'ST-05', name: 'Amit Kumar', role: 'Store Keeper', shift: 'Morning', dept: 'Storage', assigned: 9, completed: 6, accuracy: 95, productivity: 82, phone: '+91 98480 11205', status: 'Active'},
  {id: 'ST-06', name: 'Priya Das', role: 'Packer', shift: 'Evening', dept: 'Packing', assigned: 10, completed: 8, accuracy: 97, productivity: 84, phone: '+91 98480 11206', status: 'Active'},
  {id: 'ST-07', name: 'Vikas K', role: 'Store Keeper', shift: 'Night', dept: 'Storage', assigned: 7, completed: 4, accuracy: 94, productivity: 76, phone: '+91 98480 11207', status: 'Active'},
  {id: 'ST-08', name: 'Sunita Rao', role: 'Packer', shift: 'Evening', dept: 'Packing', assigned: 9, completed: 9, accuracy: 99, productivity: 91, phone: '+91 98480 11208', status: 'Active'},
  {id: 'ST-09', name: 'Naveen P', role: 'Forklift Operator', shift: 'Night', dept: 'Dispatch', assigned: 5, completed: 3, accuracy: 93, productivity: 72, phone: '+91 98480 11209', status: 'On leave'},
];

export const MOCK_TASKS: TeamTask[] = [
  {id: 'TK-101', title: 'Pick 80 vaccine vials', owner: 'Ramesh', stage: 'Assigned', priority: 'High', sla: '30 min', type: 'Picking'},
  {id: 'TK-102', title: 'QC GRN-0091', owner: 'Ramesh', stage: 'Assigned', priority: 'Medium', sla: '1 hr', type: 'QC'},
  {id: 'TK-103', title: 'Pick 80 vaccine vials', owner: 'Priya', stage: 'In Progress', priority: 'High', sla: '30 min', type: 'Picking'},
  {id: 'TK-104', title: 'QC GRN-0091', owner: 'Priya', stage: 'In Progress', priority: 'Medium', sla: '2 hr', type: 'QC'},
  {id: 'TK-105', title: 'Pick 80 vaccine vials', owner: 'Priya', stage: 'Needs Review', priority: 'Medium', sla: '1 hr', type: 'Picking'},
  {id: 'TK-106', title: 'QC GRN-0091', owner: 'Priya', stage: 'Needs Review', priority: 'Low', sla: '4 hr', type: 'QC'},
  {id: 'TK-107', title: 'Scan rack A1', owner: 'Priya', stage: 'Completed', priority: 'Low', sla: '4 hr', type: 'Cycle count'},
];

export const MOCK_ATTENDANCE: Attendance[] = [
  {name: 'Ramesh', shift: '9–6', checkIn: '09:06', dept: 'Picking', status: 'Present'},
  {name: 'Priya', shift: '9–6', checkIn: '09:02', dept: 'QC', status: 'Present'},
];

export const MOCK_REVIEW_QUEUE: ReviewItem[] = [
  {id: 'RF-2026-018', from: 'Warehouse Team', type: 'Stock refill', owner: 'Super Admin', status: 'Under Review'},
  {id: 'EXP-2026-23', from: 'Receiving', type: 'Stock variance', owner: 'Super Admin', status: 'Pending'},
];

export const MOCK_RECORDS: ApprovalRecord[] = [
  {ref: 'FX-VET-121', name: 'ND LaSota Vaccine', sku: 'FX-VET-121', emoji: '💉', location: 'Cold Room · B1-01-05', status: 'Ready', requestedBy: 'Priya', reason: 'Cold-chain QC passed, ready for put-away sign-off.', qty: '120 vials'},
  {ref: 'FX-FD-050', name: 'Layer Feed 50 kg', sku: 'FX-FD-050', emoji: '🌾', location: 'Ambient · A2-01-03', status: 'Pending', requestedBy: 'Kumar', reason: 'Short receipt of 4 bags against GRN-0091.', qty: '46 bags'},
  {ref: 'FX-FZ-019', name: 'NPK Fertilizer 19:19:19', sku: 'FX-FZ-019', emoji: '🧪', location: 'Ambient · B1-01-01', status: 'Ready', requestedBy: 'Ramesh', reason: 'Bin transfer completed, awaiting manager confirmation.', qty: '60 packs'},
  {ref: 'FX-BIO-088', name: 'Broiler Mineral Premix', sku: 'FX-BIO-088', emoji: '🧴', location: 'Ambient · A1-02-04', status: 'Pending', requestedBy: 'Amit Kumar', reason: 'Batch label mismatch flagged during cycle count.', qty: '32 tins'},
];

/* ---------- dashboard (Figma 238) ---------- */
export const MOCK_DASH_KPIS = {
  total: 58,
  activeInShift: 52,
  activePct: 90,
  open: 14,
  openPct: 78,
  completed: 128,
  risk: 2,
};
export const MOCK_ROLE_SPLIT = [
  {label: 'Pickers', value: 20, pct: 34, color: '#ff7a1a'},
  {label: 'Packers', value: 12, pct: 21, color: '#a855f7'},
  {label: 'Store Keeper', value: 8, pct: 14, color: '#3b82f6'},
  {label: 'QC Team', value: 6, pct: 10, color: '#22c55e'},
  {label: 'Supervisors', value: 5, pct: 9, color: '#ec4899'},
  {label: 'Others', value: 7, pct: 12, color: '#38bdf8'},
];
export const MOCK_TASK_STATUS = [
  {label: 'Receiving & QC', pct: 92},
  {label: 'Put-away', pct: 88},
  {label: 'Picking & Packing', pct: 76},
  {label: 'Dispatch', pct: 84},
  {label: 'Cycle Count', pct: 68},
];
export const MOCK_SHIFT_STATUS = [
  {name: 'Morning Shift', time: '06:00 AM – 02:00 PM', on: 20, of: 22, color: '#22c55e', icon: 'sun' as const},
  {name: 'Evening Shift', time: '02:00 PM – 10:00 PM', on: 18, of: 20, color: '#fbbf24', icon: 'sun' as const},
  {name: 'Night Shift', time: '10:00 PM – 06:00 AM', on: 14, of: 16, color: '#a855f7', icon: 'moon' as const},
];
export const MOCK_TREND = {
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  completion: [80, 84, 84, 87, 90, 89, 92],
  productivity: [73, 76, 77, 80, 82, 83, 88],
};
export const MOCK_PENDING = [
  {task: 'Receive & QC – PO #PO-7821', who: 'Ravi Singh', priority: 'High' as Priority, due: '30 min'},
  {task: 'Put-away – 320 Units', who: 'Amit Kumar', priority: 'High' as Priority, due: '1 hr'},
  {task: 'Pick & Pack – ORD-9874', who: 'Priya Das', priority: 'Medium' as Priority, due: '2 hr'},
  {task: 'Cycle Count – Aisle B', who: 'Vikas K', priority: 'Medium' as Priority, due: '4 hr'},
];
export const MOCK_PENDING_COUNT = 12;

/* ---------- shifts (Figma 241) ---------- */
/** Two bars per day (dark = tasks done, light = target share), Mon – Sun. */
export const MOCK_WEEK_BARS = [
  [22, 16],
  [34, 26],
  [56, 42],
  [42, 32],
  [64, 46],
  [82, 60],
  [88, 64],
];
export const MOCK_PRODUCTIVITY_BARS = [
  {label: 'Picker accuracy', pct: 99},
  {label: 'Receiving throughput', pct: 86},
];

/* ---------- productivity / incentives (no Figma) ---------- */
export const MOCK_PROD_KPIS = [
  {label: 'Avg Productivity', value: '87%', hint: '+4% vs last week'},
  {label: 'Tasks / Hour', value: '14.2', hint: 'Per active staff'},
  {label: 'Picker Accuracy', value: '99%', hint: 'Scan-verified'},
  {label: 'SLA Met', value: '94%', hint: '7 tasks at risk'},
];
export const MOCK_INCENTIVE_SCHEME = {
  enabled: true,
  perTask: 12,
  accuracyBonus: 500,
  threshold: 85,
  period: 'Nov 2026',
};
