/**
 * Module 03 Inventory — batches, traceability, units, quality and the movement ledger (Prompt 03A).
 * Reads inventory.view. Writes: create batch / generate unit QR / bin move (inventory.receive), quality hold
 * + review (quality.hold_create), release (quality.hold_release or quality.release_local), status change
 * (the transition's own key, checked by the server), owner fix (inventory.adjust). None of these routes takes
 * a version; every write still sends an Idempotency-Key.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';
import type {BinRef, OwnerType, Quality, StockStatus, Totals, UnitRow, WhRef} from './stock.repository';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;
const wh = (warehouseId?: string) => (warehouseId ? {warehouseId} : {});

export type CoaStatus = 'VALID' | 'PENDING' | 'EXPIRED' | 'NONE' | 'REJECTED';
export const COA_STATUSES: CoaStatus[] = ['VALID', 'PENDING', 'EXPIRED', 'NONE', 'REJECTED'];
export type ExpiryBucket = 'EXPIRED' | '30' | '60' | '90' | '180';
export interface BatchRow {
  batchId: string;
  batchNo: string;
  product: {variantId: string; sku: string | null; name: string | null};
  manufacturer: string | null;
  onHand: number;
  uom: string | null;
  primaryBin: BinRef | null;
  binCount: number;
  mfgDate: string | null;
  expiryDate: string | null;
  daysToExpiry: number | null;
  coa: {status: string; coaId: string | null};
  ownerType: string;
}
export type BatchFilter = {warehouseId?: string; zoneId?: string; q?: string; manufacturer?: string; expiry?: ExpiryBucket; coaStatus?: CoaStatus};
export type BatchKpis = {batches: number; units: number; nearExpiry30d: number; coaCompliantPct: number | null; traceablePct: number | null; asOf: string};
type BinQty = {id: string | null; code: string | null; qty: number};
export interface BatchHeader {
  batchId: string;
  batchNo: string;
  title: string;
  product: {variantId: string; sku: string; name: string; packLabel: string; imageUrl: string | null} | null;
  consignmentNo: string | null;
  warehouses: WhRef[];
  mfgDate: string | null;
  expiryDate: string | null;
  manufacturer: string | null;
  monthsLeft: number | null;
  documents: {type: string; ref: string | null; url: string | null}[];
  bin: BinQty | null;
  bins: BinQty[];
  ownerType: OwnerType | 'MIXED';
  ownership: string;
  vendor: {id: string; code: string; name: string} | null;
  quality: {status: Quality; label: string};
  uom: string;
  grnNo: string | null;
  unposted: number;
  serialized: boolean;
  isOpening: boolean;
}
export type ChainStep = 'ASN' | 'GATE_ENTRY' | 'RECEIVING' | 'INSPECTION' | 'CN' | 'GRN' | 'LABELS' | 'PUTAWAY' | 'RELEASE' | 'ALLOCATION' | 'ISSUE';
export interface Traceability {
  sku: string | null;
  product: string | null;
  warehouses: WhRef[];
  batchNo: string;
  available: number;
  reserved: number;
  ownership: string;
  manufacturer: string | null;
  monthsLeft: number | null;
  receipts: {cnNo: string; receiptId: string; warehouseId: string; qty: number; receivedAt: string; sourceType: string}[];
  bins: BinQty[];
  documents: {type: string; ref: string | null; url: string | null}[];
  chain: {step: ChainStep; docNo: string | null; at: string | null; actor: {id: string; name: string | null} | null}[];
  outbound: {type: string; label: string; qty: number; refNo: string | null; at: string}[];
}
export interface BatchQuality {
  coaRef: string | null;
  certificateStatus: 'NONE' | 'SAMPLE_REFERENCE' | 'VALID' | 'EXPIRED' | 'REJECTED';
  certificateLabel: string;
  qualityReview: string;
  qualityStatus: Quality;
  qualityNote: string | null;
  documentUrl: string | null;
  note: string;
}
export interface ReleaseCheck {
  batch: {id: string; batchNo: string; expiryDate: string | null; qualityState: string; certificateStatus: string; qualityBlocked: boolean};
  inspection: {receivingId: string; rcvNo: string; qcNo: string | null; result: string | null; at: string | null; grnPosted: boolean; tempC: null} | null;
  coa: {status: string};
  decision: string;
  qcHold: number;
  pendingGrnQty: number;
  releasableQty: number;
  canRelease: boolean;
  needsGlobalRelease: boolean;
  blockers: string[];
}
export interface Unit {
  qrCode: string;
  status: StockStatus;
  seq: number;
  ownerType: OwnerType;
  ownership: string;
  warehouseId: string | null;
  bin: BinRef | null;
  batch: {id: string; batchNo: string; expiryDate: string | null; mfgDate: string | null} | null;
  product: {variantId: string; sku: string; name: string} | null;
  generatedAt: string;
  lastEventAt: string;
  parentCode: string | null;
  printStatus: string | null;
  printCount: number;
  scanStatus: string | null;
  lastScannedAt: string | null;
  cnNo: string | null;
  grnNo: string | null;
  history: {kind: 'PRINT' | 'REPRINT' | 'SCAN'; at: string; by: string | null; ref: string | null; detail: string | null}[];
}

// ── Movement ledger (W4.09) ──
export const MOVEMENT_TYPES = ['RECEIPT', 'OPENING', 'QC_RELEASE', 'QC_HOLD', 'ALLOCATE', 'DEALLOCATE', 'PICK', 'PACK', 'ISSUE', 'TRANSFER_OUT', 'TRANSFER_IN', 'RETURN', 'RESTOCK', 'ADJUSTMENT', 'DAMAGE', 'QUARANTINE', 'EXPIRE', 'WRITE_OFF', 'BIN_MOVE', 'OWNER_FIX', 'RELABEL', 'ROLLBACK_REPLAY', 'STATUS_CHANGE'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];
export interface Movement {
  id: string;
  at: string;
  type: MovementType | string;
  movement: string;
  source: {binId: string | null; label: string | null};
  destination: {binId: string | null; label: string | null};
  refLink: {type: string; id: string; no: string | null} | null;
  sku: string | null;
  batchNo: string | null;
  warehouse: WhRef;
  quantity: number;
  signed: boolean;
  reference: string | null;
  refNo: string | null;
  actorName: string | null;
}
export interface MovementDetail extends Movement {
  product: string | null;
  variantId: string;
  batchId: string;
  fromStatus: string | null;
  toStatus: string | null;
  refType: string;
  refId: string | null;
  bin: BinRef | null;
  ownerType: string;
  sellableDelta: number;
  damagedDelta: number;
  reason: string | null;
  actor: {id: string | null; name: string | null};
}
export type MovementFilter = {type?: string; warehouseId?: string; zoneId?: string; variantId?: string; batchId?: string; binId?: string; direction?: 'in' | 'out'; refNo?: string; from?: string; to?: string};
export type MovementKpis = {movements: number; inCount: number; inUnits: number; outCount: number; outUnits: number; netUnits: number; documents: number};

export const QUALITY_REVIEW_REASONS = ['AWAITING_COA', 'SAMPLE_PENDING', 'TEMPERATURE_EXCURSION', 'PACKAGING_DAMAGE', 'LABEL_MISMATCH', 'EXPIRY_CONCERN', 'OTHER'] as const;

export const batchRepository = {
  list: (f: BatchFilter, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/stock/batches').page<BatchRow>({query: {...q(f), page, limit}, signal: o.signal}),
  kpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/batches/kpis').call<BatchKpis>({query: wh(warehouseId), signal: o.signal}),
  header: (batchId: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/batches/{batchId}').call<BatchHeader>({params: {batchId}, query: wh(warehouseId), signal: o.signal}),
  batchKpis: (batchId: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/batches/{batchId}/kpis').call<Totals>({params: {batchId}, query: wh(warehouseId), signal: o.signal}),
  traceability: (batchId: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/batches/{batchId}/traceability').call<Traceability>({params: {batchId}, query: wh(warehouseId), signal: o.signal}),
  quality: (batchId: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/batches/{batchId}/quality').call<BatchQuality>({params: {batchId}, query: wh(warehouseId), signal: o.signal}),
  movements: (batchId: string, warehouseId: string | undefined, page: number, limit: number, o: Sig = {}) =>
    op('GET /v1/wms/stock/batches/{batchId}/movements').page<Movement>({params: {batchId}, query: {...wh(warehouseId), page, limit}, signal: o.signal}),
  units: (batchId: string, f: {warehouseId?: string; binId?: string; status?: string}, cursor?: string, o: Sig = {}): Promise<Page<UnitRow>> =>
    op('GET /v1/wms/stock/batches/{batchId}/units').page<UnitRow>({params: {batchId}, query: {...q(f), cursor, limit: 20}, signal: o.signal}),
  unit: (qrCode: string, o: Sig = {}) => op('GET /v1/wms/stock/units/{qrCode}').call<Unit>({params: {qrCode}, signal: o.signal}),
  releaseCheck: (f: {warehouseId: string; batchId: string; binId?: string}, o: Sig = {}) => op('GET /v1/wms/stock/quality/release-check').call<ReleaseCheck>({query: q(f), signal: o.signal}),

  create: (body: {variantId: string; batchNo: string; mfgDate?: string | null; expiryDate?: string | null; vendorId?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/batches').call<{id: string; batchNo: string; created: boolean}>({body, idempotencyKey}),
  generateUnits: (batchId: string, warehouseId: string, idempotencyKey: string) =>
    op('POST /v1/wms/stock/batches/{batchId}/units/generate').call<{generated: number}>({params: {batchId}, body: {warehouseId}, idempotencyKey}),
  hold: (body: {warehouseId: string; batchId: string; binId?: string; qty?: number; from?: 'AVAILABLE' | 'QC_HOLD'; to?: 'QC_HOLD' | 'QUARANTINED'; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/quality/hold').call<{qty: number; to: string}>({body, idempotencyKey}),
  release: (body: {warehouseId: string; batchId: string; binId?: string; qty?: number; from?: 'QC_HOLD' | 'QUARANTINED' | 'RETURNED'; reason?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/quality/release').call<{qty: number}>({body, idempotencyKey}),
  review: (body: {warehouseId: string; batchId: string; reasonCode: (typeof QUALITY_REVIEW_REASONS)[number]; note: string; raiseException?: boolean}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/quality/review').call<{exception: {id: string; exNo: string} | null}>({body, idempotencyKey}),
  statusChange: (body: {positionId: string; from: StockStatus; to: StockStatus; qty: number; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/status-changes').call<{qty: number}>({body, idempotencyKey}),
  move: (body: {positionId: string; toBinId: string; qty: number; reason?: string}, idempotencyKey: string) => op('POST /v1/wms/stock/moves').call<{qty: number; movements: number}>({body, idempotencyKey}),
  fixOwner: (positionId: string, body: {ownerType: OwnerType; vendorId?: string | null; reason: string}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/positions/{id}/owner').call<{ownership: string}>({params: {id: positionId}, body, idempotencyKey}),
  /** Split an opening-balance lot (no batch / expiry / bin) into real batches; inventory.receive. Total ≤ available. */
  relabelOpening: (positionId: string, body: {reason: string; splits: RelabelSplit[]}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/opening/{positionId}/relabel').call<Record<string, unknown>>({params: {positionId}, body, idempotencyKey}),
};
export type RelabelSplit = {batchNo: string; mfgDate?: string | null; expiryDate?: string | null; binId?: string | null; qty: number};

