/** Dispatch & Delivery: dashboard (Figma 07 Dispatch Dashboard), Ready for Dispatch list (07.02), Order Details and Assign Delivery Partner (W11.03). */
import type {StatusTone} from '@/types';

/* ---------- Dashboard ---------- */

export const MOCK_DISPATCH_HERO = {
  greeting: 'Good Morning, Aisha',
  updated: '27 Nov 2026, 10:42 AM (2 min ago)',
  routes: ['Eluru – Vijayawada', 'Eluru – Guntur', 'Eluru – Tenali', 'Eluru – Rajahmundry', 'Eluru – Kakinada'],
  ranges: ['Today', 'Yesterday', 'This week'],
};

export type DashKpi = {id: 'ready' | 'dispatched' | 'transit' | 'delivered'; label: string; value: number; unit: string; delta?: string; hint: string};
export const MOCK_DISPATCH_KPIS: DashKpi[] = [
  {id: 'ready', label: 'Ready to Dispatch', value: 312, unit: 'orders', delta: '+8.9%', hint: 'vs yesterday'},
  {id: 'dispatched', label: 'Dispatched Today', value: 258, unit: 'orders', delta: '+12.7%', hint: 'vs yesterday'},
  {id: 'transit', label: 'In Transit', value: 98, unit: 'orders', hint: 'Across 7 active routes'},
  {id: 'delivered', label: 'Delivered', value: 152, unit: 'orders', delta: '+15.2%', hint: 'vs yesterday'},
];

export const MOCK_PLANNING = {
  coverage: 92,
  rows: [
    {label: 'Planned Dispatches', value: '132'},
    {label: 'Scheduled Loads', value: '126'},
    {label: 'Capacity Utilization', value: '84%'},
  ],
  remaining: '28 Loads',
};

export const MOCK_ROUTE_STATS = {active: 24, transit: 96, delivered: 118};

export type QueueStatus = 'Ready' | 'Staging' | 'On Hold';
export type QueueItem = {id: string; category: string; weight: string; status: QueueStatus; emoji: string};
export const MOCK_QUEUE: QueueItem[] = [
  {id: 'DSP-7841', category: 'Poultry Feed', weight: '18.5 MT', status: 'Ready', emoji: '🌾'},
  {id: 'DSP-7842', category: 'Fertilizer', weight: '12.0 MT', status: 'Ready', emoji: '🧪'},
  {id: 'DSP-7843', category: 'Crop Care', weight: '8.0 MT', status: 'Staging', emoji: '🌱'},
  {id: 'DSP-7844', category: 'Minerals', weight: '15.0 MT', status: 'Staging', emoji: '🪨'},
];
export const MOCK_QUEUE_TOTAL = 186;

export const MOCK_PERFORMANCE = {
  days: ['21 Nov', '22 Nov', '23 Nov', '24 Nov', '25 Nov', '26 Nov'],
  onTime: [95.6, 96.5, 96.7, 96.1, 96.4, 97.1, 96.8, 96.9, 97.8],
  overall: [94.9, 95.7, 96.1, 95.3, 95.8, 96.3, 95.9, 96.1, 97.3],
  latest: '96.8%',
};

export const MOCK_DELIVERY_STATUS = {
  total: 258,
  rows: [
    {label: 'Delivered', value: 152, pct: '58.9%', color: '#16b67a'},
    {label: 'In Transit', value: 98, pct: '38.0%', color: '#ff6b1a'},
    {label: 'Delayed', value: 6, pct: '2.3%', color: '#ef4444'},
    {label: 'Attempted', value: 2, pct: '0.8%', color: '#9aa3b2'},
  ],
};

export const MOCK_POD = {
  pct: 92,
  rows: [
    {label: 'POD Collected', value: 236, color: '#16b67a'},
    {label: 'Pending', value: 14, color: '#ff6b1a'},
    {label: 'Exception', value: 8, color: '#ef4444'},
  ],
  total: 258,
};

