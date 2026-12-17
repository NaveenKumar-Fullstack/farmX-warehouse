/**
 * Order Fulfilment (Prompt 05A) response shapes, taken from the warehouse-service handlers
 * (features/fulfilment, compliance, payments-view, dispatch bulk). Many backend docs declare `data: any`,
 * so these follow the service code. Money: rupee decimal strings unless the field name ends in `Paise`.
 */
import type {PageMeta} from '@/api/types';

type ISODate = string;
type DateOnly = string;

export type ShipmentStatus =
  | 'PENDING_RELEASE'
  | 'RELEASED'
  | 'ALLOCATED'
  | 'ASSIGNED'
  | 'PICKING'
  | 'PACKING'
  | 'QC'
  | 'READY_TO_DISPATCH'
  | 'DISPATCHED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FULFILLED'
  | 'DELIVERY_FAILED'
  | 'RETURNED_TO_WAREHOUSE'
  | 'CANCELLED';
export type ShipmentPriority = 'STANDARD' | 'PRIORITY';
export type DeliveryType = 'STANDARD' | 'EXPRESS' | 'BULK';
export type ComplianceStatus = 'NOT_REQUIRED' | 'PENDING' | 'FLAGGED' | 'APPROVED' | 'REJECTED' | 'ON_HOLD';
export type HoldReason = 'CUSTOMER_REQUEST' | 'PAYMENT_ISSUE' | 'COMPLIANCE' | 'QUALITY' | 'OPERATIONS' | 'WEATHER' | 'OTHER';
export type ReallocationStatus = 'PENDING' | 'INVENTORY_DONE' | 'COMPLETED' | 'FAILED' | 'COMPENSATED';
export type WarehouseType = 'MOTHER' | 'DEPOT';
export type LotAllocationStatus = 'ALLOCATED' | 'PICKED' | 'PACKED' | 'ISSUED' | 'RELEASED';
export type TaskType = 'PICK_PACK' | 'PUTAWAY';
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
export type PriorityBand = 'URGENT' | 'HIGH' | 'STANDARD';
export type WorkArea = 'RECEIVING' | 'STORAGE' | 'PICKING' | 'DISPATCH';
/** Stored order channels; the filter takes any string ≤ 12 and matches exactly. */
export const CHANNELS = ['APP', 'WEB', 'ASSISTED'] as const;
export type WarehouseRef = {id: string; code: string | null; name: string | null};
export interface BinRef {
  id: string;
  code: string | null;
  zone: string | null;
  rack: string | null;
}

// ── Dashboard (W3.01) ──
export interface StatusStripData {
  buckets: {key: 'NEW' | 'ALLOCATED' | 'PICKING' | 'PACKING' | 'READY' | 'DISPATCHED' | 'DELIVERED' | 'FULFILLED' | 'EXCEPTIONS'; label: string; count: number; pct: number | null}[];
  activePickTasks: number;
  trucksInTransit: null;
  onHold: number;
  modules: {dispatch: boolean};
  asOf: ISODate;
}
export interface KpiDayPair {
  today: number;
  yesterday: number;
  change: number | null;
}
export interface DashboardKpis {
  ordersReceived: KpiDayPair;
  dispatched: KpiDayPair;
  onTimeDispatchPct: {today: number | null; yesterday: number | null; change: number | null};
  avgCycleMinutes: {last7Days: number | null; previous7Days: number | null; change: number | null};
  openExceptions: {now: number; openedToday: number; openedYesterday: number};
  asOf: ISODate;
}
export interface TrendData {
  from: DateOnly;
  to: DateOnly;
  series: {day: DateOnly; orders: number; fulfilled: number}[];
  totals: {orders: number; fulfilled: number};
  changePct: number | null;
  meanTurnaroundMinutes: number | null;
}
export interface FulfilmentRateData {
  from: DateOnly;
  to: DateOnly;
  ratePct: number | null;
  due: number;
  onTime: number;
  segments: {withinWindow: number; bufferPickDelay: number; critical: number; late: number};
  windowHours: number;
  graceHours: number;
}
export interface StatusMixData {
  from: DateOnly;
  to: DateOnly;
  total: number;
  slices: {key: string; label: string; count: number; pct: number | null}[];
  buckets: {key: 'FULFILLED' | 'PROCESSING' | 'ALLOCATED' | 'DISPATCHED' | 'OTHERS'; label: string; count: number; pct: number | null}[];
}
export interface RecentOrderItem {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  customer: string | null;
  warehouse: string | null;
  status: ShipmentStatus;
  eta: ISODate | null;
  routeName: string | null;
  itemsSummary: {skuCount: number; weightKg: number};
}
export interface RecentOrdersData {
  activeCount: number;
  items: RecentOrderItem[];
}
export interface OpsStatusData {
  activeDocks: number;
  dockDoors: number;
  trucksInTransit: number;
  vehicleChecksPending: null;
  refreshAfterSec: number;
  modules: {dispatch: boolean};
  asOf: ISODate;
}
export interface WarehousePerfRow {
  warehouseId: string;
  code: string | null;
  name: string | null;
  type: WarehouseType | null;
  received: number;
  dispatched: number;
  fulfilled: number;
  onTimePct: number | null;
  avgCycleMinutes: number | null;
  otifPct: number | null;
  cycleHours: number | null;
  open: number;
  openExceptions: number;
}
export interface NavCounts {
  newOrders: number;
  openExceptions: number;
  compliancePending: number;
  onHold: number;
  backorders: number;
}

