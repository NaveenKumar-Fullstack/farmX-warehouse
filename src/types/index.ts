import type {StatusTone} from '@/constants/theme';

export type {StatusTone};

export interface Warehouse {
  id: string;
  name: string;
  short: string;
  location: string;
  zone: string;
  totalStock: number;
  available: number;
  reserved: number;
  inToday: number;
  outToday: number;
  utilization: number;
  /** Share of all stock, for "Stock by Warehouse". */
  share: number;
  kind: 'mother' | 'cf';
}

export interface User {
  id: string;
  name: string;
  role: string;
  email: string;
  initials: string;
}

export interface Kpi {
  id: string;
  label: string;
  value: string;
  unit?: string;
  delta?: string;
  deltaTone?: StatusTone;
  hint?: string;
  icon: string;
  tone: StatusTone;
  extra?: string;
  href?: string;
}

export interface SeriesPoint {
  label: string;
  a: number;
  b?: number;
}

export interface Slice {
  label: string;
  value: number;
  tone: StatusTone;
  sub?: string;
}

export interface OpsTile {
  id: string;
  title: string;
  subtitle: string;
  stats: {value: string; label: string; tone?: StatusTone}[];
  art: 'truck' | 'forklift' | 'rack' | 'dock' | 'box';
  live?: boolean;
  progress?: number;
  ring?: number;
  href: string;
}

export type OrderStatus = 'New' | 'Allocated' | 'Picking' | 'Packing' | 'Dispatched' | 'Delivered' | 'Fulfilled' | 'Exception';

export interface Order {
  id: string;
  customer: string;
  route: string;
  warehouse: string;
  skus: number;
  detail: string;
  status: OrderStatus;
  eta: string;
}

export type AlertType = 'Low Stock' | 'Expiry' | 'Temperature' | 'Delayed' | 'Exception';
export type Severity = 'Low' | 'Medium' | 'High' | 'Critical';

export interface AlertRow {
  id: string;
  type: AlertType;
  title: string;
  detail: string;
  warehouse: string;
  inTransit?: boolean;
  severity: Severity;
  raisedOn: string;
  action: string;
  red?: boolean;
}

export interface PickTask {
  id: string;
  dispatch: string;
  product: string;
  detail: string;
  batch: string;
  fefo: string;
  qty: number;
  unit: string;
  bin: string;
  cold?: boolean;
}

export interface Vendor {
  id: string;
  name: string;
  gstin: string;
  note: string;
  type: 'SOR' | 'JIT';
  value: number;
  ageing: number;
  returnDue?: number;
  action: string;
  urgent?: boolean;
}

export interface Notification {
  id: string;
  title: string;
  tag: string;
  tone: StatusTone;
  time: string;
  meta: string[];
  icon: string;
  unread?: boolean;
  critical?: boolean;
  action?: string;
}

export interface ModuleRow {
  [key: string]: string | number;
}

export interface ModulePage {
  slug: string;
  title: string;
  subtitle: string;
  icon: string;
  kpis: Kpi[];
  columns: {key: string; label: string; align?: 'right'; badge?: boolean}[];
  rows: ModuleRow[];
  primaryAction: string;
}

// ── Gate & Weighbridge ──────────────────────────────────────────────────────
export type GateStatus = 'Expected' | 'Arrived' | 'In Progress' | 'Blocked' | 'Completed';

export interface GateDoc {
  id: string;
  /** Mandatory slot (rc / permit / insurance / eway) or 'other'. */
  slot: string;
  name: string;
  sizeKb: number;
  verified: boolean;
}

export interface GateItem {
  sku: string;
  name: string;
  desc: string;
  qty: number;
  pack: string;
  /** Kg per pack, used for the estimated weight. */
  unitKg: number;
}

export interface GateShipment {
  id: string;
  ref: string;
  recipient: string;
  farmId: string;
  transport: string;
  source: string;
  date: string; // yyyy-mm-dd
  time: string; // HH:mm
  vehicle: string;
  driver: string;
  phone: string;
  purpose: string;
  bay: string;
  po: string;
  status: GateStatus;
  items: GateItem[];
  docs: GateDoc[];
  blockReason?: string;
}