export type DeliveryAlert = {id: string; text: string; time: string; level: 'critical' | 'warning'};
export const MOCK_DELIVERY_ALERTS: DeliveryAlert[] = [
  {id: 'al1', text: '3 deliveries running late (≥ 30 min)', time: 'Just now', level: 'critical'},
  {id: 'al2', text: '2 PODs pending > 2 hrs', time: '12 min ago', level: 'critical'},
  {id: 'al3', text: '1 route with capacity mismatch', time: '28 min ago', level: 'warning'},
  {id: 'al4', text: '2 customers not available (reattempt)', time: '41 min ago', level: 'warning'},
  {id: 'al5', text: 'Vehicle AP 39 UB 1123 idle at Guntur hub > 45 min', time: '1 hr ago', level: 'warning'},
  {id: 'al6', text: 'Seal mismatch reported on DSP-7838', time: '1 hr ago', level: 'critical'},
  {id: 'al7', text: 'E-way bill expiring for DLV-78117 in 3 hrs', time: '2 hrs ago', level: 'warning'},
  {id: 'al8', text: 'Driver R. Kumar shift ends before last drop', time: '3 hrs ago', level: 'warning'},
];

export type DeliveryStatus = 'Ready' | 'Staged' | 'Dispatched' | 'In Transit' | 'Delivered';
export type DeliveryRow = {id: string; route: string; driver: string; eta: string; status: DeliveryStatus};
export const MOCK_DELIVERIES: DeliveryRow[] = [
  {id: 'DLV- 78120', route: 'Eluru – Vijayawada', driver: 'R. Kumar', eta: '10:55 AM', status: 'In Transit'},
  {id: 'DLV- 78121', route: 'Eluru – Guntur', driver: 'S. Reddy', eta: '11:20 AM', status: 'Dispatched'},
  {id: 'DLV-78122', route: 'Eluru – Tenali', driver: 'M. Naik', eta: '11:45 AM', status: 'Ready'},
  {id: 'DLV-78123', route: 'Eluru – Rajahmundry', driver: 'P. Rao', eta: '12:30 PM', status: 'In Transit'},
  {id: 'DLV-78124', route: 'Eluru – Kakinada', driver: 'V.Prasad', eta: '01:15 PM', status: 'Staged'},
  {id: 'DLV-78118', route: 'Eluru – Vijayawada', driver: 'K. Varma', eta: '09:40 AM', status: 'Delivered'},
  {id: 'DLV-78119', route: 'Eluru – Guntur', driver: 'A. Kumar', eta: '10:10 AM', status: 'Delivered'},
];
export const DELIVERY_TONE: Record<DeliveryStatus, StatusTone> = {Ready: 'green', Staged: 'purple', Dispatched: 'orange', 'In Transit': 'blue', Delivered: 'green'};

/* ---------- 07.02 Ready for Dispatch ---------- */

export type ReadyKpi = {label: string; value: number; delta: string; up: boolean; good: boolean; icon: 'box' | 'pack' | 'truck' | 'clock' | 'check'};
export const MOCK_READY_KPIS: ReadyKpi[] = [
  {label: 'Ready Orders', value: 286, delta: '+8.4%', up: true, good: true, icon: 'box'},
  {label: 'Packed Orders', value: 312, delta: '+6.9%', up: true, good: true, icon: 'pack'},
  {label: 'Awaiting Vehicle', value: 74, delta: '-12.0%', up: false, good: false, icon: 'truck'},
  {label: 'Delayed Dispatch', value: 16, delta: '-36.0%', up: false, good: false, icon: 'clock'},
  {label: 'Priority Orders', value: 58, delta: '+13.7%', up: true, good: true, icon: 'check'},
];
export const MOCK_READY_TABS = {ready: 286, high: 58, urgent: 16};
export const MOCK_CHANNEL_MIX = [
  {label: 'Direct Customer', pct: 46, color: '#ff6b1a'},
  {label: 'Dealer/Distributor', pct: 28, color: '#ff8f4d'},
  {label: 'Retail Partner', pct: 16, color: '#ffb27f'},
  {label: 'Internal Transfer', pct: 7, color: '#ffd3b3'},
  {label: 'Others', pct: 3, color: '#d9dde4'},
];
export const MOCK_ZONE_MIX = [
  {label: 'WH-01 (North)', pct: 34, color: '#ff6b1a'},
  {label: 'WH-02 (East)', pct: 26, color: '#ff7f33'},
  {label: 'WH-03 (West)', pct: 18, color: '#ff9a5c'},
  {label: 'WH-04 (South)', pct: 14, color: '#ffb98a'},
  {label: 'Others', pct: 8, color: '#ffd9bf'},
];