// ── Control (05) ──
export interface ShipmentOrderRef {
  orderId: string;
  orderNo: string;
  placedAt: ISODate;
  customerName: string | null;
  farmName: string | null;
  customerPoRef: string | null;
  pinCode: string | null;
  district: string | null;
  complianceStatus: ComplianceStatus;
}
export interface AllocationView {
  allocationId: string;
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  packLabel: string | null;
  imageUrl: string | null;
  /** Active pallet label code holding the lot; null when not palletised. */
  pallet: string | null;
  quality: string | null;
  batchId: string;
  batchNo: string | null;
  expiryDate: DateOnly | null;
  daysLeft: number | null;
  expiryColour: 'GREY' | 'RED' | 'AMBER' | 'GREEN';
  bin: BinRef | null;
  qty: number;
  picked: number;
  packScanned: number;
  status: LotAllocationStatus;
  isFefo: boolean;
  overrideReason: string | null;
  soft: boolean;
}
export type PickPlanLine = Pick<AllocationView, 'allocationId' | 'lineNo' | 'variantId' | 'sku' | 'name' | 'packLabel' | 'imageUrl' | 'qty' | 'picked' | 'bin' | 'pallet' | 'batchId' | 'batchNo' | 'expiryDate' | 'daysLeft' | 'expiryColour' | 'quality' | 'isFefo'>;
export interface PickPlan {
  shipmentId: string;
  shipmentNo: string;
  status: ShipmentStatus;
  priority: ShipmentPriority;
  deadlineAt: ISODate | null;
  holdActive: boolean;
  deliveryType: DeliveryType;
  order: ShipmentOrderRef;
  warehouse: {id: string; code: string | null; name: string | null} | null;
  suggestedPicker: {userId: string; name: string | null; openTasks: number} | null;
  packs: number;
  lines: PickPlanLine[];
  actions: {assign: boolean};
}
export interface ControlSummary {
  range: {from: DateOnly; to: DateOnly};
  kpis: {prepaidOrders: number; autoAllocated: number; readyToPick: number; dispatchDueToday: number};
  rules: {autoAllocate: boolean; invoiceAt: 'CONFIRMATION' | 'GATE_OUT'; paymentType: 'PREPAID_ONLY'; steps: {step: number; key: string; title: string; status: 'ACTIVE' | 'NOT_AVAILABLE'}[]};
  latestPlan: PickPlan | null;
  needsAction: {shipmentId: string; shipmentNo: string; orderId: string; orderNo: string; customerName: string | null; status: 'RELEASED' | 'ALLOCATED'; slaDueAt: ISODate | null; reason: {code: string; label: string}}[];
}
export interface OpsOrderRow {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  customerName: string | null;
  status: ShipmentStatus;
  priority: ShipmentPriority;
  value: string;
  units: number;
  slaDueAt: ISODate | null;
  atRisk: boolean;
  highValue: boolean;
  delayed: boolean;
}
export type OpsOrdersMeta = PageMeta & {counts?: {all: number; priority: number; highValue: number; delayed: number} | null; highValuePaise?: number};

// ── Orders (W3.02 / W3.03) ──
export type OrdersTab = 'all' | 'new' | 'paid' | 'pending' | 'unassigned';
export interface OrderKpis {
  newOrders: number;
  paid: number;
  pendingPayment: number;
  needsAllocation: number;
  activeCount: number;
  tabs: {key: OrdersTab; label: string; count: number}[];
  asOf: ISODate;
}
export interface OrderRow {
  orderId: string;
  orderNo: string;
  placedAt: ISODate;
  customer: {name: string | null; farmName: string | null; segment: string | null};
  pinCode: string | null;
  district: string | null;
  product: {name: string | null; imageUrl: string | null; packLabel: string | null; moreCount: number};
  quantityLabel: string;
  units: number;
  amount: string;
  paymentStatus: string;
  orderStatus: string;
  complianceStatus: ComplianceStatus;
  holdActive: boolean;
  channel: string | null;
  slaDueAt: ISODate | null;
  priorityTag: 'PRIORITY' | 'HIGH_VALUE' | 'REGULAR';
  warehouses: WarehouseRef[];
  shipmentStatuses: ShipmentStatus[];
  needsAllocation: boolean;
}
export type OrderFilter = {tab?: OrdersTab; q?: string; payment?: 'paid' | 'pending' | 'refunded'; warehouseId?: string; pin?: string; channel?: string; held?: boolean; from?: string; to?: string};
export type FilterOption = {value: string; label: string; count: number};
export interface OrderDetail {
  orderId: string;
  orderNo: string;
  channel: string | null;
  placedAt: ISODate;
  paidAt: ISODate | null;
  confirmedAt: ISODate | null;
  orderStatus: string;
  paymentStatus: string;
  paymentVerified: boolean;
  deliveryType: DeliveryType | null;
  dueAt: ISODate | null;
  payment: {method: string | null; instrument: string | null; refMasked: string | null; label: string | null};
  refundStatus: string | null;
  customerPoRef: string | null;
  complianceStatus: ComplianceStatus;
  expectedDelivery: ISODate | null;
  totals: Record<string, string>;
  hold: {reasonCode: HoldReason; reasonLabel: string; placedAt: ISODate; autoReleaseAt: ISODate | null} | null;
  shipments: {id: string; shipmentNo: string; warehouse: WarehouseRef; status: ShipmentStatus; priority: ShipmentPriority; deliveryType: DeliveryType; slaDueAt: ISODate | null; units: number; allocated: number}[];
  actions: {allocate: boolean; hold: boolean; releaseHold: boolean; edit: boolean; cancel: boolean};
  factsLoaded: boolean;
  version: number;
}
export interface OrderCustomer {
  name: string | null;
  phone: string | null;
  farm: {name: string | null; code: string | null; id: string | null; segment: string | null};
  address: {line1: string | null; line2: string | null; landmark: string | null; village: string | null; mandal: string | null; district: string | null; stateCode: string | null; pinCode: string | null; formatted: string | null};
  point: {lat: number | null; lng: number | null} | null;
  deliveryInstructions: string | null;
}
export interface OrderItem {
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  unit: string | null;
  imageUrl: string | null;
  qty: number;
  cancelledQty: number;
  unitPrice: string;
  lineTotal: string;
  stockStatus: 'ALLOCATED' | 'IN_STOCK' | 'SHORT';
  allocation: {shipmentId: string; warehouse: WarehouseRef; status: ShipmentStatus; qty: number; allocated: number; picked: number; atp: number | null}[];
}
export interface OrderActivity {
  id: string;
  shipmentId: string;
  from: string | null;
  to: string;
  action: string;
  actorType: string;
  actorId: string | null;
  note: string | null;
  at: ISODate;
}
export interface ShelfLifeCheck {
  orderId: string;
  status: 'AUTO-VALIDATED' | 'FAILED';
  lines: {shipmentId: string; lineNo: number; variantId: string; minRemainingDays: number; rule: {id: string; name: string; minRemainingDays: number} | null; earliestEligibleExpiry: DateOnly | null; allocatedLots: number; pass: boolean | null}[];
}

