/**
 * PROMPT 02A gate: dashboard / queue, inbound overview, expected list, shipments and the shipment wizard.
 * Shapes from warehouse-service features/gate (gate.dashboard.service.ts, gate.shipments.service.ts,
 * gate.views.ts, gate.docs.ts, gate.validation.ts) and features/receiving (receiving.reports.ts overview).
 * Cached reads (summary, status-mix, entries/live, shipments/counts, receiving/overview) send If-None-Match
 * and keep the last body for a 304. Writes send an Idempotency-Key; shipment PATCH / add line send expectedVersion.
 */
import {op} from '@/api/op';
import type {Page, PageMeta, Query} from '@/api/types';
import {uploadFile} from '@/api/upload';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;

// ── ETag cache (304 → last body) ──
type CachedKey = 'GET /v1/wms/gate/summary' | 'GET /v1/wms/gate/status-mix' | 'GET /v1/wms/gate/entries/live' | 'GET /v1/wms/gate/shipments/counts' | 'GET /v1/wms/receiving/overview';
const etagCache = new Map<string, {etag: string; data: unknown}>();
async function cachedGet<T>(key: CachedKey, query: Query, signal?: AbortSignal): Promise<T> {
  const ck = `${key}?${JSON.stringify(query)}`;
  const hit = etagCache.get(ck);
  const r = await op(key).request<T>({query, etag: hit?.etag, signal});
  if (r.notModified) {
    if (hit) return hit.data as T;
    return (await op(key).request<T>({query, signal})).data;
  }
  if (r.etag) {
    if (etagCache.size > 60) etagCache.delete(etagCache.keys().next().value as string);
    etagCache.set(ck, {etag: r.etag, data: r.data});
  }
  return r.data;
}

// ── shared ──
export type Named = {id: string | null; code: string | null; name: string | null};
export type Tone = 'success' | 'danger' | 'info' | 'warning';

