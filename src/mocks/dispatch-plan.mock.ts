/** Figma "Dispatch & Delivery" planning screens demo data: 07.08 Logistics Assignment, 07.09 Vehicle/Driver/Dock Scheduling, 07.10 Route Optimization, W11.10 Failed Delivery. */

/* ───────────── 07.08 Logistics Assignment ───────────── */

export interface LogisticsPartner {
  id: string;
  name: string;
  phone: string;
  status: 'Available' | 'Busy';
  rating: number;
  trips: number;
  coverage: string[];
  coverageNote: string;
  vehicleTypes: string[];
  sla: number;
  rate: number;
  capacity: number;
  ontime: number;
  routes: number;
  eta: string;
  preferred?: boolean;
  description: string;
}

export const MOCK_PARTNERS: LogisticsPartner[] = [
  {id: 'LP-01', name: 'Ravi Kumar', phone: '+91 98765 43210', status: 'Available', rating: 4.8, trips: 1240, coverage: ['AP East', 'Telangana'], coverageNote: 'AP East (100%)', vehicleTypes: ['Covered', 'Reefer'], sla: 96, rate: 1385, capacity: 100, ontime: 97.6, routes: 24, eta: '~ 18–22 hrs', preferred: true, description: 'Key logistics partner for AP & Telangana with high on-time performance and cold chain support.'},
  {id: 'LP-02', name: 'S. Prakash', phone: '+91 98490 11223', status: 'Available', rating: 4.7, trips: 980, coverage: ['AP East', 'AP West'], coverageNote: 'AP East (92%)', vehicleTypes: ['Covered', 'Open Body'], sla: 94, rate: 1340, capacity: 80, ontime: 95.2, routes: 18, eta: '~ 20–24 hrs', description: 'Regional carrier across coastal Andhra with a mixed covered and open-body fleet.'},
  {id: 'LP-03', name: 'M. Naresh', phone: '+91 99850 11223', status: 'Available', rating: 4.6, trips: 860, coverage: ['AP East'], coverageNote: 'AP East (88%)', vehicleTypes: ['Reefer'], sla: 92, rate: 1420, capacity: 60, ontime: 94.1, routes: 15, eta: '~ 18–20 hrs', description: 'Cold-chain specialist for poultry and feed loads in East Godavari and Krishna districts.'},
  {id: 'LP-04', name: 'K. Ramesh', phone: '+91 98490 11223', status: 'Available', rating: 4.7, trips: 980, coverage: ['AP East', 'Telangana'], coverageNote: 'AP East (95%)', vehicleTypes: ['Covered', 'Reefer'], sla: 95, rate: 1295, capacity: 120, ontime: 96.4, routes: 21, eta: '~ 19–23 hrs', description: 'High-capacity fleet operator with reefer trucks and dedicated night-route drivers.'},
];

export const PARTNER_FILTERS = {
  coverage: ['AP East', 'AP West', 'Telangana', 'All'],
  vehicle: ['All', 'Covered', 'Reefer', 'Open Body'],
  sla: ['≥ 90%', '≥ 95%', 'Any'],
  rate: ['Any', '≤ ₹1,400', '≤ ₹1,300'],
  capacity: ['≥ 50 MT', '≥ 80 MT', '≥ 100 MT', 'Any'],
} as const;
export type PartnerFilter = {coverage: string; vehicle: string; sla: string; rate: string; capacity: string};
export const DEFAULT_PARTNER_FILTER: PartnerFilter = {coverage: 'AP East', vehicle: 'All', sla: '≥ 90%', rate: 'Any', capacity: '≥ 50 MT'};

export interface LoadLine {
  sku: string;
  emoji: string;
  description: string;
  orders: number;
  quantity: string;
  weight: string;
  packing: string;
}
export const MOCK_LOAD_LINES: LoadLine[] = [
  {sku: 'BF-501', emoji: '📦', description: 'Broiler Feed – Layer Feed 50kg', orders: 15, quantity: '1,200 bags', weight: '54.00 MT', packing: 'Bags (50kg)'},
  {sku: 'MM- 210', emoji: '📦', description: 'Mineral Premix', orders: 3, quantity: '45 bags', weight: '2.20 MT', packing: 'Bags (50kg)'},
];

export type LogisticsState = {partnerId: string; status: 'Draft' | 'Assigned' | 'New'; savedAt?: string};
export const MOCK_LOGISTICS_STATE: LogisticsState = {partnerId: 'LP-01', status: 'New'};

/* ───────────── 07.09 Vehicle, Driver & Dock Scheduling ───────────── */

export const TRUCK_TYPES = [
  {type: 'Covered (Reefer)', capacity: 100, vehicle: 'AGX-2847', reefer: true},
  {type: 'Covered (Dry)', capacity: 80, vehicle: 'AGX-2611', reefer: false},
  {type: 'Container (Reefer)', capacity: 120, vehicle: 'AGX-3105', reefer: true},
  {type: 'Open Body', capacity: 60, vehicle: 'AGX-1940', reefer: false},
] as const;

export const DRIVERS = [
  {name: 'Ramesh K.', dl: 'AP16 6789', exp: '7.5 yrs'},
  {name: 'Suresh B.', dl: 'AP05 2231', exp: '5 yrs'},
  {name: 'Venkat R.', dl: 'AP39 4410', exp: '9 yrs'},
];

