/** Figma "Order Fulfilment" guided flow (W3.01 – W3.19) + "Fulfilment Operations" dashboard demo data. */

export type FlowStage = 'Picking' | 'Packing' | 'Allocated' | 'Dispatch ready';

export interface FlowOrder {
  id: string;
  tag: string;
  customer: string;
  pin: string;
  payment: 'Prepaid';
  warehouse: string;
  stage: FlowStage;
  /** Allocation decision (W3.04). */
  available: string;
  coldChain: boolean;
  fallback1: string;
  fallback2: string;
  /** FEFO pick (W3.05). */
  product: string;
  sku: string;
  emoji: string;
  batch: string;
  expiry: string;
  pallet: string;
  location: string;
  staff: string;
}

export const MOCK_FLOW_ORDERS: FlowOrder[] = [
  {id: 'ORD-78492', tag: 'Priority', customer: 'Sri Lakshmi Poultry', pin: '534001', payment: 'Prepaid', warehouse: 'Eluru C&F', stage: 'Picking', available: '320 vials', coldChain: true, fallback1: 'Mother WH', fallback2: 'Vendor fulfilment (if eligible)', product: 'ND LaSota Vaccine', sku: 'FX-VET-121', emoji: '💉', batch: 'BCH-45821', expiry: '15 Feb 2027', pallet: 'PLT-COLD-0007', location: 'Cold Room B1-01-05', staff: 'Ramesh'},
  {id: 'ORD-78487', tag: 'High value', customer: 'GreenField Traders', pin: '534201', payment: 'Prepaid', warehouse: 'Tanuku C&F', stage: 'Packing', available: '1,240 bags', coldChain: false, fallback1: 'Eluru C&F', fallback2: 'Mother WH', product: 'Layer Feed 50 kg', sku: 'FX-FD-050', emoji: '🌾', batch: 'LF-050-22', expiry: '30 Jan 2027', pallet: 'PLT-COLD-0007', location: 'Ambient A2-03-01', staff: 'Amit'},
  {id: 'ORD-78481', tag: 'Regular', customer: 'AgroMart India', pin: '522001', payment: 'Prepaid', warehouse: 'Mother WH', stage: 'Allocated', available: '1,560 bags', coldChain: false, fallback1: 'Guntur C&F', fallback2: 'Vendor fulfilment (if eligible)', product: 'NPK Fertilizer 19:19:19', sku: 'FX-FZ-019', emoji: '🌱', batch: 'BCH-77219', expiry: '09 Nov 2027', pallet: 'PLT-COLD-0007', location: 'Ambient A1-03-05', staff: 'Priya'},
  {id: 'ORD-78475', tag: 'Regular', customer: 'Kisan Mart', pin: '534001', payment: 'Prepaid', warehouse: 'Eluru C&F', stage: 'Dispatch ready', available: '125 drums', coldChain: false, fallback1: 'Mother WH', fallback2: 'Vendor fulfilment (if eligible)', product: 'Broiler Mineral Premix', sku: 'FX-BIO-088', emoji: '🧴', batch: 'BMP-020', expiry: '12 Jun 2027', pallet: 'PLT-COLD-0007', location: 'Ambient A1-02-04', staff: 'Kumar'},
];

export const MOCK_FLOW_KPIS = [
  {label: 'New orders', value: 128, hint: 'Prepaid verified', icon: 'grid'},
  {label: 'Allocated', value: 84, hint: 'Nodes selected by PIN', icon: 'home'},
  {label: 'In process', value: 67, hint: 'Picking / packing', icon: 'diamond'},
  {label: 'Dispatched', value: 39, hint: 'Tracking available', icon: 'card'},
] as const;

export const MOCK_JOURNEY = ['ERP order', 'Payment realised', 'PIN / node', 'Auto FEFO', 'Picker'];
export const MOCK_ALLOC_STEPS = ['PIN lookup', 'Stock & cold check', 'Primary node', 'Eligible alternate', 'Reserve stock'];

export type ExceptionStatus = 'Open' | 'Resolved';
export interface FlowException {
  order: string;
  exception: string;
  risk: 'High' | 'Medium' | 'Low';
  reviewer: string;
  next: string;
  reference: string;
  status: ExceptionStatus;
}
export const MOCK_FLOW_EXCEPTIONS: FlowException[] = [
  {order: 'ORD-78492', exception: 'Temperature logger disconnected', risk: 'High', reviewer: 'Cold-chain QC', next: 'Cold Chain', reference: 'ASN-7842', status: 'Open'},
  {order: 'ORD-78487', exception: 'Short pick reported', risk: 'Medium', reviewer: 'Picker Supervisor', next: 'Picking exception', reference: 'ASN-7843', status: 'Open'},
];

export const MOCK_SPLIT = [
  {product: 'ND LaSota', qty: '80 Vials', node: 'Eluru C&F', status: 'Allocated'},
  {product: 'Layer Feed', qty: '100 Bags', node: 'Mother WH', status: 'Allocated'},
];