export type GateDraft = Omit<GateShipment, 'id' | 'ref' | 'po' | 'status'> & {id?: string};

export interface GateActivity {
  id: string;
  vehicle: string;
  event: string;
  time: string;
  tone: StatusTone;
  chip: string;
  kind: 'in' | 'out';
}

export interface GateKpi {
  id: string;
  label: string;
  value: string;
  hint: string;
  strong?: string;
  tone: StatusTone;
  icon: string;
  up?: boolean;
  alert?: boolean;
}

export type WeighPhase = 'tare' | 'gross';

export interface GateVehicle {
  vehicle: string;
  driver: string;
  licence: string;
  shipmentId?: string;
  bay: string;
  type: string;
  /** Simulated scale readings (kg). */
  tareKg: number;
  grossKg: number;
}

export interface Weighment {
  id: string;
  vehicle: string;
  phase: WeighPhase;
  kg: number;
  at: string;
  driver: string;
  netKg?: number;
}

export interface GateTrackStep {
  title: string;
  sub: string;
  time: string;
  state: 'done' | 'current' | 'pending';
  place?: string;
}

// ── Receiving ───────────────────────────────────────────────────────────────
export interface RecvItem {
  sku: string;
  name: string;
  form: string;
  expected: number;
  received: number;
  batch: string;
  mfg: string; // yyyy-mm-dd
  exp: string;
  icon: string;
}

export type ReceiptStatus = 'Approved' | 'Received';
export type VarianceKind = 'damaged' | 'short' | 'excess' | 'matched';

export interface RecvPhoto {
  id: string;
  name: string;
  /** Built-in illustration key, or an uploaded object URL. */
  art?: 'carton' | 'blister';
  url?: string;
}

export interface Receipt {
  id: string;
  vendor: string;
  product: string;
  po: string;
  vehicle: string;
  gateArrival: string;
  status: ReceiptStatus;
  items: RecvItem[];
  cn?: string;
  receiptDate?: string;
  damaged?: number;
  remarks?: string;
  photos?: RecvPhoto[];
}

export interface Variance {
  id: string;
  shipmentId: string;
  vendor: string;
  product: string;
  po: string;
  sku: string;
  skuName: string;
  expected: number;
  received: number;
  shortage: number;
  excess: number;
  damaged: number;
  kind: VarianceKind;
  remarks: string;
  photos: RecvPhoto[];
}

export interface QrLabelItem {
  sku: string;
  name: string;
  batch: string;
  qty: number;
  exp: string;
  generated?: boolean;
}

// ── Inventory ───────────────────────────────────────────────────────────────
export type SkuStatus = 'In-stock' | 'Low stock' | 'Out of stock';

export interface Sku {
  sku: string;
  name: string;
  form: string;
  category: string;
  uom: string;
  total: number;
  available: number;
  reserved: number;
  hold: number;
  icon: string;
  storage: string;
}

export interface Batch {
  batch: string;
  mfg: string;
  exp: string;
  total: number;
  available: number;
  reserved: number;
  hold: number;
}

export interface Reservation {
  id: string;
  sku: string;
  name: string;
  form: string;
  category: string;
  batch: string;
  qty: number;
  so: string;
  customer: string;
  icon: string;
}

// ── Stock ledger (W4.0x screens: packs per batch × warehouse) ───────────────
export type Ownership = 'Vendor-owned (SOR)' | 'FarmX-owned' | 'Vendor-title (JIT)';
export type QualityStatus = 'Released' | 'Partially held' | 'On hold';

export interface StockRecord {
  id: string;
  product: string;
  sku: string;
  brand: string;
  vendor: string;
  category: string;
  warehouse: string;
  batch: string;
  bin: string;
  cn: string;
  mfg: string;
  expiry: string;
  receiptDate: string;
  onHand: number;
  available: number;
  reserved: number;
  qcHold: number;
  damaged: number;
  quarantined: number;
  minimum: number;
  ownership: Ownership;
  quality: QualityStatus;
  uom: string;
  /** Average packs issued per month (restock planning). */
  monthlyUse: number;
}