// ── Allocation (W3.04) ──
export interface AllocationViewData {
  orderId: string;
  orderNo: string;
  customerName: string | null;
  pinCode: string | null;
  payment: {type: 'PREPAID'; verified: boolean; label: string};
  deliveryType: DeliveryType | null;
  dueAt: ISODate | null;
  routingRuleId: string | null;
  nodes: {shipmentId: string; shipmentNo: string; warehouse: {id: string; code: string | null; name: string | null; type: WarehouseType | null}; status: ShipmentStatus; units: number; allocated: number; state: 'ALLOCATED' | 'PARTIAL' | 'PENDING'; reason: string}[];
  steps: {step: number; key: 'PREFERRED_NODE' | 'MOTHER_WAREHOUSE' | 'VENDOR'; title: string; status: 'SELECTED' | 'SKIPPED' | 'STANDBY' | 'NOT_AVAILABLE'}[];
  stockPolicy: {fefo: true; blockedStates: string[]; note: string};
}
export interface AllocationCandidate {
  rank: number;
  warehouseId: string;
  code: string;
  name: string;
  type: WarehouseType;
  priorityRank: number;
  routable: boolean;
  stock: 'ALL' | 'PARTIAL' | 'NONE';
  lines: {variantId: string; need: number; available: number}[];
  distanceKm: number | null;
  estimatedDelivery: {label: string; minHours: number; maxHours: number} | null;
  deliveryArea: string | null;
  coldChain: boolean;
  coldRequired: boolean;
  assigned: boolean;
  score: number;
  routed: boolean;
  ruleGate: string | null;
}
export interface AllocationCandidates {
  orderId: string;
  pinCode: string | null;
  routing?: {ruleId: string | null; ruleName: string | null; fallbackUsed: boolean; hold: boolean; strategy: string};
  itemsPending?: number;
  candidates: AllocationCandidate[];
}
export interface AllocationMap {
  header: string | null;
  delivery: {lat: number | null; lng: number | null; pinCode: string | null; district: string | null};
  nodes: {warehouseId: string; code: string; name: string; type: WarehouseType; lat: number | null; lng: number | null; inArea: boolean; assigned: boolean; distanceKm: number | null}[];
}
export type AllocateBody = {warehouseId: string; reason: string; variantIds?: string[]};
export interface Reallocation {
  id: string;
  orderId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  lines: {variantId: string; fromWarehouseId: string; qty: number; shipmentId: string; lineNo: number}[];
  status: ReallocationStatus;
  attempts: number;
  lastError: string | null;
  reason: string;
  createdAt: ISODate;
  updatedAt: ISODate;
}

// ── Shipment / FEFO (W3.05) ──
export interface ShipmentHeader {
  id: string;
  shipmentNo: string;
  status: ShipmentStatus;
  priority: ShipmentPriority;
  deliveryType: DeliveryType;
  isBulk: boolean;
  holdActive: boolean;
  atRisk: boolean;
  coldRequired: boolean;
  slaDueAt: ISODate | null;
  order: ShipmentOrderRef;
  fulfilFrom: {id: string; code: string; name: string} | null;
  totals: {lines: number; units: number; allocated: number; toAllocate: number; weightKg: number; value: string};
  mode: 'FEFO';
  version: number;
}
export interface ShipmentLine {
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  packLabel: string | null;
  imageUrl: string | null;
  temperatureClass: string | null;
  ordered: number;
  allocated: number;
  picked: number;
  packed: number;
  progressLabel: string;
  state: 'ALLOCATED' | 'PARTIAL' | 'PENDING';
  locked: boolean;
}
export interface LotView {
  positionId: string;
  batchId: string;
  batchNo: string;
  expiryDate: DateOnly | null;
  mfgDate: DateOnly | null;
  daysLeft: number | null;
  expiryRisk: boolean;
  bin: BinRef | null;
  ownerType: string;
  available: number;
  certificateStatus: string;
  isOpening: boolean;
  eligible: boolean;
  ineligibleReason: 'UNBINNED' | 'BIN_BLOCKED' | 'EXPIRED' | 'BELOW_MIN_SHELF_LIFE' | 'EXPIRY_UNKNOWN' | null;
  recommended: boolean;
  proposedQty: number;
}
export interface LineLots {
  lineNo: number;
  variantId: string;
  ordered: number;
  allocated: number;
  remaining: number;
  minShelfLifeDays: number;
  shelfLifeRule: {id: string; name: string; minRemainingDays: number} | null;
  lots: LotView[];
}
export interface AllocationSummary {
  shipmentId: string;
  status: ShipmentStatus;
  ordered: number;
  allocated: number;
  picked: number;
  remaining: number;
  complete: boolean;
  fefoCompliant: boolean;
  overrides: number;
  lines: {lineNo: number; variantId: string; ordered: number; allocated: number; picked: number; difference: number; pickStatus: 'MATCHED' | 'SHORT'; lots: AllocationView[]}[];
}
export type ReserveBody = {lines?: {lineNo: number; picks?: {positionId: string; qty: number; overrideReason?: string}[]}[]};
export interface ReserveResult {
  shipmentId: string;
  allocatedLots: number;
  complete: boolean;
  short: {lineNo: number; variantId: string; short: number; reason: 'UNBINNED_STOCK' | 'STOCK_SHORT'}[];
}
export type AssignBody = {assigneeUserId?: string; priority?: ShipmentPriority; deadlineAt?: string; note?: string | null};
export interface ConfirmAssignResult {
  task: {id: string; taskNo: string; assigneeUserId: string | null; priority: ShipmentPriority; deadlineAt: ISODate | null};
  plan: PickPlan;
}