// ── dashboard ──
export interface GateSummary {
  date: string;
  cards: {
    totalWeighments: {value: number; caption: string; deltaPct?: number | null; delta?: {previous: number; changePct: number | null; basis: string}};
    completed: {value: number; caption: string; throughputPct?: number};
    activeWeighing: {value: number; caption: string; avgWaitMins?: number | null};
    held: {value: number; caption: string; breakdown?: {held: number; blocked: number; rejectedInside: number}};
  };
  emptyState: {todaysEntries: number; totalExit: number; inProgress: number; scheduledToday: number; empty: boolean};
  delayed: number;
  rejectedToday: number;
  scale: {lastWeighedAt: string | null; footer: string | null};
  generatedAt: string;
}
export interface StatusMix {
  date: string;
  total: number;
  completedPct: number;
  segments: {key: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING'; label: string; count: number; pct: number}[];
}
export interface GateActivityItem {
  id: string;
  type: string;
  label: string;
  tone: Tone;
  vehicleDisplay: string;
  entryNo: string | null;
  gateEntryId: string | null;
  shipmentId: string | null;
  at: string;
  tag: string | null;
}

export const LIVE_TABS = ['AT_GATE', 'WEIGHBRIDGE', 'BLOCKED', 'ON_HOLD', 'CLEARED'] as const;
export type LiveTab = (typeof LIVE_TABS)[number];
export interface LiveRow {
  asnRef: string | null;
  approvedAt: string | null;
  entryId: string;
  entryNo: string;
  vehicleDisplay: string;
  vehicleTypeLabel: string;
  driverName: string;
  shipmentNo: string | null;
  vendorName: string | null;
  poRef: string | null;
  bay: string | null;
  status: string;
  statusLabel: string;
  nextReading: 'GROSS' | 'TARE' | null;
  grossKg: number | null;
  reason: string | null;
  arrivedAt: string;
  waitMins: number;
}
export interface LiveBody {
  tab: LiveTab;
  counts: Record<LiveTab, number>;
  page: number;
  limit: number;
  total: number;
  items: LiveRow[];
}

export const SHIPMENT_TABS = ['all', 'expected', 'arrived', 'inProgress', 'blocked', 'completed', 'IN_TRANSIT', 'AT_DOCK', 'RECEIVING', 'RECEIVED'] as const;
export type ShipmentTab = (typeof SHIPMENT_TABS)[number];
export type ShipmentStage = 'EXPECTED' | 'ARRIVED' | 'WEIGHED_IN' | 'APPROVED' | 'UNLOADING' | 'UNLOADED' | 'WEIGHED_OUT' | 'PASS_OUT' | 'BLOCKED' | 'HELD' | 'REJECTED' | 'COMPLETED' | 'CANCELLED';
export interface ShipmentRow {
  id: string;
  shipmentNo: string;
  poRef: string | null;
  poNo?: string | null;
  vendor: Named;
  purpose: string;
  vehicleRegNo: string | null;
  vehicleDisplay: string | null;
  payloadLabel: string;
  totalUnits: number;
  etaAt: string;
  delayed: boolean;
  bay: {dockDoorId: string | null; code: string | null};
  stage: ShipmentStage;
  stageLabel: string;
  tab: ShipmentTab | null;
  activeEntryId: string | null;
  rebookingRequired: boolean;
  attemptNo: number;
  actions: {view: boolean; edit: boolean; delete: boolean};
}
export type ShipmentCounts = Record<Exclude<ShipmentTab, 'all'> | 'all', number>;
export type ShipmentFilter = {statuses?: string; q?: string; bayId?: string; from?: string; to?: string; tab?: ShipmentTab};

export interface ShipmentLine {
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  packLabel: string | null;
  expectedQty: number;
  unitWeightKg: number | null;
  declaredNetKg: number | null;
  declaredNetMt: string | null;
}
export interface Manifest {
  lines: ShipmentLine[];
  totals: {lineCount: number; totalUnits: number; estimatedWeightKg: number | null; estimatedWeightMt: string | null; weightComplete: boolean};
}
export interface Shipment extends ShipmentRow, Manifest {
  purposeLabel: string;
  restockRequestId: string | null;
  restockRequestNo: string | null;
  vendorPoNo: string | null;
  transferId: string | null;
  asnId: string | null;
  sourceLocation: string | null;
  transportType: string;
  transportTypeLabel: string;
  plannedVehicleRegNo: string | null;
  plannedDriver: {name: string | null; mobile: string | null};
  etaWithinMins: number | null;
  dockBookingId: string | null;
  invoiceNetKg: number | null;
  invoiceGrossKg: number | null;
  palletCount: number | null;
  notes: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  poNo: string | null;
  warehouse: {id: string; name: string | null};
  tareOnRecord: {kg: number; at: string | null; entryNo: string} | null;
  docsReady: {verified: number; total: number};
  stageHint: string;
}
export interface ShipmentLines extends Manifest {
  shipmentId: string;
  shipmentNo: string;
}

// ── wizard ──
export const VEHICLE_TYPES = ['MINI_TRUCK', 'LCV', 'TRUCK', 'HEAVY_TRUCK', 'MULTI_AXLE', 'REEFER', 'TRACTOR_TRAILER', 'OTHER'] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];
export const PURPOSES = ['INBOUND_CONSIGNMENT', 'STOCK_TRANSFER', 'CUSTOMER_RETURN', 'OTHER', 'DISPATCH_TRIP'] as const;
export type Purpose = (typeof PURPOSES)[number];
export const DOC_TYPES = ['PURCHASE_ORDER', 'DELIVERY_CHALLAN', 'INVOICE', 'EWAY_BILL', 'RC_BOOK', 'PERMIT', 'INSURANCE', 'DRIVER_LICENCE', 'OTHER', 'BATCH_COA', 'LR_RECEIPT'] as const;
export type DocType = (typeof DOC_TYPES)[number];

