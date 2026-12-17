/**
 * Module 01 Dashboard reads (D-74 / D-78). Every call goes through a contract op key; types follow
 * the routes' *.docs.ts and services (warehouse-service features dashboard, stock, fulfilment, gate,
 * receiving, labels, floor). `warehouseId` undefined = every warehouse in the caller's scope
 * (routes that need one warehouse say so).
 */
import {op} from '@/api/op';
import type {Page, PageMeta} from '@/api/types';

type Wh = {warehouseId?: string};
type Sig = {signal?: AbortSignal};
const q = (o: Record<string, string | number | boolean | undefined | null>) => o;

// ── dashboard/* (inventory.view) ─────────────────────────────────────────────
export interface Delta {
  pct: number | null;
  previous: number | null;
  vs?: string;
}
export interface Fig {
  value: number;
  delta?: Delta;
}
export interface DashKpis {
  physical: Fig;
  accounting: Fig;
  varianceToReconcile: {value: number; pendingGrn: number; rejected: number};
  stockValue: {amount: string; basis: 'SELLING' | 'MRP' | 'MIXED'; sellingPricedPct: number; delta?: Delta};
  onHand: Fig;
  available: Fig;
  reserved: {value: number};
  qcHold: Fig;
  onOrders: {value: number};
  newOrders: {value: number};
  ordersInProcess: {value: number};
  dispatchReady: {value: number};
  receivingPending: {value: number; grnPending: number};
  pendingTasks: {total: number; pick: number; pack: number; putaway: number; count: number; replenish: number};
  inbound: Fig;
  outbound: Fig;
  hasActivityToday: boolean;
  period: {from: string; to: string};
  asOf: string;
}
export interface OpsCards {
  gate: {inQueue: number; blocked: number; atDock: number};
  putaway: {done: number; pending: number};
  pickPack: {inProgress: number; activePickTasks: number; completePct: number | null};
  dock: {inDock: number; total: number};
  storage: {occupiedPct: number | null; occupiedBins: number; totalBins: number; nearExpiry: number; quarantine: number};
  asOf: string;
}
export interface DashAction {
  key: string;
  label: string;
  count: number;
  deepLink: string;
}
export interface MovementTrend {
  from: string;
  to: string;
  series: {day: string; inbound: number; outbound: number; onHand: number | null}[];
  totals: {inbound: number; outbound: number};
  asOf: string;
}
export interface CategoryMovement {
  from: string;
  to: string;
  items: {rootCategoryId: string | null; name: string | null; inbound: number; outbound: number}[];
}
export interface Velocity {
  fast: number;
  moderate: number;
  slow: number;
  dead: number;
  unclassified: number;
  thresholds: {fastPer30d: number; moderatePer30d: number; deadAfterDays: number};
  abc: {a: number; b: number; c: number; unclassified: number};
  note: string;
}
export interface TopMovers {
  days: number;
  items: {variant: {id: string; sku: string | null; name: string | null; imageUrl: string | null}; warehouseId: string; issued: number; previous: number; changePct: number | null; onHand: number}[];
}
export interface TodayActivity {
  date: string;
  receipts: number;
  putaways: number;
  dispatches: number;
  transfers: number;
}
export interface SlaMetric {
  key: 'OTIF' | 'ORDER_CYCLE' | 'ON_TIME_DISPATCH' | 'DOCK_TO_STOCK';
  label: string;
  unit: '%' | 'h';
  target: number;
  actual: number | null;
  variance: number | null;
  status: 'MET' | 'BREACH' | 'NO_DATA';
  trend: {day: string; value: number | null}[];
}
export interface Sla {
  from: string;
  to: string;
  metrics: SlaMetric[];
  future: string[];
}
export interface SlaBreaches {
  from: string;
  to: string;
  items: {key: string; label: string; count: number; delta: Delta | null}[];
  future: string[];
}
export interface SlaTargets {
  otifPct: number;
  cycleHours: number;
  onTimeDispatchPct: number;
  dockToStockHours: number;
}