export type Priority = 'High' | 'Medium' | 'Low';
export type OrderItem = {name: string; desc: string; qty: string; emoji: string};
export type ReadyOrder = {
  id: string;
  customer: string;
  customerId: string;
  pin: string;
  dot: 'green' | 'orange';
  items: OrderItem[];
  zone: string;
  priority: Priority;
  urgent: boolean;
  pallets: number;
  packages: number;
  eta: string;
  payment: 'Prepaid' | 'Credit' | 'COD';
  node: string;
};
const it = (name: string, desc: string, qty: string, emoji: string): OrderItem => ({name, desc, qty, emoji});
const LAYER = it('Layer Feed 50kg', 'Commercial Poultry Feed', '× 100 Bags', '🌾');
const PREMIX = it('Broiler Mineral Premix', 'Trace Mineral Formulation', '× 25 Drums', '🧴');
const GRIT = it('Calcium Grit 25kg', 'Shell Grit Supplement', '× 40 Bags', '🪨');
const VITA = it('Vita-Boost Liquid 5L', 'Multivitamin Water Soluble', '× 18 Cans', '💧');
const UREA = it('Urea 45kg', 'Nitrogen Fertilizer', '× 120 Bags', '🧪');
const DAP = it('DAP 50kg', 'Di-Ammonium Phosphate', '× 60 Bags', '🧪');
const SPRAY = it('Knapsack Sprayer 16L', 'Manual Crop Sprayer', '× 12 Units', '🧯');
const SEED = it('Paddy Seed BPT-5204', 'Certified Seed 25kg', '× 80 Bags', '🌱');
const CATTLE = it('Cattle Feed Pellets 50kg', 'High-Protein Dairy Feed', '× 90 Bags', '🐄');
const FISH = it('Fish Feed Floating 25kg', 'Aqua Grower Feed', '× 70 Bags', '🐟');
const MILK = it('Milk Can 40L', 'Aluminium Dairy Can', '× 15 Units', '🥛');
const TRAY = it('Egg Tray 30-cell', 'Moulded Pulp Tray', '× 500 Units', '🥚');

export const MOCK_READY_ORDERS: ReadyOrder[] = [
  {id: 'FX-ORD-88472', customer: 'GreenField Feeds', customerId: 'GF-1029', pin: '534001', dot: 'green', items: [LAYER, PREMIX, GRIT, VITA], zone: 'WH-01', priority: 'High', urgent: true, pallets: 8, packages: 12, eta: 'Today, 4:30 PM', payment: 'Prepaid', node: 'Eluru C&F'},
  {id: 'FX-ORD-88473', customer: 'AgroMax Farms', customerId: 'AM-2214', pin: '520001', dot: 'green', items: [SPRAY, MILK, UREA], zone: 'WH-02', priority: 'High', urgent: false, pallets: 6, packages: 9, eta: 'Today, 5:00 PM', payment: 'Credit', node: 'Vijayawada Hub'},
  {id: 'FX-ORD-88474', customer: 'CropPlus Ltd.', customerId: 'CP-0871', pin: '522001', dot: 'orange', items: [SEED, DAP], zone: 'WH-01', priority: 'Medium', urgent: false, pallets: 4, packages: 6, eta: 'Today, 5:15 PM', payment: 'Prepaid', node: 'Eluru C&F'},
  {id: 'FX-ORD-88475', customer: 'Rural Growers Co.', customerId: 'RG-3302', pin: '533101', dot: 'orange', items: [CATTLE, FISH, LAYER, UREA, MILK], zone: 'WH-03', priority: 'Medium', urgent: false, pallets: 10, packages: 15, eta: 'Today, 5:30 PM', payment: 'COD', node: 'Rajahmundry Hub'},
  {id: 'FX-ORD-88476', customer: 'Harvest Partners', customerId: 'HP-1450', pin: '522201', dot: 'green', items: [SPRAY, TRAY, PREMIX], zone: 'WH-02', priority: 'High', urgent: true, pallets: 6, packages: 8, eta: 'Today, 5:45 PM', payment: 'Prepaid', node: 'Guntur Hub'},
  {id: 'FX-ORD-88477', customer: 'Valley AgriMart', customerId: 'VA-0618', pin: '533001', dot: 'green', items: [MILK, LAYER], zone: 'WH-04', priority: 'Low', urgent: false, pallets: 3, packages: 4, eta: 'Today, 6:00 PM', payment: 'Credit', node: 'Kakinada Hub'},
  {id: 'FX-ORD-88478', customer: 'Sunrise Feeds', customerId: 'SF-2093', pin: '534101', dot: 'green', items: [VITA, GRIT, CATTLE, FISH], zone: 'WH-01', priority: 'Medium', urgent: false, pallets: 7, packages: 10, eta: 'Today, 6:15 PM', payment: 'Prepaid', node: 'Eluru C&F'},
  {id: 'FX-ORD-88479', customer: 'Prime Agro Supply', customerId: 'PA-1177', pin: '534260', dot: 'orange', items: [MILK, SPRAY], zone: 'WH-03', priority: 'High', urgent: true, pallets: 8, packages: 11, eta: 'Today, 6:30 PM', payment: 'Prepaid', node: 'Tadepalligudem Hub'},
];
export const MOCK_READY_FILTERS = {
  dates: ['Today, Jan 26, 2025', 'Tomorrow, Jan 27, 2025', 'This week'],
  zones: ['All Zones', 'WH-01', 'WH-02', 'WH-03', 'WH-04'],
  priorities: ['All Priorities', 'High', 'Medium', 'Low'],
  vehicle: ['Vehicle Need', 'Up to 5 Pallets', '6 – 8 Pallets', '9+ Pallets'],
};

