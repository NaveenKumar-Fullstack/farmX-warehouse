/** Figma "Planning & Reports" guided flow (12 / 1 – 8, W21 / W24 codes). */
import {MOCK_REFILL_ITEMS} from './refill.mock';
import {MOCK_VENDOR_STOCK} from './vendor-flow.mock';

/** Movement-classification rows (Inventory Planning) — the refill planning set. */
export const MOCK_PLAN_ITEMS = MOCK_REFILL_ITEMS;
/** Report tables show the first three vendor-stock lines (ND LaSota, Layer Feed, NPK). */
export const MOCK_REPORT_ROWS = MOCK_VENDOR_STOCK.slice(0, 3);

/** Daily forecast per SKU (7 points). */
export const MOCK_FORECAST: Record<string, number[]> = {
  'FX-VET-121': [42, 46, 44, 52, 54, 53, 62],
  'FX-BIO-088': [18, 21, 20, 26, 25, 29, 31],
  'FX-CP-341': [12, 11, 13, 12, 10, 12, 13],
  'FX-IR-010': [30, 33, 34, 39, 42, 41, 46],
  'FX-FD-050': [120, 128, 126, 139, 146, 150, 161],
  'FX-FZ-019': [80, 84, 83, 90, 94, 93, 99],
};

export const MOCK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Warehouse throughput / logistics: [inbound, outbound] per day. */
export const MOCK_THROUGHPUT: [number, number][] = [
  [52, 40],
  [66, 54],
  [58, 46],
  [80, 66],
  [74, 60],
  [92, 72],
  [100, 78],
];
export const MOCK_FILL_RATE = 92;
export const MOCK_ETA = [88, 87, 91, 90, 94, 93, 95];
export const MOCK_INVENTORY_TREND = [38, 42, 40, 52, 54, 56, 60];

export const MOCK_SCORES = {vendor: 90, compliance: 96};

export const MOCK_REPORT_OPTIONS = {
  types: ['Inventory', 'Operational', 'Logistics', 'Vendor', 'Finance (view)'],
  frequencies: ['Daily', 'Weekly', 'Monthly'],
  warehouses: ['All authorized', 'Mother WH – Eluru', 'Eluru C&F', 'Tanuku C&F'],
};

export interface ReportSchedule {
  id: string;
  type: string;
  frequency: string;
  warehouse: string;
  recipient: string;
  next: string;
}
export const MOCK_SCHEDULES: ReportSchedule[] = [
  {id: 'RS-104', type: 'Inventory', frequency: 'Daily', warehouse: 'All authorized', recipient: 'Warehouse Manager', next: 'Tomorrow, 07:00'},
  {id: 'RS-103', type: 'Logistics', frequency: 'Weekly', warehouse: 'Mother WH – Eluru', recipient: 'Warehouse Manager', next: 'Mon, 07:00'},
];