export const ALERT_TYPES = ['LOW_STOCK', 'OUT_OF_STOCK', 'EXPIRY', 'DELAYED', 'EXCEPTION', 'GATE_BLOCKED', 'BIN', 'COUNT_DUE', 'QUALITY', 'INVOICE', 'PACK_MATERIAL', 'REDELIVERY', 'MAINTENANCE_DUE'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
/** Order-related alert types (there is no ORDER type; agreed mapping for /alerts/orders). */
export const ORDER_ALERT_TYPES: AlertType[] = ['DELAYED', 'REDELIVERY', 'INVOICE'];
export interface WmsAlert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  subject: {kind: string; id: string | null; label: string};
  detail: string;
  warehouse: {id: string; code: string | null; name: string | null};
  raisedAt: string;
  status: AlertStatus;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  action: {label: string; kind: string; refId: string | null; deepLink: string | null} | null;
}
export interface AlertFilter extends Wh {
  status?: AlertStatus[];
  type?: AlertType[];
  severity?: AlertSeverity;
  from?: string;
  to?: string;
}
export interface AlertCounts {
  total: number;
  byStatus: Partial<Record<AlertStatus, number>>;
  byType: Partial<Record<AlertType, number>>;
  bySeverity: Partial<Record<AlertSeverity, number>>;
}
const alertQuery = (f: AlertFilter) => q({warehouseId: f.warehouseId, status: f.status?.join(','), type: f.type?.join(','), severity: f.severity, from: f.from, to: f.to});

// ── stock (inventory.view) ───────────────────────────────────────────────────
export interface StockValue {
  amount: string;
  basis: 'SELLING' | 'MRP' | 'MIXED';
  sellingPricedPct: number;
}
export interface AccountingKpis {
  physical: number;
  accounting: number;
  unposted: {pendingGrn: number; rejected: number};
  pendingCountDelta: number;
  stockValue: StockValue;
  traceabilityPct: number | null;
  delta: {physical: number | null; accounting: number | null} | null;
  asOf: string;
}
export interface Reconciliation {
  date: string;
  opening: number | null;
  inbound: number;
  outbound: number;
  adjustments: number;
  closing: number | null;
  physical: number | null;
  accounting: number | null;
  variance: number | null;
  unpostedReceivings: {pendingGrn: number; rejected: number} | null;
  pendingAdjustments: number | null;
  status: 'MATCHED' | 'PENDING' | 'NOT_AVAILABLE';
  asOf: string;
}
export interface CategorySegment {
  rootCategoryId?: string | null;
  parentCategoryId?: string | null;
  brandId?: string;
  name: string;
  qty: number;
  skuCount: number;
  sharePct: number | null;
  locationSummary: string | null;
}
export interface ByCategory {
  total: number;
  activeSegments: number;
  segments: CategorySegment[];
  others: {name: string; qty: number; sharePct?: number | null} | null;
  topMover: {variantId: string; name: string | null; packLabel: string | null; issuedUnits7d: number} | null;
}
export type VelocityClass = 'FAST' | 'MODERATE' | 'SLOW' | 'DEAD';
export interface ProductRow {
  variantId: string;
  sku: string | null;
  name: string;
  brandName: string | null;
  imageUrl?: string | null;
  packLabel?: string | null;
  physical: number;
  accounting?: number | null;
  available: number;
  reserved: number;
  qcHold: number;
  blocked: number;
  reorderLevel: number;
  targetStock: number;
  value: string | null;
  category: {id: string; name: string | null} | null;
  stockState: 'OK' | 'LOW' | 'OUT';
  daysOfCover: number | null;
  velocityClass: VelocityClass | null;
  levelPct: number | null;
  primaryBin: {id: string; code: string | null; qty: number} | null;
  binCount: number;
}
export interface ProductFilter extends Wh {
  tab?: 'in' | 'low' | 'out';
  categoryId?: string;
  velocityClass?: VelocityClass;
  q?: string;
  sort?: 'name' | 'available' | 'onHand';
}
const productQuery = (f: ProductFilter) => q({warehouseId: f.warehouseId, tab: f.tab, categoryId: f.categoryId, velocityClass: f.velocityClass, q: f.q, sort: f.sort});

