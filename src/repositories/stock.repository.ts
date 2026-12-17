/**
 * Module 03 Inventory — stock views (warehouse-service features/stock, D-57a · D-74 · D-78; Prompt 03A).
 * Reads need inventory.view in the warehouse. Panel paths only (/v1/wms/…). Every list sends warehouseId
 * when one is picked; numbered lists use page + meta.total, the others a cursor ("Load more").
 * Writes: thresholds (warehouse.configure). Batch / unit / quality / move writes live in
 * inventory-batch.repository; lifecycle, vendors and exceptions in ledger.repository.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

export type WhRef = {id: string; code: string | null; name: string | null; type?: string | null};
export type BinRef = {id: string; code: string | null};
export type OwnerType = 'SOR' | 'FARMX' | 'JIT';
export const OWNER_TYPES: OwnerType[] = ['FARMX', 'SOR', 'JIT'];
export const OWNER_LABEL: Record<OwnerType, string> = {FARMX: 'FarmX-owned', SOR: 'Vendor-owned (SOR)', JIT: 'Vendor-title (JIT)'};
export type StockStatus = 'RECEIVED' | 'QC_HOLD' | 'AVAILABLE' | 'RESERVED' | 'PICKED' | 'PACKED' | 'DISPATCHED' | 'DELIVERED' | 'QUARANTINED' | 'DAMAGED' | 'EXPIRED' | 'IN_TRANSIT' | 'RETURNED' | 'WRITTEN_OFF';
export const STOCK_STATUSES: StockStatus[] = ['AVAILABLE', 'QC_HOLD', 'RESERVED', 'PICKED', 'PACKED', 'QUARANTINED', 'DAMAGED', 'EXPIRED', 'RETURNED', 'RECEIVED', 'IN_TRANSIT', 'DISPATCHED', 'DELIVERED', 'WRITTEN_OFF'];
export type Quality = 'RELEASED' | 'PARTIALLY_HOLD' | 'ON_HOLD' | 'EMPTY';
export type Velocity = 'FAST' | 'MODERATE' | 'SLOW' | 'DEAD';
export const VELOCITIES: Velocity[] = ['FAST', 'MODERATE', 'SLOW', 'DEAD'];
export type Delta = {previous: number; changePct: number | null; basis: 'YESTERDAY'} | null;
export interface Totals {
  onHand: number;
  available: number;
  reserved: number;
  qcHold: number;
  damaged: number;
  quarantined: number;
  expired: number;
  returned: number;
  blocked: number;
  onHold: number;
  asOf?: string;
}

// ── Landing / overview ──
export type LandingKpis = {totalStock: number; available: number; reserved: number; onHold: number; unit: string; asOf: string};
export interface Segment {
  brandId?: string;
  rootCategoryId?: string | null;
  name: string;
  qty: number;
  skuCount: number;
  sharePct: number;
  locationSummary: string | null;
}
export interface ByCategory {
  total: number;
  activeSegments: number;
  segments: Segment[];
  others: {name: string; qty: number; sharePct: number; categories: number} | null;
  topMover: {variantId: string; name: string | null; packLabel: string | null; issuedUnits7d: number} | null;
  asOf: string;
}
type Share = {qty: number; pct: number};
export interface LandingMix {
  total: number;
  available: Share;
  reserved: Share;
  onHold: Share;
  readiness: {score: number; band: 'Optimal' | 'Watch' | 'Critical'; openUnits: number} | null;
  asOf: string;
}
export interface OverviewKpis extends Totals {
  nearExpiryBatches: number;
  daysOnHand: number | null;
  sorPct: number;
  outrightPct: number;
  traceabilityPct: number | null;
  delta: {onHand?: Delta; available?: Delta; qcHold?: Delta; nearExpiryBatches?: Delta} | null;
}
export interface WarehouseRow {
  warehouse: WhRef;
  onHand: number;
  available: number;
  reserved: number;
  sharePct: number;
  physical: number;
  accounting: number | null;
  inToday: number;
  outToday: number;
  utilizationPct: number | null;
}
export type WarehousesMeta = {totals: {inflow: number; outflow: number; net: number}; asOf: string};
export interface StatusMix {
  onHand: number;
  locationGroups: {racks: Share; qcQuarantine: Share; pickPackDispatch: Share};
  segments: {key: 'AVAILABLE' | 'RESERVED' | 'QC_HOLD' | 'BLOCKED'; label: string; qty: number}[];
  asOf: string;
}
export interface Ageing {
  totalUnits: number;
  buckets: {key: string; fromDays: number; toDays: number | null; units: number; skus: number; value: string; sharePct: number}[];
  ownerType: string | null;
  returnDue: {afterDays: number; basis: string; units: number; value: string} | null;
  asOf: string;
}
export interface CategoryMatrix {
  warehouses: WhRef[];
  rows: {rootCategoryId: string | null; name: string; cells: Record<string, number>; total: number; brand?: {id: string; name: string | null}}[];
  asOf: string;
}
export interface Trend {
  from: string;
  to: string;
  series: {day: string; inbound: number; outbound: number; onHand: number | null}[];
  totals: {inbound: number; outbound: number};
}
export interface TopMover {
  variant: {id: string; sku: string | null; name: string | null; imageUrl: string | null};
  warehouseId: string;
  issued: number;
  previous: number;
  changePct: number | null;
  onHand: number;
}

// ── Products ──
export interface ProductRow {
  variantId: string;
  sku: string;
  name: string;
  brandName: string | null;
  packLabel: string;
  imageUrl: string | null;
  physical: number;
  available: number;
  reserved: number;
  qcHold: number;
  blocked: number;
  reorderLevel: number;
  targetStock: number;
  warehouses: number;
  value: string;
  accounting: number;
  issued30d: number;
  velocityClass: Velocity | null;
  category: {id: string; name: string | null} | null;
  stockState: 'OUT' | 'LOW' | 'OK';
  daysOfCover: number | null;
  levelPct: number | null;
  primaryBin: {id: string; code: string | null; qty: number} | null;
  binCount: number;
}
export type ProductFilter = {q?: string; categoryId?: string; brandId?: string; vendorId?: string; warehouseId?: string; tab?: 'in' | 'low' | 'out'; sort?: 'name' | 'available' | 'onHand'; velocityClass?: Velocity; ownerType?: OwnerType};
export interface ProductsKpis {
  totalSkus: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  nonMoving: number;
  stockValue: {amount: string; basis: string; sellingPricedPct: number};
  health: {inStockPct: number; lowPct: number; outPct: number; nonMovingPct: number};
  asOf: string;
}
export interface SlowRow {
  variant: {variantId: string; sku: string | null; name: string | null; imageUrl: string | null};
  warehouseId: string;
  onHand: number;
  lastIssuedAt: string | null;
  daysSinceLastIssue: number | null;
  velocityClass: string | null;
}
export interface Alert {
  product: {variantId: string; sku: string; name: string};
  warehouse: WhRef;
  vendor: {id: string; code: string | null; name: string | null} | null;
  brand: string | null;
  available: number;
  minimum: number;
  target: number;
  inbound: number;
  levelPct: number | null;
  suggested: number;
  state: 'LOW' | 'OUT' | 'OK';
}
export type AlertKpis = {lowStock: number; lowStockLabel: string; outOfStock: number; outOfStockLabel: string; suggestedRestock: number; suggestedLabel: string; asOf: string};

// ── Records ──
export interface RecordRow {
  positionId: string;
  product: {variantId: string; sku: string; name: string; packLabel: string; imageUrl: string | null};
  brand: string | null;
  vendor: {id: string; code: string | null; name: string | null} | null;
  warehouse: WhRef;
  batch: {id: string; batchNo: string; mfgDate: string | null; isOpening: boolean};
  bin: BinRef | null;
  onHand: number;
  available: number;
  reserved: number;
  qcHold: number;
  quarantined: number;
  damaged: number;
  expiryDate: string | null;
  receivedAt: string;
  ownerType: OwnerType;
  ownership: string;
  levelStatus: 'OUT' | 'LOW' | 'IN' | null;
  velocityClass: Velocity | null;
  lastCountedAt: string | null;
  qcStatus: Quality;
  grnNo: string | null;
  reviewFields: string[];
}
export type RecordFilter = {
  q?: string;
  brandId?: string;
  categoryId?: string;
  vendorId?: string;
  zoneId?: string;
  velocityClass?: Velocity;
  batchNo?: string;
  binCode?: string;
  expiry?: 'expired' | '30d' | '90d' | 'later' | 'unknown';
  status?: StockStatus;
  dateType?: 'receipt' | 'expiry' | 'mfg';
  from?: string;
  to?: string;
  warehouseId?: string;
  ownerType?: OwnerType;
  sort?: 'expiry' | 'available' | 'onHand' | 'received';
};
export type FilterField = 'brand' | 'category' | 'vendor' | 'batch' | 'bin';
export type Option = {id: string; name: string | null; code?: string};

// ── Product detail ──
export interface ProductHeader {
  variantId: string;
  productId: string;
  sku: string;
  name: string;
  variantName: string;
  packLabel: string;
  imageUrl: string | null;
  brand: {id: string; name: string | null};
  category: {id: string; name: string | null};
  vendor: {id: string; code: string; name: string} | null;
  ownershipModel: OwnerType | null;
  temperatureClass: string;
  weightGrams: number | null;
  shelfLifeMonths: number | null;
  isActive: boolean;
}
export type ProductWarehouse = {warehouse: WhRef; onHand: number; available: number; reserved: number; qcHold: number; blocked: number};
export interface ProductBatch {
  batchId: string;
  batchNo: string;
  isOpening: boolean;
  warehouse: WhRef;
  mfgDate: string | null;
  expiryDate: string | null;
  bin: BinRef | null;
  bins: {id: string; code: string | null; qty: number}[];
  quality: {status: Quality; label: string};
  onHand: number;
  available: number;
  reserved: number;
}
export type Availability = {available: number; reserved: number; qcHold: number; damagedQuarantined: number; expired: number; policy: {code: string; text: string}; asOf: string};
export interface UnitRow {
  qrCode: string;
  batchId: string;
  batchNo: string;
  variantId: string;
  warehouseId: string | null;
  bin: BinRef | null;
  status: StockStatus;
  statusLabel: string;
  seq: number;
  ownerType: string;
  lastEventAt: string;
}
export type CountRow = {countId: string; countNo: string; countType: string; warehouseId: string; countedAt: string; systemQty: number; countedQty: number; variance: number; countedBy: {id: string; name: string | null} | null};
export type Threshold = {warehouseId: string; variantId: string; safetyStock: number; reorderLevel: number; targetStock: number; version: number; updatedAt?: string};

// ── Ownership ──
export type OwnershipRow = {product: {variantId: string; sku: string; name: string}; vendor: {id: string; code: string; name: string} | null; warehouse: WhRef; ownerType: OwnerType; ownership: string; onHand: number; available: number; batchId: string | null};
type OwnerKpi = {label: string; onHand: number; pctOfTotal: number; value: string; vendorCount?: number};
export type OwnershipKpis = {SOR: OwnerKpi; FARMX: OwnerKpi; JIT: OwnerKpi; titlePending: {units: number; value: string}; ageingRisk: {units: number; value: string}; valueBasis: string; unit: string; note: string; asOf: string};
export type OwnerVendor = {vendor: {id: string; code: string; name: string; gstin: string | null}; activeSkus: number; units: number; value: string; ageingOver60: number; returnDue: number | null; risk: 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE' | null; dueWithin30: number | null};
export type Lookups = Record<'adjustmentReasons' | 'qualityReviewReasons' | 'relabelReasons' | 'varianceResolutions' | 'movementTypes' | 'qualityStatuses' | 'ownership', {code: string; label: string}[]>;

// ── Reservations (W4.05; routes under Order fulfilment) ──
export type ResTab = 'active' | 'picked' | 'released';
export interface Reservation {
  allocationId: string;
  shipmentId: string;
  shipmentNo: string;
  orderId: string;
  orderNo: string;
  customer: string | null;
  warehouseId: string;
  warehouse: {id: string; name: string | null};
  variantId: string;
  sku: string | null;
  productName: string | null;
  batch: {id: string; batchNo: string | null; expiryDate: string | null} | null;
  bin: BinRef | null;
  qty: number;
  pickedQty: number;
  status: string;
  heldOrder: boolean;
  isFefo: boolean;
  reservedAt: string;
  releasedAt: string | null;
  releaseReason: string | null;
  shipmentStatus: string;
}
export type NotAllocated = {shipmentId: string; shipmentNo: string; orderId: string; orderNo: string; warehouseId: string; variantId: string; sku: string | null; productName: string | null; qty: number; status: string; label: string};
export type ResMeta = {nextCursor?: string | null; page?: number; limit?: number; notAllocated?: NotAllocated[]};
export type ResKpis = {reservedPacks: number; allocatedPacks: number; pickedPacks: number; notAllocatedPacks: number; reservedBatches: number; releasePolicy: 'CONTROLLED' | 'AUTO'; asOf: string};
export interface ResDetail {
  id: string;
  shipmentId: string;
  lineNo: number;
  warehouseId: string;
  variantId: string;
  positionId: string;
  batchId: string;
  binId: string | null;
  qty: number;
  pickedQty: number;
  packScannedQty: number;
  status: string;
  isFefo: boolean;
  overrideReason: string | null;
  soft: boolean;
  createdAt: string;
  releasedAt: string | null;
  releaseReason: string | null;
  bin: {binCode: string; zoneCode: string; zoneName: string; rackCode: string; temperatureClass: string} | null;
  shipment: {id: string; shipmentNo: string; status: string; orderId: string; slaDueAt: string | null} | null;
}

const wh = (warehouseId?: string) => (warehouseId ? {warehouseId} : {});

export const stockRepository = {
  // Landing (W4.00) + overview (W4.01)
  landingKpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/landing/kpis').call<LandingKpis>({query: wh(warehouseId), signal: o.signal}),
  byCategory: (f: {warehouseId?: string; top?: number; groupBy?: 'category' | 'brand'}, o: Sig = {}) => op('GET /v1/wms/stock/landing/by-category').call<ByCategory>({query: q(f), signal: o.signal}),
  landingMix: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/landing/status-mix').call<LandingMix>({query: wh(warehouseId), signal: o.signal}),
  overviewKpis: (warehouseId?: string, o: Sig & {fresh?: boolean} = {}) => op('GET /v1/wms/stock/overview/kpis').call<OverviewKpis>({query: {...wh(warehouseId), ...(o.fresh ? {fresh: 1} : {})}, signal: o.signal}),
  overviewWarehouses: async (o: Sig = {}) => op('GET /v1/wms/stock/overview/warehouses').page<WarehouseRow, WarehousesMeta>({signal: o.signal}),
  overviewMix: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/overview/status-mix').call<StatusMix>({query: wh(warehouseId), signal: o.signal}),
  ageing: (warehouseId?: string, buckets = '30,60,90', o: Sig = {}) => op('GET /v1/wms/stock/ageing').call<Ageing>({query: {...wh(warehouseId), buckets}, signal: o.signal}),
  categoryMatrix: (groupBy: 'category' | 'brandCategory' = 'category', o: Sig = {}) => op('GET /v1/wms/stock/category-matrix').call<CategoryMatrix>({query: {groupBy}, signal: o.signal}),
  trend: (f: {warehouseId?: string; from?: string; to?: string; variantId?: string}, o: Sig = {}) => op('GET /v1/wms/dashboard/movement-trend').call<Trend>({query: q(f), signal: o.signal}),
  topMovers: async (warehouseId?: string, limit = 5, o: Sig = {}) => (await op('GET /v1/wms/dashboard/top-movers').call<{days: number; items: TopMover[]}>({query: {...wh(warehouseId), limit}, signal: o.signal})).items,
  slowMoving: (warehouseId?: string, limit = 5, days = 60, o: Sig = {}) => op('GET /v1/wms/stock/slow-moving').call<SlowRow[]>({query: {...wh(warehouseId), limit, days}, signal: o.signal}),
  alerts: (f: {type?: 'all' | 'low' | 'out'; warehouseId?: string; q?: string}, page: number, limit: number, o: Sig = {}): Promise<Page<Alert>> => op('GET /v1/wms/stock/alerts').page<Alert>({query: {...q(f), page, limit}, signal: o.signal}),
  alertKpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/alerts/kpis').call<AlertKpis>({query: wh(warehouseId), signal: o.signal}),
  alertCount: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/alerts/count').call<{count: number; low: number; out: number}>({query: wh(warehouseId), signal: o.signal}),
  lookups: (o: Sig = {}) => op('GET /v1/wms/stock/lookups').call<Lookups>({signal: o.signal}),

  // Records (W4.02) — numbered with total
  records: (f: RecordFilter, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/stock/records').page<RecordRow>({query: {...q(f), page, limit}, signal: o.signal}),
  recordsCsv: (f: RecordFilter) => op('GET /v1/wms/stock/records/export.csv').file({query: q(f)}),
  options: (field: FilterField, text?: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/filter-options').call<Option[]>({query: q({field, q: text, warehouseId}), signal: o.signal}),

  // Products (03.49) — cursor or page, no total
  products: (f: ProductFilter, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/stock/products').page<ProductRow>({query: {...q(f), page, limit}, signal: o.signal}),
  productsCsv: (f: ProductFilter) => op('GET /v1/wms/stock/products/export.csv').file({query: q(f)}),
  productsKpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/products/kpis').call<ProductsKpis>({query: wh(warehouseId), signal: o.signal}),
  search: async (text: string, warehouseId?: string, o: Sig = {}) => (await op('GET /v1/wms/stock/products/search').page<ProductRow>({query: q({q: text, warehouseId, limit: 10}), signal: o.signal})).items,

  // Product detail (W4.03)
  product: (variantId: string, o: Sig = {}) => op('GET /v1/wms/stock/products/{variantId}').call<ProductHeader>({params: {variantId}, signal: o.signal}),
  productKpis: (variantId: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/products/{variantId}/kpis').call<Totals & {unposted?: number; value?: string}>({params: {variantId}, query: wh(warehouseId), signal: o.signal}),
  productWarehouses: (variantId: string, o: Sig = {}) => op('GET /v1/wms/stock/products/{variantId}/warehouses').call<ProductWarehouse[]>({params: {variantId}, signal: o.signal}),
  productBatches: (variantId: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/products/{variantId}/batches').call<ProductBatch[]>({params: {variantId}, query: wh(warehouseId), signal: o.signal}),
  availability: (variantId: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/products/{variantId}/availability').call<Availability>({params: {variantId}, query: wh(warehouseId), signal: o.signal}),
  productUnits: (variantId: string, f: {warehouseId?: string; batchId?: string; status?: string}, cursor?: string, o: Sig = {}) =>
    op('GET /v1/wms/stock/products/{variantId}/units').page<UnitRow>({params: {variantId}, query: {...q(f), cursor, limit: 20}, signal: o.signal}),
  counts: (variantId: string, warehouseId?: string, limit = 20, o: Sig = {}) => op('GET /v1/wms/stock/products/{variantId}/counts').call<CountRow[]>({params: {variantId}, query: {...wh(warehouseId), limit}, signal: o.signal}),
  threshold: (warehouseId: string, variantId: string, o: Sig = {}) => op('GET /v1/wms/stock/thresholds/{warehouseId}/{variantId}').call<Threshold>({params: {warehouseId, variantId}, signal: o.signal}),
  /** Last write wins (the route takes no version). warehouse.configure. */
  setThreshold: (warehouseId: string, variantId: string, body: {safetyStock: number; reorderLevel: number; targetStock: number}, idempotencyKey: string) =>
    op('PUT /v1/wms/stock/thresholds/{warehouseId}/{variantId}').call<Threshold[]>({params: {warehouseId, variantId}, body, idempotencyKey}),

  // Ownership (W4.10)
  ownership: (f: {model?: OwnerType; vendorId?: string; q?: string; warehouseId?: string}, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/stock/ownership').page<OwnershipRow>({query: {...q(f), page, limit}, signal: o.signal}),
  ownershipKpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/ownership/kpis').call<OwnershipKpis>({query: wh(warehouseId), signal: o.signal}),
  ownershipAgeing: (warehouseId?: string, owner: OwnerType = 'SOR', o: Sig = {}) => op('GET /v1/wms/stock/ownership/ageing').call<Ageing>({query: {...wh(warehouseId), owner, buckets: '30,60,90'}, signal: o.signal}),
  ownershipVendors: (f: {warehouseId?: string; owner?: OwnerType; q?: string}, cursor?: string, o: Sig = {}) => op('GET /v1/wms/stock/ownership/vendors').page<OwnerVendor>({query: {...q(f), cursor, limit: 20}, signal: o.signal}),

  // Reservations (W4.05) — needs fulfilment.view for the detail
  reservations: (f: {tab: ResTab; warehouseId?: string; q?: string}, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/stock/reservations').page<Reservation, ResMeta>({query: {...q(f), page, limit}, signal: o.signal}),
  reservationKpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/reservations/kpis').call<ResKpis>({query: wh(warehouseId), signal: o.signal}),
  reservation: (allocationId: string, o: Sig = {}) => op('GET /v1/wms/stock/reservations/{allocationId}').call<ResDetail>({params: {allocationId}, signal: o.signal}),
};

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
/** Old links pass a SKU; resolve it to a variantId through the product search. */
export async function resolveVariant(idOrSku: string, o: Sig = {}): Promise<string | null> {
  if (isUuid(idOrSku)) return idOrSku;
  const rows = await stockRepository.search(idOrSku, undefined, o);
  return (rows.find(r => r.sku.toLowerCase() === idOrSku.toLowerCase()) ?? rows[0])?.variantId ?? null;
}
