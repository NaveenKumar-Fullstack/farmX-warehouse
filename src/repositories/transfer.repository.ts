/**
 * Module 08 Warehouse Transfers (Prompt 08, D-77 W12 / W21.08). Transfer requests are restock requests of type
 * TRANSFER (raised by the destination, `inventory.restock_request`); the source dispatches (FEFO), packs and scans
 * out (`inventory.transfer`); the destination scans in, receives, completes and claims (`inventory.receive`).
 * Request approve / reject / send-back / close and claim approve / reject are admin-only (not called here).
 * Writes send an Idempotency-Key; version-checked writes send expectedVersion. Money from the server in paise.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;
export type Wh = {id: string; code: string | null; name: string | null};

/** ₹ from integer paise (display only). */
export const paise = (p: number | null | undefined) => (p === null || p === undefined ? '—' : `₹${(p / 100).toLocaleString('en-IN', {maximumFractionDigits: 2})}`);

// ── transfers ──
export const TRANSFER_STATUSES = ['PICKING', 'READY', 'IN_TRANSIT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'COMPLETED', 'CANCELLED'] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];
export const TRANSFER_TYPES = ['REFILL', 'MANUAL', 'RULE', 'ENGINE'] as const;
export interface TransferSummary {
  id: string;
  trNo: string;
  restockRequestId: string | null;
  source: Wh;
  destination: Wh;
  status: TransferStatus;
  statusLabel: string;
  origin: string;
  reason: string | null;
  tripId: string | null;
  createdAt: string;
  dispatchedAt: string | null;
  departedAt: string | null;
  etaAt: string | null;
  receivedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  units: number;
  scannedOutUnits: number;
  scannedInUnits: number;
  receivedUnits: number;
  claimedUnits: number;
  version: number;
}
export interface TransferRow extends TransferSummary {
  type: string;
  itemsCount: number;
  firstProduct: {variantId: string; sku: string | null; name: string | null; moreCount: number} | null;
}
export interface TransferLine {
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  batchId: string;
  batchNo: string | null;
  ownerType: string;
  vendorId: string | null;
  qty: number;
  receivedQty: number;
  scannedOutQty: number;
  scannedInQty: number;
  shortOutQty: number;
  claimedQty: number;
  openQty: number;
}
export interface Transfer extends TransferSummary {
  lines: TransferLine[];
  sorNote: string | null;
}
export type TransferFilter = {
  warehouseId?: string;
  direction?: 'in' | 'out';
  status?: TransferStatus;
  type?: string;
  q?: string;
  from?: string;
  to?: string;
};
export interface TransferKpis {
  from: string;
  to: string;
  total: number;
  completed: number;
  exceptions: number;
  delta: {previous: {total: number; completed: number; exceptions: number}; changePct: {total: number | null; completed: number | null}; basis: string} | null;
  pendingApproval: number;
  picking: number;
  readyToShip: number;
  inTransit: number;
  receivedToday: number;
  toComplete: number;
  openClaims: number;
  valueInTransitPaise: number;
}
export interface TransferAnalytics {
  from: string;
  to: string;
  trend: {month: string; inUnits: number; outUnits: number}[];
  byType: {type: string; count: number; pct: number}[];
  topProducts: {variantId: string; sku: string | null; name: string | null; units: number; pct: number}[];
  byWarehouse: {warehouse: Wh; inUnits: number; outUnits: number}[];
}
export interface TransferPreview {
  variantId: string;
  sku: string;
  name: string;
  source: {warehouseId: string; available: number; safetyStock: number; vendorOwnedUnits: number};
  destination: {warehouseId: string; available: number; inbound: number; reorderLevel: number | null; targetStock: number | null; suggestedQty: number; capacity: 'NOT_AVAILABLE' | number};
  sorNote: string | null;
}
export interface ScanResult {
  stage: 'OUT' | 'IN';
  code: string;
  lineNo: number;
  added: number;
  scanned: number;
  qty: number;
}
export interface Timeline {
  transfer: Transfer;
  milestones: {key: string; label: string; at: string | null}[];
  documents: {id: string; kind: 'DC' | 'STI'; docNo: string; status: 'ISSUED' | 'CANCELLED'; ewayRequired: boolean; ewayNo: string | null; issuedAt: string}[];
  claims: {id: string; claimNo: string; status: ClaimStatus; units: number}[];
  events: {id: string; action: string; actorUserId: string | null; at: string; reason: string | null}[];
}
export const PACKAGE_TYPES = ['BAG', 'BOX', 'PALLET', 'DRUM', 'CAN', 'CASK', 'TANK'] as const;
export type PackageInput = {packageType: (typeof PACKAGE_TYPES)[number]; shipperTag?: string | null; loggerSerial?: string | null; sealNo?: string | null; coolantCount?: number; tempMinC?: number | null; tempMaxC?: number | null};
export type ReceiveLine = {lineNo: number; receivedQty: number; damagedQty?: number; binId?: string | null};
export const LIABLE_PARTIES = ['CARRIER', 'SOURCE', 'DESTINATION'] as const;
export type LiableParty = (typeof LIABLE_PARTIES)[number];

// ── documents ──
export interface TransferDocument {
  id: string;
  transferId: string;
  kind: 'DC' | 'STI';
  kindLabel: string;
  docNo: string;
  sourceGstin: string;
  destGstin: string;
  treatment: 'SAME_GSTIN' | 'INTER_GSTIN';
  valuePaise: number;
  taxPaise: number;
  lines: Record<string, unknown>[];
  ewayRequired: boolean;
  ewayNo: string | null;
  status: 'ISSUED' | 'CANCELLED';
  issuedBy: string;
  issuedAt: string;
  cancelReason: string | null;
  cancelledAt: string | null;
  pdfPath: string;
}

// ── transfer requests (restock type TRANSFER) ──
export const REQUEST_STATUSES = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED', 'IN_TRANSIT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
export type Priority = (typeof PRIORITIES)[number];
export interface TransferRequestRow {
  id: string;
  requestNo: string;
  type: 'PROCUREMENT' | 'TRANSFER';
  typeLabel: string;
  destination: Wh;
  source: Wh | null;
  requiredBy: string | null;
  periodMonth: string | null;
  status: RequestStatus;
  statusLabel: string;
  priority: Priority;
  products: number;
  requestedPacks: number;
  createdAt: string;
}
export interface TransferRequest extends TransferRequestRow {
  notes: string | null;
  decisionNote: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  version: number;
  lines: {variantId: string; sku: string | null; name: string | null; available: number | null; suggestedQty: number | null; requestedQty: number; approvedQty: number | null; dispatchedQty: number | null; receivedQty: number | null; acceptedQty: number | null}[];
}
export type RequestInput = {
  destWarehouseId: string;
  sourceWarehouseId: string;
  requiredBy: string;
  priority?: Priority;
  notes?: string | null;
  lines: {variantId: string; requestedQty: number}[];
};

// ── claims ──
export const CLAIM_STATUSES = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];
export interface ClaimRow {
  id: string;
  claimNo: string;
  transferId: string;
  trNo: string | null;
  sourceWarehouseId: string | null;
  destWarehouseId: string | null;
  status: ClaimStatus;
  statusLabel: string;
  liableParty: LiableParty;
  reason: string;
  auto: boolean;
  shortUnits: number;
  damagedUnits: number;
  createdAt: string;
  decidedAt: string | null;
  version: number;
}
export interface Claim extends ClaimRow {
  evidenceKeys: string[];
  createdBy: string;
  submittedBy: string | null;
  submittedAt: string | null;
  decidedBy: string | null;
  decisionNote: string | null;
  approval: {permission: string; label: string};
  lines: {lineNo: number; type: 'SHORT' | 'DAMAGED'; qty: number; variantId: string | null; sku: string | null; name: string | null; batchNo: string | null; ownerType: string | null}[];
}
export type ClaimInput = {transferId: string; lines: {lineNo: number; type: 'SHORT' | 'DAMAGED'; qty: number}[]; liableParty: LiableParty; reason: string};