export type OwnerType = 'SOR' | 'FARMX' | 'JIT';
export interface OwnerBlock {
  label: string;
  onHand: number;
  pctOfTotal: number | null;
  value: string;
}
export interface OwnershipKpis {
  SOR: OwnerBlock & {vendorCount: number};
  FARMX: OwnerBlock;
  JIT: OwnerBlock;
  titlePending: {units: number; value: string};
  ageingRisk: {units: number; value: string};
  valueBasis: string;
  unit: string;
  note: string;
  asOf: string;
}
export interface OwnershipAgeing {
  totalUnits: number;
  buckets: {key: string; fromDays: number; toDays: number | null; units: number; skus: number; value: string; sharePct: number | null}[];
  ownerType: string | null;
  returnDue: {afterDays: number; basis: string; units: number; value: string} | null;
  asOf: string;
}
export interface OwnershipVendor {
  vendor: {id: string | null; code: string | null; name: string | null; gstin: string | null};
  activeSkus: number;
  units: number;
  value: string;
  ageingOver60: number;
  returnDue: number | null;
  dueWithin30: number | null;
  risk: 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE' | null;
}
export interface OwnershipRow {
  product: {variantId: string; sku: string | null; name: string};
  vendor: {id: string; code?: string | null; name: string | null} | null;
  warehouse: {id: string; code: string | null; name: string | null};
  ownerType: OwnerType;
  ownership: string;
  onHand: number;
  available: number;
}

// ── fulfilment (fulfilment.view) ─────────────────────────────────────────────
export interface Bucket {
  key: string;
  label: string;
  count: number;
  pct: number | null;
}
export interface StatusStrip {
  buckets: Bucket[];
  activePickTasks: number;
  trucksInTransit: number | null;
  onHold: number;
  asOf: string;
}
interface DayFig {
  today: number | null;
  yesterday: number | null;
  change: number | null;
}
export interface FulfilmentKpis {
  ordersReceived: DayFig;
  dispatched: DayFig;
  onTimeDispatchPct: DayFig;
  avgCycleMinutes: {last7Days: number | null; previous7Days: number | null; change: number | null};
  openExceptions: {now: number; openedToday: number; openedYesterday: number};
  asOf: string;
}
export interface FulfilmentTrend {
  from: string;
  to: string;
  series: {day: string; orders: number; fulfilled: number}[];
  totals: {orders: number; fulfilled: number};
  changePct: number | null;
  meanTurnaroundMinutes: number | null;
}
export interface FulfilmentRate {
  from: string;
  to: string;
  ratePct: number | null;
  due: number;
  onTime: number;
  segments: {withinWindow: number; bufferPickDelay: number; critical: number; late: number};
  windowHours: number;
  graceHours: number;
}
export interface StatusMix {
  from: string;
  to: string;
  total: number;
  slices: Bucket[];
  buckets: Bucket[];
}
export interface RecentOrders {
  activeCount: number;
  items: {shipmentId: string; shipmentNo: string; orderId: string; orderNo: string; customer: string | null; warehouse: string | null; status: string; eta: string | null; routeName: string | null; itemsSummary: {skuCount: number; weightKg: number}}[];
}
export interface WarehousePerf {
  warehouseId: string;
  code: string | null;
  name: string | null;
  type: string | null;
  received: number;
  dispatched: number;
  fulfilled: number;
  onTimePct: number | null;
  avgCycleMinutes: number | null;
  otifPct: number | null;
  cycleHours: number | null;
  activeOrders: number;
  openExceptions: number;
}
export interface OrderKpis {
  newOrders: number;
  paid: number;
  pendingPayment: number;
  needsAllocation: number;
  activeCount: number;
  tabs: {key: 'all' | 'new' | 'paid' | 'pending' | 'unassigned'; label: string; count: number}[];
}
export type OrdersTab = OrderKpis['tabs'][number]['key'];
export interface OrderRow {
  orderId: string;
  orderNo: string;
  placedAt: string;
  customer: {name: string | null; farmName: string | null; segment: string | null};
  pinCode: string | null;
  district: string | null;
  product: {name: string | null; imageUrl: string | null; packLabel: string | null; moreCount: number};
  quantityLabel: string;
  units: number;
  amount: string;
  paymentStatus: string;
  orderStatus: string;
  holdActive: boolean;
  channel: string | null;
  slaDueAt: string | null;
  priorityTag: 'PRIORITY' | 'HIGH_VALUE' | 'REGULAR';
  warehouses: {id: string; code: string | null; name: string | null}[];
  shipmentStatuses: string[];
  needsAllocation: boolean;
}
export interface OpsOrderRow {
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  customerName: string | null;
  status: string;
  priority: string;
  value: string;
  units: number;
  slaDueAt: string | null;
  atRisk: boolean;
  highValue: boolean;
  delayed: boolean;
}
export interface OpsOrdersMeta extends PageMeta {
  counts?: {all: number; priority: number; highValue: number; delayed: number} | null;
}
export interface Operator {
  userId: string;
  name: string | null;
  roleLabel: string | null;
  jobTitle: string | null;
  workAreas: string[];
  onShift: boolean;
  shift: {id: string; name: string | null} | null;
  completedToday: number;
  openTasks: number;
  load: {pick: number; putaway: number; replenish: number; binTransfer: number; count: number};
}