export const DOCKS = [
  {id: 'D1', note: 'Ambient Loading • Bay 1'},
  {id: 'D2', note: 'Chilled Loading • Bay 2'},
  {id: 'D3', note: 'Ambient Loading • Bay 3'},
];
/** Dock reservations by other dispatches, as hour ranges [from, to). */
export const DOCK_RESERVATIONS: {dock: string; from: number; to: number; ref: string}[] = [
  {dock: 'D1', from: 7, to: 10, ref: 'DIS-1183'},
  {dock: 'D3', from: 11, to: 14, ref: 'DIS-1185'},
];
export const DOCK_HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
export const LOADING_SLOTS = [
  {from: 6, to: 8},
  {from: 8, to: 10},
  {from: 10, to: 12},
  {from: 13, to: 15},
];

export type ScheduleState = {
  truckType: string;
  driver: string;
  dock: string;
  date: string; // ISO yyyy-mm-dd
  slot: number; // start hour
  status: 'New' | 'Draft' | 'Scheduled';
  partner?: string;
};
export const MOCK_SCHEDULE_STATE: ScheduleState = {truckType: 'Covered (Reefer)', driver: 'Ramesh K.', dock: 'D2', date: '2026-11-29', slot: 8, status: 'New'};
export const SCHEDULE_PARTNER_DEFAULT = 'Ramesh';
export const BATCH_WEIGHT_MT = 56.2;

/* ───────────── 07.10 Route Optimization ───────────── */

export interface RouteStop {
  id: string;
  name: string;
  cluster?: 'C1' | 'C2';
  /** drive time (min) from the previous stop in the optimized order */
  leg: number;
  /** map position in a 600×270 viewBox */
  x: number;
  y: number;
  coldChain?: boolean;
}
export const ROUTE_ORIGIN = {name: 'Mother WH – Eluru', departure: '08:00', x: 98, y: 200};
export const MOCK_ROUTE_STOPS: RouteStop[] = [
  {id: 'S1', name: 'Sri Lakshmi Feeds', cluster: 'C1', leg: 56, x: 208, y: 166},
  {id: 'S2', name: 'Reddy Agro Supplies', cluster: 'C1', leg: 44, x: 256, y: 120},
  {id: 'S3', name: 'Vamsi Poultry Farms', cluster: 'C2', leg: 52, x: 366, y: 114, coldChain: true},
  {id: 'S4', name: 'Sree Sai Traders', cluster: 'C2', leg: 39, x: 444, y: 110, coldChain: true},
  {id: 'S5', name: 'AP Feeds & Farms', leg: 68, x: 468, y: 158},
  {id: 'S6', name: 'Krishna Agro Hub', leg: 87, x: 500, y: 76},
];
/** First ETA in the Figma is 08:52 after a 56 min leg — loading buffer means the clock starts at 07:56. */
export const ROUTE_CLOCK_START = 7 * 60 + 56;
export const ROUTE_BASE = {distance: 312.4, minutes: 402, cost: 14820, tolls: 2180, coldStops: 2, trafficAlerts: 1, trafficDelay: 12};
export const ROUTE_CLUSTERS = [
  {id: 'C1', label: '2 Stops (1–2)', km: '68.2 km', time: '1 hr 36 min'},
  {id: 'C2', label: '2 Stops (3–4)', km: '84.7 km', time: '1 hr 31 min'},
];
export const ROUTE_STANDALONE = {label: 'Standalone Stops', sub: '2 Stops (5–6)', km: '159.5 km', time: '3 hr 35 min'};
export type RouteState = {order: string[]; recalculated: number};
export const MOCK_ROUTE_STATE: RouteState = {order: MOCK_ROUTE_STOPS.map(s => s.id), recalculated: 0};

/* ───────────── W11.10 Failed Delivery ───────────── */

export type FailedStatus = 'Failed' | 'Rescheduled' | 'Return to Origin';
export interface AttemptRow {
  attempt: number;
  date: string;
  reason: string;
  decision: string;
}
export type FailedState = {
  attempt: number;
  reason: string;
  nextSlot: string;
  status: FailedStatus;
  steps: {label: string; state: 'Recorded' | 'Review required' | 'Approved'}[];
  approval: 'Approval required' | 'Approved';
  history: AttemptRow[];
  decidedAt?: string;
};
export const MOCK_FAILED_STATE: FailedState = {
  attempt: 1,
  reason: 'Unavailable',
  nextSlot: '20 Nov',
  status: 'Failed',
  steps: [
    {label: 'Evidence attached', state: 'Recorded'},
    {label: 'Case investigation', state: 'Recorded'},
    {label: 'Authorized disposition', state: 'Review required'},
  ],
  approval: 'Approval required',
  history: [
    {attempt: 1, date: '19 Nov 2026', reason: 'Customer unavailable', decision: 'Redelivery requested'},
    {attempt: 2, date: '20 Nov 2026', reason: 'Pending', decision: 'Await confirmation'},
  ],
};
export const RESCHEDULE_SLOTS = ['20 Nov 2026 · 08:00 – 12:00', '20 Nov 2026 · 14:00 – 18:00', '21 Nov 2026 · 08:00 – 12:00', '22 Nov 2026 · 08:00 – 12:00'];