// ── Tasks / processing (W3.06 / W3.07) ──
export interface ChecklistEntry {
  key: string;
  label: string;
  done: boolean;
  doneAt: ISODate | null;
  doneBy: string | null;
}
export interface TaskView {
  id: string;
  taskNo: string;
  shipmentId: string;
  warehouseId: string;
  type: TaskType;
  assigneeUserId: string | null;
  priority: ShipmentPriority;
  deadlineAt: ISODate | null;
  status: TaskStatus;
  checklist: ChecklistEntry[];
  checklistDone?: number;
  checklistTotal?: number;
  pickBatchId: string | null;
  startedAt: ISODate | null;
  completedAt: ISODate | null;
  version: number;
}
export interface TaskListItem extends TaskView {
  shipmentNo: string | null;
  shipmentStatus: ShipmentStatus | null;
  orderNo: string | null;
  /** Staff name (D-78 C33); null when the auth service is down. */
  assignee: {id: string; name: string | null} | null;
  priorityBand: PriorityBand;
  linesSummary: string | null;
  firstBin: string | null;
}
export type TaskFilter = {assignee?: string; status?: TaskStatus; warehouseId?: string; pickBatchId?: string; priority?: PriorityBand; type?: TaskType; q?: string; date?: string};
export type TaskPatch = {assigneeUserId?: string; priority?: ShipmentPriority; deadlineAt?: string | null; status?: 'CANCELLED'; note?: string | null; expectedVersion: number};
export interface TaskTemplate {
  type: 'PICK_PACK';
  checklist: {key: string; label: string}[];
  qcChecklist: {key: string; label: string}[];
}
export interface TaskBatchResult {
  batchId: string;
  batchNo: string;
  tasks: {id: string; taskNo: string; shipmentId: string}[];
}
export type ProcessingStage = 'all' | 'allocated' | 'picking' | 'picked' | 'packing' | 'qc' | 'ready';
export interface ProcessingRow {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  routeName: string | null;
  skuCount: number;
  eta: ISODate | null;
  customer: {name: string | null; segment: string | null};
  warehouse: {id: string; code: string | null};
  status: ShipmentStatus;
  priority: ShipmentPriority;
  holdActive: boolean;
  atRisk: boolean;
  slaDueAt: ISODate | null;
  units: number;
  weightKg: number;
  progress: {ordered: number; allocated: number; picked: number; packed: number};
  operator: {userId: string} | null;
  assigneeName: string | null;
  coldRequired: boolean;
  zoneCodes: string[];
  packer: {id: string; name: string | null} | null;
  priorityBand: PriorityBand;
  packReadiness: 'HOLD' | 'PACKING' | 'READY_TO_PACK' | 'IN_QC' | 'WAITING_PICK' | 'PACKED';
  taskId: string | null;
  pickBatchId: string | null;
}
export type ProcessingFilter = {stage?: ProcessingStage; type?: 'cold' | 'normal'; q?: string; date?: string; warehouseId?: string; priority?: ShipmentPriority; operatorId?: string};
export interface ProcessingCounts {
  date: DateOnly;
  tabs: {key: ProcessingStage; count: number}[];
  liveBatch: {id: string; batchNo: string; createdAt: ISODate} | null;
}
export interface ProcessingKpis {
  date: DateOnly;
  pickingVelocity: {avgMinutes: number | null; targetMinutes: number; onTarget: boolean | null};
  stagingBayLoad: {stagedPallets: number; capacityPallets: number; pct: number | null};
  qcFirstPass: {pct: number | null; passed: number; checked: number; holds: number};
  queue: {assigned: number; priorityDueToday: number; cold: number; ready: number};
  packing: {awaiting: number; cold: number; normal: number; dueToday: number};
  asOf: ISODate;
}
export interface ProcessingByZone {
  items: {zoneId: string | null; zoneCode: string | null; zoneName: string | null; lines: number; units: number; bins: number; orders: number}[];
  asOf: ISODate;
}
export type BulkAction = 'ASSIGN' | 'PICK_ALL' | 'PICK_COMPLETE' | 'STAGE' | 'PRIORITY';
export interface ProcessingBulkResult {
  done: number;
  results: {id: string; ok: boolean; reason: string | null}[];
}