// ── borrowed inbound reads (one warehouse) ──────────────────────────────────
export interface ReceivingOverview {
  expectedConsignments: number | null;
  atGate: number | null;
  inReceiving: number;
  awaitingQc: number;
  grnReady: number;
  receivedGrn: number;
  putawayPending: number | null;
  qrPending: number;
  qcHolds: number;
  discrepancies: number;
  progressMix: {status: string; label: string; count: number}[];
  queue: {id: string; rcvNo: string; vendorName: string | null; vehicleRegNo: string | null; poNo: string | null; status: string; statusLabel: string; ageMins: number}[];
  trend: {day: string; receivedQty: number; consignments: number}[];
}
export interface GateSummary {
  date: string;
  cards: Record<'totalWeighments' | 'completed' | 'activeWeighing' | 'held', {value: number; caption: string}>;
  emptyState: {todaysEntries: number; totalExit: number; inProgress: number; scheduledToday: number; empty: boolean};
  delayed: number;
  rejectedToday: number;
}
export interface LabelQueueKpis {
  pendingConsignments: number;
  totalUnits: number;
  labelsGenerated: number;
  printed: number;
  readyToPrint: number;
  printedToday: number;
  reprintRequests: number;
  scanValidatedPct: number | null;
}
export interface PutawaySummary {
  completed: number;
  delta: {previous: number; changePct: number | null} | null;
  exceptions: number;
  awaiting: number;
  coldStorage: number;
  assigned: number;
  readyToScan: number;
  inProgress: number;
  pendingApproval: number;
}
export interface GateShipmentRow {
  id: string;
  shipmentNo: string;
  poRef: string | null;
  vendor: {id: string | null; name: string | null};
  purpose: string;
  vehicleRegNo: string | null;
  vehicleDisplay: string | null;
  payloadLabel: string;
  totalUnits: number;
  etaAt: string;
  delayed: boolean;
  bay: {dockDoorId: string | null; code: string | null};
  stage: string;
  stageLabel: string;
  tab: string | null;
  activeEntryId: string | null;
}
export type GateTab = 'all' | 'expected' | 'arrived' | 'inProgress' | 'blocked' | 'completed';