export const movementRepository = {
  list: (f: MovementFilter, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/stock/movements').page<Movement>({query: {...q(f), page, limit}, signal: o.signal}),
  /** from + to required (≤ 92 days). */
  kpis: (f: MovementFilter & {from: string; to: string}, o: Sig = {}) => op('GET /v1/wms/stock/movements/kpis').call<MovementKpis>({query: q(f), signal: o.signal}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/stock/movements/{id}').call<MovementDetail>({params: {id}, signal: o.signal}),
  csv: (f: MovementFilter) => op('GET /v1/wms/stock/movements/export.csv').file({query: q(f)}),
  forProduct: (variantId: string, warehouseId: string | undefined, page: number, limit: number, o: Sig = {}) =>
    op('GET /v1/wms/stock/products/{variantId}/movements').page<Movement>({params: {variantId}, query: {...wh(warehouseId), page, limit}, signal: o.signal}),
};

/** Old links pass a batch number; resolve it to a batch id through the batch list. */
export async function resolveBatch(idOrNo: string, warehouseId?: string, o: Sig = {}): Promise<string | null> {
  if (/^[0-9a-f-]{36}$/i.test(idOrNo)) return idOrNo;
  const r = await batchRepository.list({q: idOrNo, warehouseId}, 1, 5, o);
  return (r.items.find(b => b.batchNo.toLowerCase() === idOrNo.toLowerCase()) ?? r.items[0])?.batchId ?? null;
}
