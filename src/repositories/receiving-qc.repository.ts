/**
 * Receiving (Prompt 02B) — QC, blind count, variances, debit notes, disposals and the vendor scorecard.
 * Backend: warehouse-service features/receiving (receiving.routes.ts / receiving.claims.ts / receiving.reports.ts).
 * Guards: reads `inventory.view`; blind scans / variances / disposals `inventory.receive`; inspection
 * `receiving.inspect`; debit notes `receiving.debit_note_manage`. Approvals (variance, debit note, disposal)
 * are admin-only and are not called from the panel. Money comes from the server as rupee strings ("1250.00").
 * Every write takes an Idempotency-Key; version-checked writes send `expectedVersion`.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

export const QC_KEY = {
  view: 'inventory.view',
  receive: 'inventory.receive',
  inspect: 'receiving.inspect',
  debitNote: 'receiving.debit_note_manage',
} as const;

/** ₹ from a server rupee string / number (display only). */
export const rupees = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '') return '—';
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}` : '—';
};
/** YYYY-MM-DD (local) for range queries. */
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Last `days` days ending today (the backend allows at most 92 days). */
export const lastDays = (days: number) => {
  const to = new Date();
  const from = new Date(to.getTime() - (days - 1) * 86_400_000);
  return {from: ymd(from), to: ymd(to)};
};
export const humanize = (s: string | null | undefined) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '—');
export const dateTime = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');

// ── receivings (picker + header) ──

export type RcvStatus = 'QUEUED' | 'CHALLAN' | 'COUNTING' | 'REVIEW' | 'RECEIVED' | 'INSPECTED' | 'GRN_POSTED' | 'CANCELLED' | 'VOID';
export type QueueStage = 'YET_TO_RECEIVE' | 'IN_PROGRESS' | 'PENDING_QC' | 'QC_PASSED' | 'QC_HOLD';
export type Vendor = {id: string; name: string | null} | null;
export interface RcvRow {
  id: string;
  rcvNo: string;
  warehouseId: string;
  gateEntryNo: string | null;
  vehicleRegNo: string | null;
  vendor: Vendor;
  poNo: string | null;
  mode: 'STANDARD' | 'BLIND';
  lineCount: number;
  expectedUnits: number;
  countedUnits: number;
  damagedUnits: number;
  varianceCount: number;
  status: RcvStatus;
  statusLabel: string;
  queueStage: QueueStage | null;
  qcStatus: 'PENDING' | 'PASSED' | 'PARTIAL' | 'FAILED' | null;
  dockCode: string | null;
  createdAt: string;
  ageMins: number;
}
export type RcvFilter = {tab?: 'pending' | 'received' | 'variances'; stage?: QueueStage; q?: string; warehouseId?: string; from?: string; to?: string; page?: number; limit?: number};

export interface RcvLine {
  lineNo: number;
  restockRequestId: string | null;
  poNo: string | null;
  variantId: string;
  sku: string | null;
  name: string | null;
  packLabel: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  expectedQty: number | null;
  countedQty: number;
  damagedQty: number;
  acceptedQty: number;
  remarks: string | null;
  receipt: {receiptId: string; lineNo: number} | null;
}
export interface RcvVarianceItem {
  id: string;
  varNo: string;
  lineNo: number;
  type: VarianceType;
  typeLabel: string;
  qty: number;
  value: string;
  status: VarianceStatus;
}
export interface RcvDetail {
  id: string;
  rcvNo: string;
  warehouseId: string;
  status: RcvStatus;
  statusLabel: string;
  mode: 'STANDARD' | 'BLIND';
  gateEntry: {id: string; entryNo: string | null; vehicleRegNo: string | null} | null;
  vendor: Vendor;
  poNo: string | null;
  restockRequestId: string | null;
  challan: {no: string | null; date: string | null; mediaId: string | null};
  staging: {dockCode: string | null; stagingAreaId: string | null};
  queueStage: QueueStage | null;
  qcStatus: string | null;
  lines: RcvLine[];
  variances: {open: number; pendingApproval: number; items: RcvVarianceItem[]};
  version: number;
  createdAt: string;
}

// ── blind count ──

export interface BlindGroup {
  code: string;
  variantId: string | null;
  batchNo: string | null;
  qty: number;
  scans: number;
  sku: string | null;
  name: string | null;
  resolved: boolean;
}
export interface BlindScan {
  scanId: string;
  code: string;
  variantId: string | null;
  batchNo: string | null;
  qty: number;
  stagingCode: string | null;
  voided: boolean;
  at: string;
}
export interface BlindView {
  receivingId: string;
  rcvNo: string;
  submitted: boolean;
  totalUnits: number;
  groups: BlindGroup[];
  scans: BlindScan[];
}
export interface BlindScanResult {
  scanId: string;
  duplicate: boolean;
  resolved: boolean;
  variantId: string | null;
  batchNo: string | null;
}

// ── inspection ──

export const INSPECTION_CHECKS = ['PACKAGING_SEAL', 'BATCH_EXPIRY', 'QTY_VARIANCE', 'COA'] as const;
export type CheckCode = (typeof INSPECTION_CHECKS)[number];
export interface InspectionCheck {
  code: CheckCode;
  label: string;
  spec: string;
  passed: boolean | null;
  note: string | null;
}
export interface InspectionLine {
  receiptId: string;
  lineNo: number;
  cnNo: string | null;
  variantId: string;
  sku: string | null;
  name: string | null;
  batchId: string;
  batchNo: string | null;
  expiryDate: string | null;
  coa: string;
  qualityState: string | null;
  qcHoldQty: number;
  rejectedQty: number;
  sampleSize: number;
}
export interface Inspection {
  receivingId: string;
  rcvNo: string;
  status: RcvStatus;
  inspectionNo: string | null;
  result: string | null;
  remarks: string | null;
  mediaIds: string[];
  inspectedBy: {id: string; name: string | null} | null;
  inspectedAt: string | null;
  checks: InspectionCheck[];
  lines: InspectionLine[];
}
export type DecideLine = {receiptId: string; lineNo: number; acceptedQty: number; holdQty: number; reasonCode?: string | null};

// ── disposals ──

export type DisposalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export interface Disposal {
  id: string;
  dspNo: string;
  receivingId: string;
  warehouseId: string;
  status: DisposalStatus;
  action: 'WRITE_OFF';
  reasonCode: string;
  note: string | null;
  mediaIds: string[];
  lines: {receiptId: string; lineNo: number; qty: number}[];
  totalQty: number;
  approvalTier: number | null;
  requiredPermission: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
}

// ── variances ──

export const VARIANCE_TYPES = ['SHORT', 'EXCESS', 'DAMAGED', 'UNPLANNED', 'QUALITY'] as const;
export type VarianceType = (typeof VARIANCE_TYPES)[number];
export const VARIANCE_STATUSES = ['OPEN', 'PENDING_APPROVAL', 'APPROVED', 'RESOLVED', 'CANCELLED'] as const;
export type VarianceStatus = (typeof VARIANCE_STATUSES)[number];
export const RESOLUTIONS = ['ACCEPT_LOSS', 'DEBIT_NOTE', 'RETURN_TO_VENDOR'] as const;
export type Resolution = (typeof RESOLUTIONS)[number];
export interface Variance {
  id: string;
  varNo: string;
  receivingId: string;
  warehouseId: string;
  vendorId: string | null;
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  type: VarianceType;
  typeLabel: string;
  qty: number;
  value: string;
  status: VarianceStatus;
  reasonCode: string | null;
  note: string | null;
  mediaIds: string[];
  approvalTier: number | null;
  requiredPermission: string | null;
  rejectionNote: string | null;
  vendorResponse: string | null;
  resolution: Resolution | null;
  debitNoteId: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  resolvedAt: string | null;
  version: number;
  createdAt: string;
}
export interface VarianceDetail extends Variance {
  receiving: {id: string; rcvNo: string; poNo: string | null; status: RcvStatus} | null;
  approval: {tier: number | null; permission: string | null} | null;
}
export type VarianceFilter = {warehouseId?: string; status?: VarianceStatus; type?: VarianceType; vendorId?: string; from?: string; to?: string; limit?: number};

// ── debit notes ──

export const DN_STATUSES = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'CANCELLED'] as const;
export type DnStatus = (typeof DN_STATUSES)[number];
export interface DebitNoteRow {
  id: string;
  dnNo: string;
  warehouseId: string;
  vendor: {id: string; name: string | null};
  receivingId: string | null;
  status: DnStatus;
  total: string;
  createdAt: string;
}
export interface DebitNoteLine {
  lineNo: number;
  kind: 'ITEM' | 'HANDLING';
  variantId: string | null;
  description: string | null;
  qty: number;
  rate: string;
  gstRate: string;
  amount: string;
  tax: string;
}
export interface DebitNote {
  id: string;
  dnNo: string;
  warehouseId: string;
  vendor: {id: string; name: string | null};
  receivingId: string | null;
  gateEntryId: string | null;
  restockRequestId: string | null;
  status: DnStatus;
  reason: string | null;
  subtotal: string;
  taxTotal: string;
  total: string;
  lines: DebitNoteLine[];
  approvalTier: number | null;
  requiredPermission: string | null;
  rejectionNote: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  version: number;
  createdAt: string;
  ledgerPosting: 'FUTURE';
}
export type DnLineInput = {kind: 'ITEM' | 'HANDLING'; variantId?: string | null; description?: string | null; qty: number; rate?: number | null; gstRate?: number | null};
export type DnCreate = {warehouseId: string; vendorId: string; receivingId?: string | null; restockRequestId?: string | null; reason?: string | null; lines: DnLineInput[]};
export type DnFilter = {warehouseId?: string; status?: DnStatus; vendorId?: string; receivingId?: string; from?: string; to?: string; limit?: number};

// ── scorecard ──

export interface ScoreTargets {
  otifPct: number;
  receiptVariancePct: number;
  rejectionPct: number;
  expiryQualityPct: number;
}
export interface ScoreMeasures {
  otifPct: number | null;
  receiptVariancePct: number | null;
  rejectionPct: number | null;
  expiryQualityPct: number | null;
  acceptancePct: number | null;
  targets?: ScoreTargets;
  rating: {score: number | null; band: string | null};
}
export interface Scorecard extends ScoreMeasures {
  vendorId: string | null;
  from: string;
  to: string;
  receivings: number;
  claims: {active: number; overdueResponses: number};
}
export interface ScorecardRow extends ScoreMeasures {
  vendor: {id: string; code: string | null; name: string | null};
  receivings: number;
  openClaims: number;
}
export interface ScorecardShipment {
  id: string;
  rcvNo: string;
  poNo: string | null;
  receivedAt: string;
  dueAt: string | null;
  onTime: boolean;
  inFull: boolean;
  expected: number;
  counted: number;
  damaged: number;
}

export const receivingQcRepository = {
  // receivings
  receivings: (f: RcvFilter, o: Sig = {}) => op('GET /v1/wms/receiving').page<RcvRow>({query: q({limit: 10, ...f}), signal: o.signal}),
  receiving: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}').call<RcvDetail>({params: {id}, signal: o.signal}),

  // blind count
  blind: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/blind').call<BlindView>({params: {id}, signal: o.signal}),
  blindScan: (id: string, body: {scanId: string; code: string; qty: number; stagingCode?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/receiving/{id}/blind/scans').call<BlindScanResult>({params: {id}, body: q(body), idempotencyKey}),
  voidScan: (id: string, scanId: string, idempotencyKey: string) => op('POST /v1/wms/receiving/{id}/blind/scans/{scanId}/void').call<BlindView>({params: {id, scanId}, idempotencyKey}),
  blindSubmit: (id: string, idempotencyKey: string) => op('POST /v1/wms/receiving/{id}/blind/submit').call<RcvDetail>({params: {id}, idempotencyKey}),

  // inspection
  inspection: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/inspection').call<Inspection>({params: {id}, signal: o.signal}),
  saveChecks: (id: string, body: {checks: {code: CheckCode; passed: boolean; note?: string | null}[]; remarks?: string | null; mediaIds?: string[]}, idempotencyKey: string) =>
    op('PUT /v1/wms/receiving/{id}/inspection').call<Inspection>({params: {id}, body, idempotencyKey}),
  decide: (id: string, body: {lines: DecideLine[]; remarks?: string | null; recordVariance?: boolean}, idempotencyKey: string) =>
    op('POST /v1/wms/receiving/{id}/inspection/decide').call<Inspection>({params: {id}, body, idempotencyKey}),

  // disposals (rejected stock write-off; approval is admin-only)
  dispose: (id: string, body: {lines: {receiptId: string; lineNo: number; qty: number}[]; reasonCode: string; note?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/receiving/{id}/rejected/dispose').call<Disposal>({params: {id}, body: q(body), idempotencyKey}),
  disposals: (f: {warehouseId?: string; status?: DisposalStatus; receivingId?: string; from?: string; to?: string; limit?: number}, cursor?: string, o: Sig = {}) =>
    op('GET /v1/wms/receiving/disposals').page<Disposal>({query: q({limit: 20, ...f, cursor}), signal: o.signal}),

  // variances
  variances: (f: VarianceFilter, cursor?: string, o: Sig = {}) => op('GET /v1/wms/receiving/variances').page<Variance>({query: q({limit: 20, ...f, cursor}), signal: o.signal}),
  variance: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/variances/{id}').call<VarianceDetail>({params: {id}, signal: o.signal}),
  patchVariance: (id: string, body: {expectedVersion: number; reasonCode?: string | null; note?: string | null}, idempotencyKey: string) =>
    op('PATCH /v1/wms/receiving/variances/{id}').call<VarianceDetail>({params: {id}, body, idempotencyKey}),
  submitVariance: (id: string, idempotencyKey: string) => op('POST /v1/wms/receiving/variances/{id}/submit').call<VarianceDetail>({params: {id}, idempotencyKey}),
  vendorResponse: (id: string, response: string, idempotencyKey: string) => op('POST /v1/wms/receiving/variances/{id}/vendor-response').call<VarianceDetail>({params: {id}, body: {response}, idempotencyKey}),
  resolveVariance: (id: string, resolution: Resolution, note: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/receiving/variances/{id}/resolve').call<VarianceDetail>({params: {id}, body: {resolution, note}, idempotencyKey}),

  // debit notes
  debitNotes: (f: DnFilter, cursor?: string, o: Sig = {}) => op('GET /v1/wms/receiving/debit-notes').page<DebitNoteRow>({query: q({limit: 20, ...f, cursor}), signal: o.signal}),
  debitNote: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/debit-notes/{id}').call<DebitNote>({params: {id}, signal: o.signal}),
  createDebitNote: (body: DnCreate, idempotencyKey: string) => op('POST /v1/wms/receiving/debit-notes').call<DebitNote>({body, idempotencyKey}),
  patchDebitNote: (id: string, body: {expectedVersion: number; reason?: string | null; lines?: DnLineInput[]}, idempotencyKey: string) =>
    op('PATCH /v1/wms/receiving/debit-notes/{id}').call<DebitNote>({params: {id}, body, idempotencyKey}),
  submitDebitNote: (id: string, idempotencyKey: string) => op('POST /v1/wms/receiving/debit-notes/{id}/submit').call<DebitNote>({params: {id}, idempotencyKey}),
  cancelDebitNote: (id: string, note: string, idempotencyKey: string) => op('POST /v1/wms/receiving/debit-notes/{id}/cancel').call<DebitNote>({params: {id}, body: {note}, idempotencyKey}),
  debitNotePdf: (id: string) => op('GET /v1/wms/receiving/debit-notes/{id}/pdf').file({params: {id}, timeoutMs: 120_000}),

  // vendor scorecard
  scorecard: (f: {vendorId?: string; warehouseId?: string; from: string; to: string}, o: Sig = {}) => op('GET /v1/wms/receiving/vendor-scorecard').call<Scorecard>({query: q(f), signal: o.signal}),
  scorecards: (f: {warehouseId?: string; from: string; to: string; page?: number; limit?: number}, o: Sig = {}) =>
    op('GET /v1/wms/receiving/vendor-scorecards').page<ScorecardRow>({query: q({page: 1, limit: 20, ...f}), signal: o.signal}),
  scorecardShipments: (f: {vendorId: string; from: string; to: string; limit?: number}, cursor?: string, o: Sig = {}) =>
    op('GET /v1/wms/receiving/vendor-scorecard/shipments').page<ScorecardShipment>({query: q({limit: 20, ...f, cursor}), signal: o.signal}),
};

export type ReceivingQcPage<T> = Page<T>;