/* ---------- W11.03 Assign Delivery Partner ---------- */

export type Vehicle = {reg: string; model: string; capacityKg: number};
export const MOCK_VEHICLES: Vehicle[] = [
  {reg: 'AP 39 TX 4821', model: 'Tata 407 Reefer', capacityKg: 2000},
  {reg: 'AP 39 UB 1123', model: 'Eicher Pro 2110 Reefer', capacityKg: 5000},
  {reg: 'AP 16 TC 7782', model: 'Ashok Leyland Dost', capacityKg: 1250},
  {reg: 'AP 37 AB 2290', model: 'Piaggio Ape Xtra', capacityKg: 200},
];
export type PartnerStatus = 'Yes' | 'Unavailable';
export type EligiblePartner = {id: string; name: string; short: string; vehicle: string; type: string; status: PartnerStatus};
export const MOCK_ELIGIBLE: EligiblePartner[] = [
  {id: 'DRV-1042', name: 'Ravi Kumar', short: 'R. Kumar', vehicle: 'AP 39 TX 4821', type: 'Cold', status: 'Yes'},
  {id: 'DRV-1057', name: 'Suresh Rao', short: 'S. Rao', vehicle: 'AP 39 UB 1123', type: 'Cold', status: 'Yes'},
  {id: 'DRV-1063', name: 'Anil Kumar', short: 'A. Kumar', vehicle: 'AP 16 TC 7782', type: 'Ambient', status: 'Unavailable'},
];
export const MOCK_ASSIGN_OPTIONS = {
  deliveryTypes: ['Cold', 'Ambient', 'Dry'],
  partners: ['FarmX Fleet', 'BlueDart Logistics', 'Delhivery Freight', 'VRL Logistics'],
  driverClasses: ['Light', 'Medium', 'Heavy'],
};
export const MOCK_ASSIGN_DEFAULTS = {deliveryType: 'Cold', partner: 'FarmX Fleet', driverClass: 'Medium', vehicle: 'AP 39 TX 4821', pickupDate: '2027-01-11', driverId: 'DRV-1042'};
export const MOCK_CAPACITY = {loadKg: 240, handover: '11:30 AM'};
export const MOCK_REVIEW = {
  batch: 'DIS-2026-1187',
  product: 'Broiler Feed – Layer Feed 50kg',
  packages: '1,245 bags',
  weight: '56.20 MT',
  seal: 'SL-7845632',
  scan: '1,245 / 1,245 (100%)',
  handover: 'Completed',
};