export type Option = {value: string; label: string};
export interface GateLookups {
  vehicleTypes: Option[];
  purposes: Option[];
  docTypes: (Option & {group: 'VEHICLE' | 'SHIPMENT'})[];
  requiredDocs: Partial<Record<Purpose, DocType[]>>;
  slotMinutes: number;
  upload: {purpose: string; maxBytes: number; types: string[]};
  [k: string]: unknown;
}
export interface GateBay {
  id: string;
  code: string;
  name: string | null;
  type: string | null;
  vehicleClass: string | null;
  equipment: unknown;
  status: 'AVAILABLE' | 'BUSY';
  currentRef: string | null;
}
export interface GateScale {
  id: string;
  code: string;
  name: string;
  maxCapacityKg: number;
  divisionKg: number;
  captureMethod: 'MANUAL' | 'DEVICE';
  captureMethodLabel: string;
  calibratedAt: string | null;
  calibrationValidUntil: string | null;
  calibration: 'VALID' | 'EXPIRED';
  status: string;
  connection: 'NOT_AVAILABLE' | 'UNKNOWN';
  lastWeighedAt: string | null;
  version: number;
}
export interface GateProduct {
  variantId: string;
  sku: string | null;
  name: string | null;
  variantName: string | null;
  brandName: string | null;
  packLabel: string | null;
  unitWeightKg: number | null;
  imageUrl: string | null;
}
export interface GatePurchaseOrder {
  id: string;
  requestNo: string;
  poNo: string | null;
  status: string;
  remainingQty: number;
  vendor: Named | null;
  requiredBy: string;
  lines: {variantId: string; sku: string | null; name: string | null; packLabel: string | null; approvedQty: number; receivedQty: number; openOnGate: number; remainingQty: number}[];
}
export type LineInput = {variantId: string; expectedQty: number};
export type DocInput = {docType: DocType; receipt?: string | null; refNo?: string | null; validUntil?: string | null; note?: string | null};
export interface ShipmentFields {
  purpose?: Purpose;
  vendorId?: string | null;
  restockRequestId?: string | null;
  vendorPoNo?: string | null;
  transferId?: string | null;
  sourceLocation?: string | null;
  transportType?: VehicleType;
  etaAt?: string;
  plannedVehicleRegNo?: string | null;
  plannedDriverName?: string | null;
  plannedDriverMobile?: string | null;
  dockDoorId?: string | null;
  invoiceNetKg?: number | null;
  invoiceGrossKg?: number | null;
  palletCount?: number | null;
  notes?: string | null;
}
export type ShipmentInput = ShipmentFields & {warehouseId: string; transportType: VehicleType; etaAt: string; lines: LineInput[]; documents?: DocInput[]};
export interface ShipmentPreview {
  valid: boolean;
  issues: {step: 'BASIC' | 'ITEMS' | 'REVIEW'; path: string; message: string}[];
  vendor: Named | null;
  lines: {lineNo: number; variantId: string; sku: string | null; name: string | null; packLabel: string | null; expectedQty: number; unitWeightGrams: number | null; declaredNetKg: number | null}[];
  totals: {totalUnits: number; estimatedWeightKg: number | null; estimatedWeightMt: string | null; payloadLabel: string};
  expectedLoad: unknown;
  poRemaining: {variantId: string; approved: number; received: number; openOnGate: number; remaining: number}[] | null;
  suggestedBay: {dockDoorId: string; code: string; name: string | null; slotStart: string; slotEnd: string} | null;
  documents: {required: DocType[]; attached: number; requiredCount: number; label: string; missing: DocType[]; checklist: unknown};
}
export interface GateDocument {
  id: string;
  docType: DocType;
  group: 'VEHICLE' | 'SHIPMENT';
  label: string;
  refNo: string | null;
  validUntil: string | null;
  fileName: string | null;
  sizeBytes: number | null;
  sizeLabel: string | null;
  contentType: string | null;
  hasFile: boolean;
  mediaPurged: boolean;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXEMPTED';
  required: boolean;
  expired: boolean;
  carriedForward: boolean;
  note: string | null;
  uploadedAt: string;
  verifiedAt: string | null;
  verifiedBy: string | null;
  action: 'VERIFY' | 'PREVIEW';
  version: number;
}
/** media-service POST /v1/upload (private purpose): only the receipt is sent on. */
export interface UploadReceipt {
  receipt: string;
  receiptExpiresAt: string;
  fileName: string | null;
  size?: number;
  [k: string]: unknown;
}