export type ReservationState = 'Reserved' | 'Picked' | 'Released';
export interface OrderReservation {
  id: string;
  orderId: string;
  recordId: string;
  product: string;
  warehouse: string;
  batch: string;
  bin: string;
  qty: number;
  customer: string;
  state: ReservationState;
  reservedOn: string;
  closedOn?: string;
}

export interface StockMovement {
  id: string;
  at: string;
  type: 'Receipt' | 'Issue' | 'Transfer out' | 'Transfer in' | 'Return' | 'Adjustment' | 'Reserved' | 'Released' | 'QC hold' | 'Quarantined';
  recordId: string;
  sku: string;
  batch: string;
  product: string;
  warehouse: string;
  qty: number;
  ref: string;
  by: string;
}

export type ExceptionType = 'Shortage' | 'Excess' | 'Damage' | 'Expiry Risk';
export type ExceptionStatus = 'Open' | 'Under Review' | 'Resolved';
export interface StockException {
  id: string;
  sku: string;
  product: string;
  batch: string;
  type: ExceptionType;
  qty: number;
  raisedOn: string;
  status: ExceptionStatus;
  note: string;
  resolution?: string;
}

export interface CoaParam {
  name: string;
  spec: string;
  result: string;
  pass: boolean;
}

export type RestockStatus = 'Draft' | 'Pending approval' | 'Approved' | 'Rejected';
export interface RestockLine {
  recordId: string;
  product: string;
  sku: string;
  warehouse: string;
  available: number;
  suggested: number;
  qty: number;
}
export interface RestockRequest {
  id: string;
  type: 'Procurement' | 'Warehouse transfer';
  destination: string;
  /** Vendor for procurement, source warehouse for transfers. */
  source: string;
  requiredBy: string;
  notes: string;
  lines: RestockLine[];
  status: RestockStatus;
  createdOn: string;
}

// ── Sales orders: New Order → Warehouse Allocation → Fulfilment Task ────────
export type OrderStage = 'New' | 'Paid' | 'Pending' | 'Unassigned';
export type OrderRegion = 'UP' | 'MP';

export interface SalesOrderItem {
  sku: string;
  name: string;
  qty: number;
  unit: string;
  icon: string;
}

export interface FulfilmentTask {
  operator: string;
  priority: 'High' | 'Medium' | 'Low';
  deadline: string;
  checklist: boolean[];
  assignedAt: string;
}

export interface SalesOrder {
  id: string;
  customer: string;
  place: string;
  state: string;
  region: OrderRegion;
  pin: string;
  product: string;
  pack: string;
  productTone: string;
  qty: number;
  unit: string;
  payment: 'Paid' | 'Pending';
  warehouse?: string;
  stage: OrderStage;
  date: string;
  items: SalesOrderItem[];
  deliveryType: 'Normal Delivery' | 'Express Delivery';
  task?: FulfilmentTask;
}

export interface AllocationCandidate {
  code: string;
  name: string;
  type: string;
  stock: 'All items available' | 'Partial stock';
  distanceKm: number;
  eta: string;
  etaHint: string;
  sameDay: boolean;
  area: string;
  cold: boolean;
  /** Position on the region map (0–100). */
  x: number;
  y: number;
}

export interface PickLine {
  sku: string;
  name: string;
  batch: string;
  expiry: string;
  bin: string;
  pickQty: number;
  unit: string;
  available: number;
  tone: string;
}

export interface StatusTransition {
  from: string;
  to: string;
  event: string;
  role: string;
}
export interface RuleProposal extends Omit<StatusTransition, 'event' | 'role'> {
  id: string;
  reason: string;
  date: string;
  status: 'Pending approval' | 'Approved' | 'Rejected';
}
