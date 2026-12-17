/**
 * Gate module (PROMPT 02A) · vendor ASN and PO matching (W5.12 / W5.12a / W5.02 / D-74 / D-78).
 * Shapes follow warehouse-service gate.asn.service.ts `view()` / `timeline()`, gate.docs.ts `doc`,
 * gate.shipments.service.ts `purchaseOrders()` / `previewDocument()`.
 * Guards: reads gate.view · record / match / convert / link / documents / reminders / correction gate.operate ·
 * hold / release gate.approve. Every write sends an Idempotency-Key. Vendor delivery of reminders, document
 * requests and corrections is Future (`delivery: 'NOT_AVAILABLE'`): the panel says "Recorded — not sent to the vendor yet".
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';
import {uploadFile} from '@/api/upload';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

/** Shown after every vendor-facing write (the vendor channel is NOT_AVAILABLE). */
export const NOT_SENT = 'Recorded — not sent to the vendor yet';

// ── ASN ──
export const ASN_TABS = [
  {value: 'ALL', label: 'All'},
  {value: 'ASN_SUBMITTED', label: 'ASN submitted'},
  {value: 'UNDER_VERIFICATION', label: 'Under verification'},
  {value: 'VERIFIED', label: 'Verified'},
  {value: 'EXPECTED', label: 'Expected'},
  {value: 'ON_HOLD', label: 'On hold'},
] as const;
export type AsnTab = (typeof ASN_TABS)[number]['value'];
export type AsnStatus = 'RECEIVED' | 'PENDING' | 'MATCHED' | 'UNMATCHED' | 'PARTIALLY_CONVERTED' | 'CONVERTED' | 'CANCELLED';
export type AsnAction = 'REVIEW' | 'MATCH_PO' | 'SHIPMENT' | 'VIEW';
export type DocumentState = 'DOCS_PENDING' | 'LR_PENDING' | 'IN_TRANSIT' | 'READY';

/** gate.rules.ts ASN_HOLD_REASONS (also in GET gate/lookups `asnHoldReasons`). */
export const ASN_HOLD_REASONS = [
  {value: 'DOCUMENTS_MISSING', label: 'Documents missing'},
  {value: 'PO_MISMATCH', label: 'Purchase order mismatch'},
  {value: 'QUANTITY_MISMATCH', label: 'Quantity mismatch'},
  {value: 'QUALITY_CONCERN', label: 'Quality concern'},
  {value: 'VENDOR_COMPLIANCE', label: 'Vendor compliance issue'},
  {value: 'OTHER', label: 'Other'},
] as const;
export type AsnHoldReason = (typeof ASN_HOLD_REASONS)[number]['value'];

/** gate.validation.ts asnCorrectionSchema `fields`. */
export const CORRECTION_FIELDS = [
  {value: 'VEHICLE', label: 'Vehicle'},
  {value: 'QUANTITY', label: 'Quantity'},
  {value: 'PO_REFERENCE', label: 'PO reference'},
  {value: 'ETA', label: 'ETA'},
  {value: 'CARRIER', label: 'Carrier'},
  {value: 'DOCUMENTS', label: 'Documents'},
  {value: 'OTHER', label: 'Other'},
] as const;
export type CorrectionField = (typeof CORRECTION_FIELDS)[number]['value'];

/** gate.validation.ts DOC_TYPES. */
export const DOC_TYPES = [
  {value: 'LR_RECEIPT', label: 'LR receipt (3PL)'},
  {value: 'DELIVERY_CHALLAN', label: 'Delivery challan'},
  {value: 'INVOICE', label: 'Invoice'},
  {value: 'PURCHASE_ORDER', label: 'PO / Proforma'},
  {value: 'EWAY_BILL', label: 'E-way bill'},
  {value: 'BATCH_COA', label: 'COA / Batch certificate'},
  {value: 'RC_BOOK', label: 'RC book'},
  {value: 'PERMIT', label: 'Permit'},
  {value: 'INSURANCE', label: 'Insurance'},
  {value: 'DRIVER_LICENCE', label: 'Driver licence'},
  {value: 'OTHER', label: 'Other'},
] as const;
export type DocType = (typeof DOC_TYPES)[number]['value'];