// ── appointments (read-only list for the Dock tab) ──
export interface GateAppointment {
  id: string;
  vehicleRegNo: string | null;
  vehicleDisplay: string | null;
  asnRef: string | null;
  skuCount: number | null;
  units: number | null;
  unloadMinutes: number;
  storageClass: string | null;
  priority: string;
  time: string;
  plannedStart: string;
  plannedEnd: string;
  vendor: Named | null;
  ref: string;
  inboundShipmentId: string | null;
  asnId: string | null;
  dock: {id: string; code: string};
  status: 'CONFIRMED' | 'EXPECTED' | 'DELAYED' | 'IN_USE' | 'DONE' | 'CANCELLED';
  statusLabel: string;
  action: 'RESCHEDULE' | 'VIEW';
}

// ── entries without goods receipt (subset of the entry view) ──
export interface NoReceiptEntry {
  id: string;
  entryNo: string;
  shipmentId: string;
  shipmentNo: string;
  vehicleDisplay: string;
  status: string;
  statusLabel: string;
  arrivedAt: string;
  origin: {vendorId: string | null; vendorName: string | null; location: string | null} | null;
  receiving: {rcvNo: string | null; handoverAt: string | null; unloadedAt: string | null; noReceipt: boolean; noReceiptReason: string | null};
}

// ── receiving overview (inventory.view) ──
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
  queue: {id: string; rcvNo: string; vendorName: string | null; vehicleRegNo: string | null; poNo: string | null; status: string; statusLabel: string; ageMins: number}[];
  progressMix: {status: string; label: string; count: number}[];
  period: {from: string; to: string};
  received: {consignments: number; qty: number; delta: {previous: number; changePct: number | null; basis: string}};
  trend: {day: string; receivedQty: number; consignments: number}[];
  asOf: string;
}