// ── Dispatched (W3.08) ──
export type TripStatus = 'PLANNED' | 'LOADING' | 'DEPARTED' | 'COMPLETED' | 'CANCELLED';
export interface DispatchedRow {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  customer: string | null;
  destination: {district: string | null; pinCode: string | null};
  status: 'DISPATCHED' | 'OUT_FOR_DELIVERY';
  dispatchedAt: ISODate | null;
  weightKg: number;
  trip: {id: string; tripNo: string; status: TripStatus; etaAt: ISODate | null; vehicle: string | null} | null;
}
export type DispatchedFilter = {status?: 'DISPATCHED' | 'OUT_FOR_DELIVERY'; q?: string; from?: string; to?: string; warehouseId?: string};
export interface DispatchSummary {
  shipmentId: string;
  shipmentNo: string;
  orderNo: string | null;
  status: ShipmentStatus;
  bay: string | null;
  grossWeightKg: number;
  transit: {status: TripStatus; etaAt: ISODate | null; departedAt: ISODate | null} | null;
  destination: {district: string | null; pinCode: string | null; formatted: string | null; lat: number | null; lng: number | null};
  customer: {name: string | null; farmName: string | null; phone: string | null};
}
export interface ShipmentVehicle {
  trip: {id: string; tripNo: string; type: string; status: TripStatus} | null;
  partner: {id: string; name: string; type: string} | null;
  vehicle: {id: string; regNo: string; vehicleClass: string; capacityKg: number; refrigerated: boolean; make: string | null; model: string | null} | null;
  driver: {id: string; name: string; phone: string; driverType: string} | null;
}
export interface ShipmentTracking {
  tripId: string;
  tripNo: string;
  status: TripStatus;
  speedKmh: number | null;
  remainingKm: number | null;
  position: {lat: number; lng: number | null} | null;
  lastPingAt: ISODate | null;
  pingAgeSec: number | null;
  network: string | null;
  batteryPct: number | null;
  nextMilestone: {name: string; distanceKm: number | null; etaAt: ISODate | null} | null;
  etaAt: ISODate | null;
}
export interface DispatchInfo {
  shipmentId: string;
  tripId?: string;
  assignedAt: ISODate | null;
  gateOut: {at: ISODate; onTime: boolean | null} | null;
  etaAt: ISODate | null;
  consignmentStatus: ShipmentStatus;
  corridorName?: string | null;
  routePath: {name: string; lat: number | null; lng: number | null; shipmentId: string | null; distanceKm: number | null; state: 'PASSED' | 'NEXT' | 'UPCOMING'; outcome: 'DELIVERED' | 'FAILED' | 'PENDING' | null}[];
}

// ── Delivered / fulfilled (W3.09 / W3.10) ──
export interface DeliveryRow {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  customer: string | null;
  district: string | null;
  status: ShipmentStatus;
  dispatchedAt: ISODate | null;
  deliveredAt: ISODate | null;
  fulfilledAt: ISODate | null;
  receiverName: string | null;
  otp: null | {verified: true; verifiedAt: ISODate | null} | {verified: false; override: true; approved: boolean | null};
  pod: {attached: boolean; files: number};
  onTime: boolean | null;
  failedReason: string | null;
  attempts: number;
  finalQty: {dispatched: number; delivered: number; tonnes: number};
  valuation: {amount: string; label: string};
  settlement: {status: 'SETTLED' | 'PENDING'; reason: string | null; label: string; settledAt: ISODate | null} | null;
}
export type DeliveredFilter = {q?: string; from?: string; to?: string; warehouseId?: string; status?: 'DELIVERED' | 'DELIVERY_FAILED' | 'RETURNED_TO_WAREHOUSE'};
export type FulfilledTab = 'all' | 'settled' | 'pending' | 'overdue';
export type FulfilledFilter = {tab?: FulfilledTab; q?: string; month?: string; warehouseId?: string};
export interface DeliveredKpis {
  from: DateOnly;
  to: DateOnly;
  delivered: number;
  onTimeDeliveryPct: number | null;
  podPct: number | null;
  otpPct: number | null;
  failed: number;
  returned: number;
}
export interface FulfilledKpis {
  month: string;
  settled: {count: number; value: string};
  pending: {count: number; value: string};
  overdue: number;
  avgSettleHours: number | null;
  tabs: {key: FulfilledTab; label: string; count: number}[];
  overdueAfterDays: number;
  modules: {credit: boolean; invoice: boolean};
}
export type ShipmentPod =
  | {shipmentId: string; delivered: false}
  | {
      shipmentId: string;
      delivered: true;
      receiverName: string;
      receivedLines: {lineNo: number; variantId: string; dispatched: number; delivered: number}[];
      photos: {key: string; url: string | null}[];
      signature: {url: string | null} | null;
      location: {lat: number; lng: number} | null;
      otp: {verified: boolean; verifiedAt: ISODate | null};
      override: {by: string | null; reason: string | null; approvedBy: string | null; approvedAt: ISODate | null} | null;
      seals: {intact: boolean | null; sealNos: string[]; receivedPackages: number | null};
      onTime: boolean | null;
      deliveredVia: string;
      deliveredAt: ISODate;
      payment: {orderValue: string; paid: string | null; balance: string | null; status: string} | null;
    };
export interface DeliveryAttempts {
  shipmentId: string;
  shipmentNo: string;
  status: ShipmentStatus;
  deliveryAttempts: number;
  redelivery: {slotStart: ISODate; slotEnd: ISODate | null} | null;
  items: {attemptNo: number; outcome: 'FAILED' | 'DELIVERED'; reason: string | null; note: string | null; actorType: string; at: ISODate; decision: 'REATTEMPT' | 'RETURN' | null}[];
}
export type ExportType = 'POD_ARCHIVE' | 'DELIVERED_CSV' | 'FULFILLED_CSV';
export type ExportStatus = 'QUEUED' | 'RUNNING' | 'READY' | 'FAILED';
export interface ExportJob {
  id: string;
  type: ExportType;
  status: ExportStatus;
  rowCount?: number;
  error?: string | null;
  createdAt: ISODate;
  completedAt?: ISODate | null;
  downloadable?: boolean;
}

// ── Exceptions (W3.11) ──
export type ExceptionType =
  | 'SHORTAGE'
  | 'PARTIAL'
  | 'CANCELLATION'
  | 'ALLOCATION_ISSUE'
  | 'QUALITY'
  | 'DELIVERY'
  | 'STOCK_DRIFT'
  | 'ALLOCATION_MISMATCH'
  | 'ISSUE_MISMATCH'
  | 'BIN_CAPACITY'
  | 'BIN_TEMPERATURE'
  | 'BIN_LOCATION'
  | 'DAMAGE'
  | 'TEMPERATURE'
  | 'SCAN_MISMATCH'
  | 'TRANSFER_VARIANCE'
  | 'RETURN'
  | 'COMPLIANCE'
  | 'OWNERSHIP';