export const MOCK_COMPLIANCE = [
  'Payment realised via gateway',
  'Valid veterinary prescription from platform (when required)',
  'Invoice automatically generated at confirmation',
  'Correct batch and expiry checked automatically',
  'Dispatch documents / e-way bill as applicable',
];

/* ---------------- Fulfilment Operations dashboard ---------------- */

export const MOCK_OPS = {
  flow: [
    {title: 'ERP', sub: 'Orders from ERP / OMS', icon: 'db'},
    {title: 'Prepaid', sub: 'Payment verified orders', icon: 'card'},
    {title: 'Auto-allocation', sub: 'Assign inventory & location', icon: 'box'},
    {title: 'Picker', sub: 'Send pick list to warehouse', icon: 'user'},
  ],
  kpis: [
    {label: 'Total Orders', value: '2,968', delta: '↗ +12.9%', hint: 'vs. yesterday', tone: 'grey', icon: 'cube'},
    {label: 'Prepaid Orders', value: '2,312', hint: '78.0% of total', tone: 'green', icon: 'card'},
    {label: 'Auto Allocated', value: '2,280', hint: '96.8% of prepaid', tone: 'purple', icon: 'box'},
    {label: 'To Pick', value: '312', delta: '↗ +6.4%', tone: 'orange', icon: 'clip'},
    {label: 'To Pack', value: '258', delta: '↘ -2.1%', down: true, tone: 'amber', icon: 'pack'},
    {label: 'To Dispatch', value: '198', delta: '↗ +3.7%', tone: 'orange', icon: 'truck'},
    {label: 'Fulfilment Rate', value: '96.3%', delta: '↗ +1.8 pp', hint: 'vs. yesterday', tone: 'green', icon: 'check'},
  ],
  funnel: [
    {label: 'Orders Received', value: 2968, pct: '100%'},
    {label: 'Prepaid', value: 2312, pct: '78.0%'},
    {label: 'Auto Allocated', value: 2280, pct: '76.8%'},
    {label: 'Picked', value: 2020, pct: '68.1%'},
    {label: 'Packed', value: 1890, pct: '63.7%'},
    {label: 'Dispatched', value: 1794, pct: '60.4%'},
  ],
  status: [
    {label: 'Dispatched', pct: 60.4, color: '#22c55e'},
    {label: 'Packed', pct: 3.5, color: '#3b82f6'},
    {label: 'Picked', pct: 3.1, color: '#8b5cf6'},
    {label: 'Allocated', pct: 10.9, color: '#fdba74'},
    {label: 'Pending', pct: 22.1, color: '#ff5a14'},
  ],
  timeline: [
    {label: 'Received', time: '10:42 AM', value: '2,968', state: 'done'},
    {label: 'Prepaid', time: '10:50 AM', value: '2,312', state: 'done'},
    {label: 'Allocated', time: '11:05 AM', value: '2,280', state: 'done'},
    {label: 'Picked', time: '11:38 AM', value: '2,020', state: 'now'},
    {label: 'Packed', time: '—', value: '258', state: 'todo'},
    {label: 'Dispatched', time: '—', value: '198', state: 'todo'},
  ],
  sla: {hours: ['7 AM', '8 AM', '9 AM', '10 AM', '11 AM', '12 PM'], within: [92.1, 93.4, 95.2, 95.0, 95.8, 96.3], breaching: [7.9, 6.6, 4.8, 5.0, 4.2, 3.7]},
  priority: [
    {id: 'FX-108942', channel: 'ERP', customer: 'Sri Sai Agri Mart', value: '₹4,82,000', sla: 'Due in 1h 12m'},
    {id: 'FX-108921', channel: 'a', customer: 'GreenFields Co-op', value: '₹2,76,500', sla: 'Due in 1h 40m'},
    {id: 'FX-108918', channel: 'f', customer: 'Rythu FPO', value: '₹1,98,000', sla: 'Due in 2h 05m'},
    {id: 'FX-108903', channel: 'S', customer: 'AgriSupplies India', value: '₹1,42,750', sla: 'Due in 2h 30m'},
    {id: 'FX-108876', channel: 'ERP', customer: 'Coastal Agro Ltd', value: '₹1,38,900', sla: 'Due in 3h 10m'},
  ],
  recent: [
    {id: 'FX-108975', channel: 'ERP', time: '11:40 AM', status: 'Dispatched'},
    {id: 'FX-108974', channel: 'a', time: '11:36 AM', status: 'Packed'},
    {id: 'FX-108973', channel: 'f', time: '11:28 AM', status: 'Picked'},
    {id: 'FX-108972', channel: 'S', time: '11:24 AM', status: 'Allocated'},
    {id: 'FX-108971', channel: 'ERP', time: '11:20 AM', status: 'Pending'},
  ],
  customer: {name: 'Sri Sai Agri Mart', id: 'CUS-04218', order: 'FX-108942', channel: 'ERP', value: '₹4,82,000', date: '27 Nov, 10:14 AM', sla: 'Due in 1h 12m', items: '15 Items', units: '128 Units', products: 'Paddy, Maize, Soybean, Seeds, Fertilizer'},
};