// ── lanes & replenishment ──
export interface Lane {
  id: string;
  sourceWarehouseId: string;
  destWarehouseId: string;
  variantId: string;
  sourceMinQty: number;
  destReorderPoint: number;
  destTargetQty: number;
  ruleType: 'REORDER_POINT' | 'DEMAND';
  ruleLabel: string;
  coverDays: number;
  active: boolean;
  version: number;
  updatedBy: string | null;
  updatedAt: string;
  source: Wh | null;
  destination: Wh | null;
  sku: string | null;
  name: string | null;
}
export const SUGGESTION_STATUSES = ['OPEN', 'APPROVED', 'FLAGGED', 'DISMISSED'] as const;
export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];
export interface Suggestion {
  id: string;
  laneId: string;
  runDate: string;
  source: Wh | null;
  destination: Wh | null;
  variantId: string;
  sku: string | null;
  name: string | null;
  destAvailable: number;
  inboundQty: number;
  sourceAvailable: number;
  targetQty: number;
  suggestedQty: number;
  status: SuggestionStatus;
  flagReason: string | null;
  restockRequestId: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
}

export const transferRepository = {
  kpis: (f: {warehouseId?: string; from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/stock/transfers/kpis').call<TransferKpis>({query: q(f), signal: o.signal}),
  analytics: (f: {warehouseId?: string; from?: string; to?: string}, o: Sig = {}) => op('GET /v1/wms/stock/transfers/analytics').call<TransferAnalytics>({query: q(f), signal: o.signal}),
  preview: (f: {sourceWarehouseId: string; destWarehouseId: string; variantId: string}, o: Sig = {}) => op('GET /v1/wms/stock/transfers/preview').call<TransferPreview>({query: f, signal: o.signal}),
  /** Keyset list (cursor; no total). */
  list: (f: TransferFilter, cursor?: string, limit = 20, o: Sig = {}): Promise<Page<TransferRow>> =>
    op('GET /v1/wms/stock/transfers').page<TransferRow>({query: q({...f, cursor, limit}), signal: o.signal}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/stock/transfers/{id}').call<Transfer>({params: {id}, signal: o.signal}),
  timeline: (id: string, o: Sig = {}) => op('GET /v1/wms/stock/transfers/{id}/timeline').call<Timeline>({params: {id}, signal: o.signal}),

  /** Source: reserve FEFO lots and open the pick (APPROVED request → transfer PICKING). */
  dispatch: (requestId: string, body: {etaAt?: string; lines?: {variantId: string; qty: number}[]}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/restock-requests/{id}/dispatch').call<Transfer>({params: {id: requestId}, body: q(body), idempotencyKey}),
  scanOut: (id: string, body: {code: string; qty?: number}, idempotencyKey: string) => op('POST /v1/wms/stock/transfers/{id}/scan/out').call<ScanResult>({params: {id}, body: q(body), idempotencyKey}),
  confirmScanOut: (id: string, expectedVersion: number, reason: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/stock/transfers/{id}/scan-out').call<Transfer>({params: {id}, body: {expectedVersion, reason}, idempotencyKey}),
  pack: (id: string, packages: PackageInput[], idempotencyKey: string) => op('POST /v1/wms/stock/transfers/{id}/packages').call<Transfer>({params: {id}, body: {packages}, idempotencyKey}),
  cancel: (id: string, expectedVersion: number, reason: string, idempotencyKey: string) =>
    op('POST /v1/wms/stock/transfers/{id}/cancel').call<Transfer>({params: {id}, body: {expectedVersion, reason}, idempotencyKey}),
  /** Destination. */
  scanIn: (id: string, body: {code: string; qty?: number}, idempotencyKey: string) => op('POST /v1/wms/stock/transfers/{id}/scan/in').call<ScanResult>({params: {id}, body: q(body), idempotencyKey}),
  receive: (id: string, body: {lines: ReceiveLine[]; notes?: string | null; close?: boolean; liableParty?: LiableParty}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/transfers/{id}/receive').call<Transfer>({params: {id}, body: q(body), idempotencyKey}),
  complete: (id: string, expectedVersion: number, idempotencyKey: string) => op('POST /v1/wms/stock/transfers/{id}/complete').call<Transfer>({params: {id}, body: {expectedVersion}, idempotencyKey}),

  documents: async (id: string, o: Sig = {}) => (await op('GET /v1/wms/stock/transfers/{id}/documents').call<{items: TransferDocument[]}>({params: {id}, signal: o.signal})).items,
  issueDocument: (id: string, idempotencyKey: string) => op('POST /v1/wms/stock/transfers/{id}/documents').call<TransferDocument>({params: {id}, body: {}, idempotencyKey}),
  cancelDocument: (id: string, docId: string, reason: string, idempotencyKey: string) =>
    op('POST /v1/wms/stock/transfers/{id}/documents/{docId}/cancel').call<TransferDocument>({params: {id, docId}, body: {reason}, idempotencyKey}),
  setEway: (id: string, docId: string, ewayNo: string, idempotencyKey: string) =>
    op('POST /v1/wms/stock/transfers/{id}/documents/{docId}/eway').call<TransferDocument>({params: {id, docId}, body: {ewayNo}, idempotencyKey}),
  documentPdf: (id: string, docId: string) => op('GET /v1/wms/stock/transfers/{id}/documents/{docId}/pdf').file({params: {id, docId}}),

  // transfer requests (restock type TRANSFER; page + total)
  requests: (f: {warehouseId?: string; status?: RequestStatus; priority?: Priority; mine?: boolean; q?: string}, page: number, limit: number, o: Sig = {}) =>
    op('GET /v1/wms/stock/restock-requests').page<TransferRequestRow>({query: q({...f, type: 'TRANSFER', page, limit}), signal: o.signal}),
  request: (id: string, o: Sig = {}) => op('GET /v1/wms/stock/restock-requests/{id}').call<TransferRequest>({params: {id}, signal: o.signal}),
  prefill: (warehouseId: string, variantIds: string[], o: Sig = {}) =>
    op('GET /v1/wms/stock/restock-requests/prefill').call<{variantId: string; suggestedQty: number; available: number}[]>({query: {warehouseId, variantIds: variantIds.join(',')}, signal: o.signal}),
  createRequest: (body: RequestInput, idempotencyKey: string) => op('POST /v1/wms/stock/restock-requests').call<TransferRequest>({body: q({...body, type: 'TRANSFER'}), idempotencyKey}),
  updateRequest: (id: string, expectedVersion: number, body: Partial<Omit<RequestInput, 'destWarehouseId'>>, idempotencyKey: string) =>
    op('PATCH /v1/wms/stock/restock-requests/{id}').call<TransferRequest>({params: {id}, body: q({...body, expectedVersion}), idempotencyKey}),
  submitRequest: (id: string, idempotencyKey: string) => op('POST /v1/wms/stock/restock-requests/{id}/submit').call<TransferRequest>({params: {id}, idempotencyKey}),
  cancelRequest: (id: string, note: string | null, idempotencyKey: string) => op('POST /v1/wms/stock/restock-requests/{id}/cancel').call<TransferRequest>({params: {id}, body: q({note}), idempotencyKey}),

  // claims (keyset)
  claims: (f: {warehouseId?: string; status?: ClaimStatus; transferId?: string}, cursor?: string, o: Sig = {}): Promise<Page<ClaimRow>> =>
    op('GET /v1/wms/stock/transfer-claims').page<ClaimRow>({query: q({...f, cursor, limit: 20}), signal: o.signal}),
  claim: (id: string, o: Sig = {}) => op('GET /v1/wms/stock/transfer-claims/{id}').call<Claim>({params: {id}, signal: o.signal}),
  createClaim: (body: ClaimInput, idempotencyKey: string) => op('POST /v1/wms/stock/transfer-claims').call<Claim>({body, idempotencyKey}),
  submitClaim: (id: string, expectedVersion: number, idempotencyKey: string) => op('POST /v1/wms/stock/transfer-claims/{id}/submit').call<Claim>({params: {id}, body: {expectedVersion}, idempotencyKey}),
  cancelClaim: (id: string, expectedVersion: number, reason: string, idempotencyKey: string) =>
    op('POST /v1/wms/stock/transfer-claims/{id}/cancel').call<Claim>({params: {id}, body: {expectedVersion, reason}, idempotencyKey}),

  // lanes (read) & replenishment suggestions (keyset)
  lanes: (f: {sourceWarehouseId?: string; destWarehouseId?: string; variantId?: string; active?: boolean}, cursor?: string, o: Sig = {}): Promise<Page<Lane>> =>
    op('GET /v1/wms/stock/transfer-lanes').page<Lane>({query: q({...f, cursor, limit: 50}), signal: o.signal}),
  suggestions: (f: {warehouseId?: string; status?: SuggestionStatus; runDate?: string}, cursor?: string, o: Sig = {}): Promise<Page<Suggestion>> =>
    op('GET /v1/wms/stock/replenishment/suggestions').page<Suggestion>({query: q({...f, cursor, limit: 20}), signal: o.signal}),
  approveSuggestion: (id: string, qty: number | undefined, idempotencyKey: string) =>
    op('POST /v1/wms/stock/replenishment/suggestions/{id}/approve').call<Record<string, unknown>>({params: {id}, body: q({qty}), idempotencyKey}),
  flagSuggestion: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/stock/replenishment/suggestions/{id}/flag').call<Suggestion>({params: {id}, body: {reason}, idempotencyKey}),
  dismissSuggestion: (id: string, reason: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/stock/replenishment/suggestions/{id}/dismiss').call<Suggestion>({params: {id}, body: q({reason}), idempotencyKey}),
};