export const dashboardRepository = {
  kpis: (f: Wh & {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/dashboard/kpis').call<DashKpis>({query: q(f), signal: o.signal}),
  opsCards: (f: Wh, o: Sig = {}) => op('GET /v1/wms/dashboard/ops-cards').call<OpsCards>({query: q(f), signal: o.signal}),
  actions: (f: Wh, o: Sig = {}) => op('GET /v1/wms/dashboard/actions').call<{items: DashAction[]}>({query: q(f), signal: o.signal}),
  todayActivity: (f: Wh, o: Sig = {}) => op('GET /v1/wms/dashboard/today-activity').call<TodayActivity>({query: q(f), signal: o.signal}),
  movementTrend: (f: Wh & {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/dashboard/movement-trend').call<MovementTrend>({query: q(f), signal: o.signal}),
  categoryMovement: (f: Wh & {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/dashboard/category-movement').call<CategoryMovement>({query: q(f), signal: o.signal}),
  velocity: (f: Wh, o: Sig = {}) => op('GET /v1/wms/dashboard/velocity').call<Velocity>({query: q(f), signal: o.signal}),
  topMovers: (f: Wh & {limit?: number}, o: Sig = {}) => op('GET /v1/wms/dashboard/top-movers').call<TopMovers>({query: q(f), signal: o.signal}),
  sla: (f: Wh & {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/dashboard/sla').call<Sla>({query: q(f), signal: o.signal}),
  slaBreaches: (f: Wh & {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/dashboard/sla/breaches').call<SlaBreaches>({query: q(f), signal: o.signal}),
  slaTargets: (o: Sig = {}) => op('GET /v1/wms/dashboard/sla/targets').call<SlaTargets>({signal: o.signal}),

  alerts: (f: AlertFilter, cursor?: string, o: Sig = {}): Promise<Page<WmsAlert>> => op('GET /v1/wms/alerts').page<WmsAlert>({query: {...alertQuery(f), cursor, limit: 20}, signal: o.signal}),
  alertCounts: (f: Wh, o: Sig = {}) => op('GET /v1/wms/alerts/counts').call<AlertCounts>({query: q(f), signal: o.signal}),
  alertsCsv: (f: AlertFilter) => op('GET /v1/wms/alerts/export.csv').file({query: alertQuery(f)}),
  acknowledgeAlert: (id: string, idempotencyKey: string) => op('POST /v1/wms/alerts/{id}/acknowledge').call<WmsAlert>({params: {id}, idempotencyKey}),

  accountingKpis: (f: Wh, o: Sig = {}) => op('GET /v1/wms/stock/accounting/kpis').call<AccountingKpis>({query: q(f), signal: o.signal}),
  reconciliation: (f: Wh & {date?: string}, o: Sig = {}) => op('GET /v1/wms/stock/accounting/reconciliation').call<Reconciliation>({query: q(f), signal: o.signal}),
  byCategory: (f: Wh & {groupBy?: 'category' | 'brand'; level?: 'root' | 'sub'; top?: number}, o: Sig = {}) => op('GET /v1/wms/stock/landing/by-category').call<ByCategory>({query: q(f), signal: o.signal}),
  products: (f: ProductFilter, cursor?: string, o: Sig = {}) => op('GET /v1/wms/stock/products').page<ProductRow>({query: {...productQuery(f), cursor, limit: 20}, signal: o.signal}),
  productsCsv: (f: ProductFilter) => op('GET /v1/wms/stock/products/export.csv').file({query: productQuery(f)}),

  ownershipKpis: (f: Wh, o: Sig = {}) => op('GET /v1/wms/stock/ownership/kpis').call<OwnershipKpis>({query: q(f), signal: o.signal}),
  ownershipAgeing: (f: Wh & {owner?: OwnerType}, o: Sig = {}) => op('GET /v1/wms/stock/ownership/ageing').call<OwnershipAgeing>({query: q({...f, buckets: '30,60,90'}), signal: o.signal}),
  ownershipVendors: (f: Wh & {owner: OwnerType; q?: string}, cursor?: string, o: Sig = {}) => op('GET /v1/wms/stock/ownership/vendors').page<OwnershipVendor>({query: {...q(f), cursor, limit: 20}, signal: o.signal}),
  ownership: (f: Wh & {model?: OwnerType; q?: string}, cursor?: string, o: Sig = {}) => op('GET /v1/wms/stock/ownership').page<OwnershipRow>({query: {...q(f), cursor, limit: 20}, signal: o.signal}),

  statusStrip: (f: Wh, o: Sig = {}) => op('GET /v1/wms/fulfilment/dashboard/status-strip').call<StatusStrip>({query: q(f), signal: o.signal}),
  fulfilmentKpis: (f: Wh, o: Sig = {}) => op('GET /v1/wms/fulfilment/dashboard/kpis').call<FulfilmentKpis>({query: q(f), signal: o.signal}),
  fulfilmentTrend: (f: Wh & {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/fulfilment/dashboard/trend').call<FulfilmentTrend>({query: q(f), signal: o.signal}),
  fulfilmentRate: (f: Wh & {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/fulfilment/dashboard/fulfilment-rate').call<FulfilmentRate>({query: q(f), signal: o.signal}),
  statusMix: (f: Wh & {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/fulfilment/dashboard/status-mix').call<StatusMix>({query: q(f), signal: o.signal}),
  recentOrders: (f: Wh & {limit?: number}, o: Sig = {}) => op('GET /v1/wms/fulfilment/dashboard/recent-orders').call<RecentOrders>({query: q(f), signal: o.signal}),
  /** Every warehouse in scope (the route takes no warehouseId). */
  warehousePerformance: (f: {from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/fulfilment/dashboard/warehouse-performance').call<{items: WarehousePerf[]}>({query: q(f), signal: o.signal}),
  orderKpis: (f: Wh, o: Sig = {}) => op('GET /v1/wms/fulfilment/orders/kpis').call<OrderKpis>({query: q(f), signal: o.signal}),
  orders: (f: Wh & {tab?: OrdersTab; q?: string; page: number; limit: number}, o: Sig = {}) => op('GET /v1/wms/fulfilment/orders').page<OrderRow>({query: q(f), signal: o.signal}),
  ordersCsv: (f: Wh & {tab?: OrdersTab; q?: string}) => op('GET /v1/wms/fulfilment/orders/export.csv').file({query: q(f)}),
  opsOrders: (f: Wh & {tab?: 'all' | 'priority' | 'high_value' | 'delayed'}, cursor?: string, o: Sig = {}) => op('GET /v1/wms/fulfilment/ops/orders').page<OpsOrderRow, OpsOrdersMeta>({query: {...q(f), cursor, limit: 10}, signal: o.signal}),
  /** One warehouse only (warehouseId required). */
  operators: (f: {warehouseId: string; onShift?: boolean; q?: string}, o: Sig = {}) => op('GET /v1/wms/fulfilment/operators').call<Operator[]>({query: q(f), signal: o.signal}),

  receivingOverview: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/receiving/overview').call<ReceivingOverview>({query: {warehouseId}, signal: o.signal}),
  gateSummary: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/summary').call<GateSummary>({query: {warehouseId}, signal: o.signal}),
  labelQueueKpis: (f: Wh, o: Sig = {}) => op('GET /v1/wms/labels/queue/kpis').call<LabelQueueKpis>({query: q(f), signal: o.signal}),
  putawaySummary: (f: Wh, o: Sig = {}) => op('GET /v1/wms/putaway/tasks/summary').call<PutawaySummary>({query: q(f), signal: o.signal}),
  gateShipments: (f: {warehouseId: string; tab?: GateTab}, cursor?: string, o: Sig = {}) => op('GET /v1/wms/gate/shipments').page<GateShipmentRow>({query: {...q(f), cursor, limit: 20}, signal: o.signal}),
  gateShipmentCounts: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/shipments/counts').call<Record<string, number>>({query: {warehouseId}, signal: o.signal}),
};