/** gate.validation.ts VEHICLE_TYPE. */
export const TRANSPORT_TYPES = ['MINI_TRUCK', 'LCV', 'TRUCK', 'HEAVY_TRUCK', 'MULTI_AXLE', 'REEFER', 'TRACTOR_TRAILER', 'OTHER'] as const;
export type TransportType = (typeof TRANSPORT_TYPES)[number];

export interface AsnLine {
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  packLabel: string | null;
  qty: number;
  convertedQty: number;
  remainingQty: number;
  declaredNetKg: number | null;
  uom: string | null;
  ownerType: 'FARMX' | 'SOR' | 'JIT' | null;
  ownerLabel: string | null;
  consignmentNo: string | null;
  description: string | null;
}
export interface MatchIssue {
  code: 'VENDOR_MISMATCH' | 'SKU_NOT_ON_PO' | 'OVER_PO_QTY' | 'PO_NOT_OPEN' | 'NO_PO';
  message: string;
  variantId?: string;
}
export interface Asn {
  id: string;
  asnRef: string;
  warehouseId: string;
  vendor: {id: string; name: string | null};
  restockRequestId: string | null;
  poRef: string | null;
  vehicleRegNo: string | null;
  vehicleDisplay: string | null;
  etaAt: string;
  arrivalWindow: string;
  expectedUnits: number;
  convertedUnits: number;
  declaredNetKg: number | null;
  dockBookingId: string | null;
  status: AsnStatus;
  statusLabel: string;
  action: AsnAction;
  verified: boolean;
  documentState: DocumentState;
  documentStateLabel: string;
  hold: {active: boolean; reason: string | null; reasonLabel: string | null; note: string | null; at: string | null; by: string | null};
  reminder: {lastAt: string | null; count: number; delivery: 'NOT_AVAILABLE'};
  correction: {requestedAt: string; note: string | null} | null;
  source: string;
  notes: string | null;
  expectedUnitsLabel: string;
  arrivalLabel: string;
  dock: {bookingId: string | null; code: string | null; slot: string | null};
  transportType: string | null;
  carrierName: string | null;
  is3pl: boolean;
  driverName: string | null;
  driverMobileMasked: string | null;
  sourceLocation: string | null;
  destination: {warehouseId: string};
  submittedBy: string | null;
  submittedAt: string;
  awaitingDocuments: boolean;
  matchIssues: MatchIssue[];
  matchBanner: {tone: 'success' | 'danger' | 'warning'; title: string; text: string};
  lines: AsnLine[];
  version: number;
  createdAt: string;
}
export interface AsnSummary {
  date: string;
  received: {value: number; caption: string};
  matched: {value: number; caption: string};
  verified: {value: number; caption: string};
  unmatched: {value: number; caption: string};
  converted: {value: number; caption: string};
}
/** N04 consignment timeline: oldest first; `by` null = vendor / system. */
export interface AsnTimeline {
  asnId: string;
  asnRef: string;
  items: {id: string; type: string; label: string; at: string; by: {id: string; name: string | null} | null; note: string | null}[];
  next: {label: string; deepLink: string} | null;
}
export interface GateDocument {
  id: string;
  docType: string;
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
export interface DocumentPreview extends GateDocument {
  shipmentNo: string;
  url: string | null;
  urlExpiresInSeconds: number | null;
  statusText: string;
}
export interface PurchaseOrder {
  id: string;
  requestNo: string;
  poNo: string | null;
  status: string;
  remainingQty: number;
  vendor: {id: string; code: string | null; name: string | null} | null;
  requiredBy: string;
  lines: {variantId: string; sku: string | null; name: string | null; packLabel: string | null; approvedQty: number; receivedQty: number; openOnGate: number; remainingQty: number}[];
}
/** The parts of GateShipment (gate.docs.ts `shipment`) this group reads. */
export interface ShipmentRef {
  id: string;
  shipmentNo: string;
  poRef: string | null;
  vendor: {id: string; name: string | null} | null;
  vehicleDisplay: string | null;
  etaAt: string;
  stageLabel: string;
  asnId?: string | null;
}
export interface ConvertResult {
  asn: Asn;
  shipment: ShipmentRef;
}
export interface PoReminder {
  restockRequestId: string;
  poNo: string;
  vendorId: string | null;
  channel: string;
  sentAt: string;
  delivery: 'NOT_AVAILABLE';
}

export type AsnFilter = {warehouseId: string; tab?: AsnTab; q?: string; from?: string; to?: string; page?: number; limit?: number};
export type AsnInput = {
  warehouseId: string;
  vendorId: string;
  vendorAsnRef: string;
  restockRequestId?: string | null;
  vehicleRegNo?: string | null;
  etaAt: string;
  declaredNetKg?: number | null;
  notes?: string | null;
  transportType?: TransportType | null;
  carrierName?: string | null;
  is3pl?: boolean;
  driverName?: string | null;
  driverMobile?: string | null;
  sourceLocation?: string | null;
  lines: {variantId: string; qty: number; uom?: string | null}[];
};
export type ConvertInput = {
  lines?: {lineNo: number; qty: number}[];
  vehicleRegNo?: string | null;
  transportType?: TransportType;
  etaAt?: string;
  plannedDriverName?: string | null;
  plannedDriverMobile?: string | null;
};
export type AttachDocInput = {docType: DocType; receipt?: string | null; refNo?: string | null; validUntil?: string | null; note?: string | null};

export const gateAsnRepository = {
  list: (f: AsnFilter, o: Sig = {}): Promise<Page<Asn>> => op('GET /v1/wms/gate/asns').page<Asn>({query: q({...f, tab: f.tab === 'ALL' ? undefined : f.tab}), signal: o.signal}),
  summary: (warehouseId: string, date?: string, o: Sig = {}) => op('GET /v1/wms/gate/asns/summary').call<AsnSummary>({query: q({warehouseId, date}), signal: o.signal}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/asns/{id}').call<Asn>({params: {id}, signal: o.signal}),
  timeline: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/asns/{id}/timeline').call<AsnTimeline>({params: {id}, signal: o.signal}),
  documents: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/asns/{id}/documents').call<GateDocument[]>({params: {id}, signal: o.signal}),
  preview: (docId: string, o: Sig = {}) => op('GET /v1/wms/gate/documents/{docId}/preview').call<DocumentPreview>({params: {docId}, signal: o.signal}),
  /** Consignment page fallback: an inbound shipment id (its `asnId` leads to the ASN timeline). */
  shipment: (id: string, o: Sig = {}) => op('GET /v1/wms/gate/shipments/{id}').call<ShipmentRef>({params: {id}, signal: o.signal}),
  /** Open shipments for "Link to shipment" (search by number / vehicle). */
  shipments: (f: {warehouseId: string; q?: string}, o: Sig = {}) => op('GET /v1/wms/gate/shipments').page<ShipmentRef>({query: q({...f, tab: 'expected', limit: 20}), signal: o.signal}),
  purchaseOrders: (f: {warehouseId: string; vendorId?: string; q?: string; limit?: number}, o: Sig = {}) =>
    op('GET /v1/wms/gate/purchase-orders').call<PurchaseOrder[]>({query: q({...f, limit: f.limit ?? 50}), signal: o.signal}),

  create: (body: AsnInput, idempotencyKey: string) => op('POST /v1/wms/gate/asns').call<Asn>({body: q(body), idempotencyKey}),
  match: (id: string, restockRequestId: string, idempotencyKey: string) => op('POST /v1/wms/gate/asns/{id}/match').call<Asn>({params: {id}, body: {restockRequestId}, idempotencyKey}),
  convert: (id: string, body: ConvertInput, idempotencyKey: string) => op('POST /v1/wms/gate/asns/{id}/convert').call<ConvertResult>({params: {id}, body: q(body), idempotencyKey}),
  linkShipment: (id: string, shipmentId: string, idempotencyKey: string) => op('POST /v1/wms/gate/asns/{id}/link-shipment').call<Asn>({params: {id}, body: {shipmentId}, idempotencyKey}),
  attachDocument: (id: string, body: AttachDocInput, idempotencyKey: string) => op('POST /v1/wms/gate/asns/{id}/documents').call<GateDocument>({params: {id}, body: q(body), idempotencyKey}),
  requestDocument: (id: string, body: {docType: DocType; note?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/gate/asns/{id}/request-document').call<Asn>({params: {id}, body: q(body), idempotencyKey}),
  /** N30 · at most one per 30 minutes (409 REMINDER_TOO_SOON). */
  remind: (id: string, message: string | null, idempotencyKey: string) => op('POST /v1/wms/gate/asns/{id}/remind').call<Asn>({params: {id}, body: q({message}), idempotencyKey}),
  /** PO without an ASN yet · same 30-minute guard. */
  remindPurchaseOrder: (body: {warehouseId: string; restockRequestId: string; message?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/gate/purchase-orders/asn-reminder').call<PoReminder>({body: q(body), idempotencyKey}),
  /** N33 · blocks conversion until the ASN is matched again. */
  requestCorrection: (id: string, body: {note: string; fields?: CorrectionField[]}, idempotencyKey: string) =>
    op('POST /v1/wms/gate/asns/{id}/request-correction').call<Asn>({params: {id}, body, idempotencyKey}),
  /** N31 (gate.approve) · note required for OTHER. */
  hold: (id: string, body: {reasonCode: AsnHoldReason; note?: string | null}, idempotencyKey: string) => op('POST /v1/wms/gate/asns/{id}/hold').call<Asn>({params: {id}, body: q(body), idempotencyKey}),
  /** N32 (gate.approve). */
  releaseHold: (id: string, note: string | null, idempotencyKey: string) => op('POST /v1/wms/gate/asns/{id}/release-hold').call<Asn>({params: {id}, body: q({note}), idempotencyKey}),
};

/** Uploads a gate document scan (media-service, purpose gate_document) and returns its signed receipt. */
export async function uploadGateDocument(file: File): Promise<string> {
  const r = await uploadFile<{receipt?: string}>('/v1/upload', file, {query: {purpose: 'gate_document'}});
  if (!r.receipt) throw new Error('The upload returned no receipt');
  return r.receipt;
}

// ── display helpers ──
export const dash = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : String(v));
export const dateTime = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');
export const kg = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n.toLocaleString('en-IN')} kg`);
export const BANNER_TONE = {success: 'green', danger: 'red', warning: 'amber'} as const;
export function asnTone(a: Pick<Asn, 'status' | 'verified' | 'hold'>): 'green' | 'amber' | 'red' | 'grey' {
  if (a.hold.active) return 'red';
  if (a.verified || a.status === 'CONVERTED' || a.status === 'PARTIALLY_CONVERTED') return 'green';
  if (a.status === 'UNMATCHED') return 'red';
  if (a.status === 'CANCELLED') return 'grey';
  return 'amber';
}
export const ACTION_LABEL: Record<AsnAction, string> = {REVIEW: 'Review', MATCH_PO: 'Match PO', SHIPMENT: 'Shipment', VIEW: 'View'};
/** Statuses the backend accepts for match / convert (gate.asn.service.ts match() / convert()). */
export const canMatch = (a: Asn) => ['RECEIVED', 'PENDING', 'MATCHED', 'UNMATCHED'].includes(a.status);
export const canConvert = (a: Asn) => (a.status === 'MATCHED' || a.status === 'PARTIALLY_CONVERTED') && !a.hold.active && a.correction === null;
export const isOpen = (a: Asn) => a.status !== 'CANCELLED' && a.status !== 'CONVERTED';