/** The order-exception tabs the KPI route counts. */
export const ORDER_EXCEPTION_TYPES = ['SHORTAGE', 'PARTIAL', 'CANCELLATION', 'ALLOCATION_ISSUE', 'QUALITY', 'DELIVERY'] as const;
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type ExceptionStatus = 'OPEN' | 'IN_REVIEW' | 'PENDING_APPROVAL' | 'RESOLVED' | 'CLOSED' | 'CANCELLED';
export type ResolveAction = 'REALLOCATE' | 'RETRY_ALLOCATION' | 'RESTOCK' | 'WRITE_OFF' | 'SPLIT' | 'BACKORDER' | 'PARTIAL_SHIP' | 'CANCEL_LINES' | 'NO_ACTION' | 'REATTEMPT' | 'RETURN';
interface ExceptionBase {
  id: string;
  exNo: string;
  type: ExceptionType;
  typeLabel: string;
  cause: string | null;
  severity: Severity;
  status: ExceptionStatus;
  title: string;
  orderId: string | null;
  orderNo: string | null;
  orderCancelled: boolean;
  customerName: string | null;
  packageSummary: string | null;
  shipmentId: string | null;
  warehouse: {id: string; code: string | null; name: string | null};
  variantId: string | null;
  sku: string | null;
  productName: string | null;
  requiredQty: number;
  availableQty: number;
  impactedQty: number;
  impactedKg: number;
  reportedLocation: string | null;
  evidenceKeys: string[];
  escalationLevel: number;
  slaDueAt: ISODate | null;
  overdue: boolean;
  createdAt: ISODate;
}
export interface ExceptionRow extends ExceptionBase {
  /** D-78 C35 assigned reviewer. */
  assignedTo: {id: string; name: string | null; role: string | null} | null;
}
export interface ExceptionDetail extends ExceptionBase {
  assignedTo: string | null;
  nextFefo: LotView[];
  resolution: null | {action: string; note?: string | null; rootCauseCode?: string | null};
  resolvedBy: string | null;
  resolvedAt: ISODate | null;
  version: number;
  actions: ResolveAction[];
  links: {refType: string; refId: string; label: string | null}[];
  slaMinutesLeft: number | null;
  investigation: {rootCauseCode: string | null; correctiveAction: string | null; inventoryImpactQty: number | null; costImpactPaise: number | null; investigatedBy: string | null; investigatedAt: ISODate} | null;
  approval: {approvedBy: string | null; approvedAt: ISODate} | null;
  escalation: {level: number; escalatedAt: ISODate | null};
}
export type ExceptionFilter = {type?: 'all' | ExceptionType; status?: 'all' | ExceptionStatus; severity?: Severity; q?: string; warehouseId?: string; assigneeId?: string; orderId?: string; slaState?: 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE'; from?: string; to?: string};
export interface ExceptionKpis {
  open: number;
  critical: number;
  overdue: number;
  sinceShiftStart: number;
  impactedKg: number;
  restockRequiredOrders: number;
  dockReturned: number;
  pendingApproval: number;
  resolvedWithinSlaPct: number | null;
  crossWarehouseRouted: number;
  activeReroutes: {id: string; orderId: string; orderNo: string | null; status: string; toWarehouseId: string}[];
  byType: Record<string, number>;
  tabs: {key: string; label: string; count: number}[];
  asOf: ISODate;
}
export interface ExceptionHistory {
  items: {id: string; action: string; actorUserId: string | null; reason: string | null; at: ISODate}[];
  nextCursor: string | null;
}
export interface ExceptionAnalysis {
  from: DateOnly;
  to: DateOnly;
  totals: {raised: number; open: number; resolved: number; cancelled: number; resolvedWithinSlaPct: number | null; impactQty: number; costImpactPaise: number};
  byType: {key: string | null; label: string | null; raised: number; costImpactPaise: number}[];
  byRootCause: {key: string | null; label: string | null; raised: number; costImpactPaise: number}[];
  byVendor: {key: string | null; label: string | null; raised: number; costImpactPaise: number}[];
}
export interface ExceptionRule {
  id: string;
  type: ExceptionType;
  typeLabel: string;
  severity: Severity;
  ownerPermission: string;
  slaMinutes: number;
  escalationPermission: string;
  active: boolean;
  configured: boolean;
}
export interface SopCard {
  title: string | null;
  steps: string[];
  documentUrl: string | null;
}
export type ExceptionCreate = {type: ExceptionType; severity?: Severity; warehouseId: string; title: string; orderId?: string; shipmentId?: string; variantId?: string; requiredQty?: number; availableQty?: number; impactedQty?: number; reportedLocation?: string};
export type ExceptionBulkAction = 'HOLD' | 'REROUTE' | 'CLOSE' | 'ASSIGN';

// ── Split / partial / backorders (W3.14) ──
export interface BackorderView {
  id: string;
  orderId: string;
  shipmentId: string | null;
  variantId: string;
  qty: number;
  promiseDate: DateOnly | null;
  status: 'OPEN' | 'ALLOCATED' | 'CANCELLED';
  warehouseId: string | null;
  consentLogged: boolean;
  note: string | null;
  version: number;
  createdAt: ISODate;
}
export interface BackorderRow extends BackorderView {
  orderNo: string | null;
  customerName: string | null;
  warehouse: {id: string; code: string; name: string} | null;
  sku: string | null;
  name: string | null;
  overdue: boolean;
}
export interface SplitContext {
  order: {orderId: string; orderNo: string; customerName: string | null; customerPoRef: string | null; pinCode: string | null; district: string | null; grandTotal: string; placedAt: ISODate};
  shipments: {id: string; shipmentNo: string; warehouseId: string; status: ShipmentStatus; editable: boolean}[];
  banner: {short: boolean; shortLines: number; shortUnits: number; message: string | null};
  lines: {variantId: string; sku: string | null; name: string | null; need: number; warehouseId: string | null; availableHere: number; networkAvailable: number; shortHere: number}[];
  fit: {warehouseId: string; code: string; name: string; distanceKm: number | null; routable: boolean; units: number; fit: 'ALL' | 'PARTIAL' | 'NONE'}[];
  backorders: BackorderView[];
}
export type SplitStrategy = 'LEAST_COST' | 'NEAREST' | 'FEWEST_SPLITS';
export interface DispatchSlot {
  at: ISODate;
  day: DateOnly;
  label: string;
  cutoffAt: ISODate;
  docks: number;
  bookings: number;
  confirmed: boolean;
}
export interface SplitProposal {
  orderId: string;
  strategy: SplitStrategy;
  costBasis: 'TONNE_KM' | null;
  legs: {warehouseId: string; code: string | null; name: string | null; isCurrent: boolean; lines: {variantId: string; qty: number}[]; units: number; weightKg: number; distanceKm: number | null; tonneKm: number | null; dispatchSlot: DispatchSlot | null; fleetSuggestion: {vehicleClass: string}}[];
  backorder: {variantId: string; qty: number}[];
}
export interface SplitMap {
  delivery: {lat: number | null; lng: number | null; pinCode: string | null};
  corridors: {warehouseId: string; code: string; name: string; lat: number | null; lng: number | null; distanceKm: number | null; active: boolean}[];
}
export interface SplitPlanBody {
  legs: {warehouseId: string; lines: {variantId: string; qty: number}[]; plannedAt?: string | null}[];
  backorders?: {variantId: string; qty: number; promiseDate?: string | null}[];
  consentLogged?: boolean;
}
export interface SplitPreview {
  orderId: string;
  summary: {legs: number; units: number; backorderUnits: number; moved: number};
  freightPolicy: string;
  customerNotice: string;
  checks: {key: string; label: string; pass: boolean; detail?: string[]}[];
  ok: boolean;
}
export interface SplitResult {
  orderId: string;
  legs: {index: number; warehouseId: string; status: string; reallocation: Reallocation | null}[];
  backorders: BackorderView[];
  customerNotified: boolean;
  customerNotice: string;
  next: string | null;
}
export type PartialBody = {shipmentId: string; lines: {variantId: string; shipQty: number}[]; remainder: 'BACKORDER' | 'CANCEL'; promiseDate?: string | null; consentLogged?: boolean; reason: string};
export interface ShipmentManifest {
  header: ShipmentHeader;
  shipTo: {name: string | null; farmName: string | null; customerPoRef: string | null; pinCode: string | null; district: string | null};
  lines: AllocationView[];
  packages: {boxNo: number; packageType: string; weightKg: number | null; sealed: boolean}[];
  totals: {lines: number; units: number; weightKg: string; value: string};
  generatedAt: ISODate;
}

// ── Holds / amendments (W3.15) ──
export interface HoldRow {
  id: string;
  orderId: string;
  reasonCode: HoldReason;
  reasonLabel: string;
  note: string | null;
  placedBy: string | null;
  placedAt: ISODate;
  autoReleaseAt: ISODate | null;
  keepAllocationUntil: ISODate | null;
  releasedBy: string | null;
  releasedAt: ISODate | null;
  releaseNote: string | null;
  version: number;
}
export interface HoldView {
  active: HoldRow | null;
  history: HoldRow[];
  reasons: {code: HoldReason; label: string}[];
  parameters: {keepAllocationHours: number; holdReserveCapPct: number};
}
export type HoldBody = {reasonCode: HoldReason; note?: string | null; autoReleaseAt?: string | null; keepAllocationHours?: number};
export type AmendBody = {lines?: {variantId: string; qty: number}[]};
export interface AmendQuote {
  orderId: string;
  orderNo: string;
  version: number;
  decreases: {variantId: string; from: number; to: number; qty: number; refund: string}[];
  increases: {variantId: string; from: number; to: number}[];
  refundEstimate: string;
  issues: {code: string; message: string}[];
  ok: boolean;
}
export interface AmendResult {
  orderId: string;
  deliveryUpdated: boolean;
  decreases: AmendQuote['decreases'];
  refundEstimate: string;
}

// ── Compliance & payments (W3.16 / W3.18) ──
export type CaseStatus = ComplianceStatus;
export interface CaseCard {
  id: string;
  caseNo: string;
  orderId: string;
  orderNo: string;
  customer: string | null;
  status: CaseStatus;
  chip: string;
  skuLabel: string;
  skuCount: number;
  restrictedCount: number;
  value: string;
  slaDueAt: ISODate;
  overdue: boolean;
  escalationLevel: number;
  checksDone: number;
  checksTotal: number;
  decidedAt: ISODate | null;
  decisionNote: string | null;
  createdAt: ISODate;
}
export type CheckStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'WAIVED';
export interface CaseCheck {
  id: string;
  type: string;
  label: string;
  status: CheckStatus;
  legalBasis: string | null;
  documentNo: string | null;
  issuerName: string | null;
  validUntil: DateOnly | null;
  documents: {key: string; url: string | null}[];
  uploadedBy: string | null;
  verifiedBy: string | null;
  verifiedAt: ISODate | null;
  note: string | null;
  requestedAt: ISODate | null;
  requestedVia: string | null;
}
export interface Inspector {
  userId: string;
  displayName: string;
  title: string | null;
  govtRegNo: string | null;
  onDuty: boolean;
  version: number;
}
export interface CaseNote {
  id: string;
  body: string;
  authorId: string | null;
  createdAt: ISODate;
}
export interface Evidence {
  id: string;
  checkId: string | null;
  docType: 'RX_SCAN' | 'LICENCE' | 'DECLARATION' | 'OTHER';
  mediaKey: string;
  note: string | null;
  uploadedBy: string | null;
  createdAt: ISODate;
  url?: string | null;
}
export interface CaseDetail extends CaseCard {
  gateLabel: string | null;
  guidelinesUrl: string | null;
  dispatchCutoff: string | null;
  checklist: CaseCheck[];
  inspector: (Partial<Inspector> & {userId: string}) | null;
  notes: CaseNote[];
  evidence: Evidence[];
  waivers: {id: string; authorizationNo: string; checkIds: string[]; waivedBy: string; createdAt: ISODate}[];
  decision: {canApprove: boolean; decidedBy: string | null; decidedAt: ISODate | null; note: string | null};
  version: number;
}
export interface RestrictedLedger {
  caseId: string;
  lines: {lineNo: number; variantId: string; sku: string | null; name: string | null; drugSchedule: string | null; antimicrobial: boolean; hazardClass: string | null; qty: number; proposedLot: {batchNo: string; expiryDate: DateOnly | null; positionId: string; bin: string | null} | null; secureZone: string | null; status: 'CLEARED' | 'PENDING'}[];
  periodDays: number;
}
export interface ComplianceKpis {
  tabs: {key: 'PENDING' | 'FLAGGED' | 'ON_HOLD' | 'APPROVED' | 'REJECTED'; label: string; count: number}[];
  autoAuditAvgMinutes: number | null;
  blockedOrders: number;
  eWayToReview: number;
  coverage: {coaVerifiedPct: number | null; licencesValidPct: number | null; rxDocumentedPct: number | null};
  statePortalSync: null;
  asOf: ISODate;
}
export interface QueueItem {
  type: 'ORD' | 'EWB' | 'TRF' | 'RTV';
  reviewTarget: string;
  id: string;
  refNo: string;
  warehouseId: string | null;
  status: string;
  dueAt: ISODate | null;
  value: number | null;
  link: {kind: string; id: string};
  at: ISODate;
  lastReview: {reviewedAt: ISODate; reviewedBy: string} | null;
}
export interface ShipmentDocuments {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  status: ShipmentStatus;
  payment: {type: 'PREPAID'; label: string; status: string; verified: boolean; paidAt: ISODate | null; method: string | null; instrument: string | null; refMasked: string | null; outstandingPaise: number; receiptUrl: string | null};
  invoice: {status: string; invoiceAt: string; docNo: string | null; issuedAt: ISODate | null; error: string | null; canRetry: boolean};
  deliveryNote: {status: string; pdfPath: string};
  ewayBill: {required: boolean; status: string; thresholdPaise: number; refNo: string | null; validUntil: ISODate | null};
  references: {id: string; docType: string; refNo: string | null; status: string; validUntil: ISODate | null; createdAt: ISODate}[];
}
export interface PaymentsKpis {
  month: string;
  prepaidCleared: {orders: number; value: string};
  pendingPayment: {orders: number; value: string};
  failedOrExpired: number;
  refundClaims: {total: number; open: number; refunded: string};
  onHold: number;
  customers: number;
  clearanceRatePct: number | null;
  credit: null;
  modules: {credit: boolean; cod: boolean};
  asOf: ISODate;
}
export type LedgerTab = 'all' | 'paid' | 'pending' | 'refunds' | 'failed' | 'held';
export interface LedgerItem {
  orderId: string;
  orderNo: string | null;
  userId: string | null;
  customerName: string | null;
  farmName: string | null;
  customerCode: string | null;
  amount: string;
  paymentStatus: string;
  paymentMethod: string | null;
  valuation: string;
  reference: string | null;
  refundStatus: string;
  refunded: string;
  onHold: boolean;
  placedAt: ISODate;
  paidAt: ISODate | null;
}
export interface PaymentsCustomer {
  userId: string;
  name: string | null;
  farmName: string | null;
  customerCode: string | null;
  orders: number;
  paidOrders: number;
  paidValue: string;
  refundedValue: string;
  refundClaims: number;
  firstOrderAt: ISODate | null;
  lastOrderAt: ISODate | null;
  paymentTerms: 'PREPAID';
  recentOrders: LedgerItem[];
}
export interface PaymentsSla {
  month: string;
  stats: {created: number; captured: number; failed: number; expired: number; pending: number; avgCaptureSec: number | null; p95CaptureSec: number | null; captureRatePct: number | null; within5MinPct: number | null; capturedValue: string} | null;
  modules: {paymentStats: boolean};
}

// ── Bulk (W3.17 / W3.19) ──
export type BulkTab = 'all' | 'direct' | 'ready' | 'transit';
export interface BulkKpis {
  activeConsignments: number;
  directToFarm: number;
  newToday: number;
  ready: number;
  inTransit: number;
  vehicles: number;
  tripsActive: number;
  tripsLoading: number;
  tabs: {key: BulkTab; label: string; count: number}[];
  asOf: ISODate;
}
export interface BulkOrder {
  shipmentId: string;
  consignmentNo: string;
  orderNo: string;
  customer: string | null;
  directToFarm: boolean;
  destination: {district: string | null; pinCode: string | null};
  weightKg: number;
  tonnes: number;
  status: ShipmentStatus;
  slot: string | null;
  trucks: {tripId: string; tripNo: string; label: string; status: TripStatus; vehicle: string | null; driverAssigned: boolean}[];
}
export interface BulkBays {
  warehouseId: string;
  avgTurnaroundMinutes: number | null;
  bays: {dockDoorId: string; code: string; name: string; equipment: string; vehicleClass: string; status: string; heavy: boolean; loadingPct: number; loadingTrip: {id: string; tripNo: string} | null; queue: {id: string; tripNo: string; plannedDepartAt: ISODate | null}[]}[];
}
export interface BulkCorridor {
  routeId: string;
  code: string;
  name: string;
  corridorName: string | null;
  stops: {name: string; lat: number; lng: number}[];
  activeTrips: number;
  departed: number;
  consignments: number;
}