export const gateShipmentsRepository = {
  // dashboard
  summary: (warehouseId: string, o: Sig = {}) => cachedGet<GateSummary>('GET /v1/wms/gate/summary', {warehouseId}, o.signal),
  statusMix: (warehouseId: string, date?: string, o: Sig = {}) => cachedGet<StatusMix>('GET /v1/wms/gate/status-mix', q({warehouseId, date}), o.signal),
  /** Keyset (Load more). */
  activity: (warehouseId: string, cursor?: string, limit = 10, o: Sig = {}): Promise<Page<GateActivityItem>> =>
    op('GET /v1/wms/gate/activity').page<GateActivityItem>({query: q({warehouseId, cursor, limit}), signal: o.signal}),
  /** Live register: numbered pages; counts of every tab in the body. */
  live: async (warehouseId: string, f: {tab: LiveTab; q?: string; page?: number; limit?: number}, o: Sig = {}): Promise<LiveBody & {meta: PageMeta}> => {
    const b = await cachedGet<LiveBody>('GET /v1/wms/gate/entries/live', q({warehouseId, ...f}), o.signal);
    return {...b, meta: {page: b.page, total: b.total, limit: b.limit}};
  },
  shipments: (warehouseId: string, f: ShipmentFilter, page: number, limit: number, o: Sig = {}): Promise<Page<ShipmentRow>> =>
    op('GET /v1/wms/gate/shipments').page<ShipmentRow>({query: q({warehouseId, ...f, page, limit}), signal: o.signal}),
  counts: (warehouseId: string, f: Omit<ShipmentFilter, 'tab'>, o: Sig = {}) => cachedGet<ShipmentCounts>('GET /v1/wms/gate/shipments/counts', q({warehouseId, ...f}), o.signal),
  /** Dock tab: read-only list of the day's appointments (writes belong to the appointments screen). */
  appointments: (warehouseId: string, date: string, page: number, limit: number, o: Sig = {}): Promise<Page<GateAppointment>> =>
    op('GET /v1/wms/gate/appointments').page<GateAppointment>({query: {warehouseId, date, page, limit}, signal: o.signal}),
  noReceipt: (warehouseId: string, limit = 10, o: Sig = {}) =>
    op('GET /v1/wms/gate/entries').call<NoReceiptEntry[]>({query: {warehouseId, flag: 'NO_RECEIPT', limit}, signal: o.signal}),
  receivingOverview: (warehouseId: string, o: Sig = {}) => cachedGet<ReceivingOverview>('GET /v1/wms/receiving/overview', {warehouseId}, o.signal),

  // lookups
  lookups: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/lookups').call<GateLookups>({query: {warehouseId}, signal: o.signal}),
  bays: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/bays').call<GateBay[]>({query: {warehouseId}, signal: o.signal}),
  scales: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/gate/scales').call<GateScale[]>({query: {warehouseId}, signal: o.signal}),
  /** q must be at least 2 characters (server rule). */
  products: (warehouseId: string, text: string, o: Sig = {}) => op('GET /v1/wms/gate/products').call<GateProduct[]>({query: {warehouseId, q: text, limit: 20}, signal: o.signal}),
  purchaseOrders: (warehouseId: string, f: {vendorId?: string; q?: string} = {}, o: Sig = {}) =>
    op('GET /v1/wms/gate/purchase-orders').call<GatePurchaseOrder[]>({query: q({warehouseId, ...f, limit: 20}), signal: o.signal}),

  // shipments
  preview: (body: ShipmentFields & {warehouseId: string; etaAt: string; lines: LineInput[]; documents?: DocInput[]}, o: Sig = {}) =>
    op('POST /v1/wms/gate/shipments/preview').call<ShipmentPreview>({body, signal: o.signal}),
  create: (body: ShipmentInput, idempotencyKey: string) => op('POST /v1/wms/gate/shipments').call<Shipment>({body, idempotencyKey}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/shipments/{id}').call<Shipment>({params: {id}, signal: o.signal}),
  update: (id: string, expectedVersion: number, body: ShipmentFields & {lines?: LineInput[]}, idempotencyKey: string) =>
    op('PATCH /v1/wms/gate/shipments/{id}').call<Shipment>({params: {id}, body: {...body, expectedVersion}, idempotencyKey}),
  cancel: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/gate/shipments/{id}/cancel').call<Shipment>({params: {id}, body: {reason}, idempotencyKey}),
  lines: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/shipments/{id}/lines').call<ShipmentLines>({params: {id}, signal: o.signal}),
  /** D13: one more product (same product adds to the qty). */
  addLine: (id: string, body: {variantId: string; expectedQty: number; reason: string}, expectedVersion: number, idempotencyKey: string) =>
    op('POST /v1/wms/gate/shipments/{id}/lines').call<Shipment>({params: {id}, body: {...body, expectedVersion}, idempotencyKey}),
  attachDocument: (id: string, body: DocInput, idempotencyKey: string) => op('POST /v1/wms/gate/shipments/{id}/documents').call<GateDocument>({params: {id}, body: q(body), idempotencyKey}),
  removeDocument: (id: string, docId: string, idempotencyKey: string) => op('DELETE /v1/wms/gate/shipments/{id}/documents/{docId}').call<null>({params: {id, docId}, idempotencyKey}),
  /** Upload a gate document file → signed receipt for attachDocument / create. */
  upload: (file: File) => uploadFile<UploadReceipt>('/v1/upload', file, {query: {purpose: 'gate_document'}}),
};

// ── display helpers ──
export const TONE_OF: Record<Tone, 'green' | 'red' | 'blue' | 'amber'> = {success: 'green', danger: 'red', info: 'blue', warning: 'amber'};
export const timeOf = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}) : '—');
export const dateTimeOf = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '—';
export const STAGE_TONE: Record<ShipmentStage, 'blue' | 'grey' | 'orange' | 'red' | 'amber' | 'green'> = {
  EXPECTED: 'blue',
  ARRIVED: 'grey',
  WEIGHED_IN: 'orange',
  APPROVED: 'orange',
  UNLOADING: 'orange',
  UNLOADED: 'orange',
  WEIGHED_OUT: 'orange',
  PASS_OUT: 'orange',
  BLOCKED: 'red',
  HELD: 'amber',
  REJECTED: 'red',
  COMPLETED: 'green',
  CANCELLED: 'grey',
};
/** Stages that still accept an added product (gate.shipments.service addLine). */
export const ADD_LINE_STAGES: readonly ShipmentStage[] = ['EXPECTED', 'ARRIVED', 'WEIGHED_IN', 'BLOCKED', 'HELD'];
