/**
 * PROMPT 02B receiving: GRN queue, GRN detail, Create GRN (from a real receiving), consignments (an inbound
 * consignment is a receiving RCV-xxxx, created by the gate pass handover) and the inbound overview.
 * Shapes from warehouse-service features/receiving (receiving.service.ts list / view / verification /
 * threeWayMatch / timeline / grnView, receiving.reports.ts overview / topVendors, receiving.docs.ts,
 * receiving.validation.ts). GRN approve / reject exist on the admin audience only (receiving.routes.ts
 * `if (aud === 'admin')`), so the panel shows the approval state and never calls them.
 * Writes send an Idempotency-Key.
 */
import {errorMessage, isApiError} from '@/api/errors';
import {op} from '@/api/op';
import type {FileResult, Page, Query} from '@/api/types';
import {addDays, istToday} from '@/lib/dateRange';
import {toast} from '@/store';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;

// ── enums / labels ──
export const GRN_STATUSES = ['READY', 'PENDING_APPROVAL', 'BLOCKED', 'GENERATED'] as const;
export type GrnStatus = (typeof GRN_STATUSES)[number];
export const GRN_LABEL: Record<GrnStatus, string> = {READY: 'Ready for GRN', PENDING_APPROVAL: 'Pending Approval', BLOCKED: 'Blocked', GENERATED: 'Generated'};
export type GrnTone = 'green' | 'amber' | 'red' | 'blue';
export const GRN_TONE: Record<GrnStatus, GrnTone> = {READY: 'green', PENDING_APPROVAL: 'amber', BLOCKED: 'red', GENERATED: 'blue'};

export const QUEUE_STAGES = ['YET_TO_RECEIVE', 'IN_PROGRESS', 'PENDING_QC', 'QC_PASSED', 'QC_HOLD'] as const;
export type QueueStage = (typeof QUEUE_STAGES)[number];
export const STAGE_LABEL: Record<QueueStage, string> = {YET_TO_RECEIVE: 'Yet to receive', IN_PROGRESS: 'In progress', PENDING_QC: 'Pending QC', QC_PASSED: 'QC passed', QC_HOLD: 'QC hold'};
export type QcStatus = 'PENDING' | 'PASSED' | 'PARTIAL' | 'FAILED';
export const QC_LABEL: Record<QcStatus, string> = {PENDING: 'Pending', PASSED: 'Passed', PARTIAL: 'Partial', FAILED: 'Failed'};
export const QC_TONE: Record<QcStatus, 'amber' | 'green' | 'red'> = {PENDING: 'amber', PASSED: 'green', PARTIAL: 'amber', FAILED: 'red'};
export type ReceivingTab = 'pending' | 'received' | 'variances';
/** receiving.rules.ts CHECK_LABEL */
export const CHECK_LABEL: Record<string, string> = {PACKAGING_SEAL: 'Packaging & seal intact', BATCH_EXPIRY: 'Batch & expiry match', QTY_VARIANCE: 'Quantity matches count', COA: 'COA available'};

// ── shapes ──
export type Person = {id: string; name: string | null} | null;
export interface ReceivingRow {
  id: string;
  rcvNo: string;
  warehouseId: string;
  gateEntryId: string | null;
  gateEntryNo: string | null;
  vehicleRegNo: string | null;
  vendor: {id: string; name: string | null} | null;
  poNo: string | null;
  asnNo: string | null;
  mode: 'STANDARD' | 'BLIND';
  lineCount: number;
  expectedUnits: number;
  countedUnits: number;
  damagedUnits: number;
  varianceCount: number;
  status: string;
  statusLabel: string;
  stage: string;
  queueStage: QueueStage | null;
  qcStatus: QcStatus | null;
  grnStatus: GrnStatus | null;
  grnNo: string | null;
  dockCode: string | null;
  receivedQty: number;
  scheduledAt: string | null;
  createdAt: string;
  ageMins: number;
}
export interface ReceivingLine {
  lineNo: number;
  restockRequestId: string | null;
  poNo: string | null;
  poMatch: boolean;
  variantId: string;
  sku: string | null;
  name: string | null;
  packLabel: string | null;
  batchNo: string | null;
  mfgDate: string | null;
  expiryDate: string | null;
  /** null while a blind count is not submitted */
  expectedQty: number | null;
  countedQty: number;
  damagedQty: number;
  acceptedQty: number;
  ownerType: string | null;
  mediaIds: string[];
  remarks: string | null;
  scanStatus: 'SCANNED' | 'PENDING';
  tempC: number | null;
  receipt: {receiptId: string; lineNo: number} | null;
}
export interface GateDocument {
  id: string;
  docType: string;
  label: string;
  refNo: string | null;
  validUntil: string | null;
  fileName: string | null;
  sizeLabel: string | null;
  status: string;
  required: boolean;
  expired: boolean;
  uploadedAt: string;
  verifiedAt: string | null;
}
export interface GrnApproval {
  submittedAt: string | null;
  submittedBy: Person;
  tier: number | null;
  requiredPermission: string | null;
  rejectedAt: string | null;
  rejectedBy: Person;
  rejectionNote: string | null;
}
export interface ReceivingDetail {
  id: string;
  rcvNo: string;
  warehouseId: string;
  status: string;
  statusLabel: string;
  step: string;
  steps: string[];
  mode: 'STANDARD' | 'BLIND';
  gateEntry: {id: string; entryNo: string | null; vehicleRegNo: string | null} | null;
  shipmentId: string | null;
  asnId: string | null;
  vendor: {id: string; name: string | null} | null;
  poNo: string | null;
  restockRequestId: string | null;
  challan: {no: string | null; date: string | null; mediaId: string | null};
  staging: {dockCode: string | null; stagingAreaId: string | null};
  inspection: {
    inspectionNo: string | null;
    result: string | null;
    checks: {code: string; passed: boolean; note?: string | null}[] | null;
    remarks: string | null;
    at: string | null;
    by: Person;
    mediaIds: string[] | null;
  } | null;
  queueStage: QueueStage | null;
  qcStatus: QcStatus | null;
  documents: GateDocument[];
  dock: {code: string | null; dockInAt?: string | null; dockOutAt?: string | null; arrivedAt?: string | null};
  driver: {name: string | null; phoneMasked: string | null} | null;
  grn: {status: GrnStatus | null; no: string | null; nos: string[]; postedAt: string | null; postedBy: Person; approval: GrnApproval | null};
  cns: {receiptId: string; cnNo: string; grnNo: string | null; voided: boolean}[];
  lines: ReceivingLine[];
  variances: {open: number; pendingApproval: number; items: {id: string; varNo: string; lineNo: number | null; type: string; typeLabel: string; qty: number; value: string; status: string}[]};
  confirmedAt: string | null;
  grnPostedAt: string | null;
  version: number;
  createdAt: string;
  ageMins: number;
}
export interface Verification {
  receivingId: string;
  rcvNo: string;
  status: string;
  lines: {lineNo: number; sku: string | null; name: string | null; batchNo: string | null; expected: number; received: number; rejected: number; accepted: number; short: number; ownership: string | null}[];
  prerequisites: {key: 'INSPECTION' | 'DOCUMENTS' | 'VARIANCE'; label: string; ref: string | null; done: boolean; detail: string}[];
  canGenerateGrn: boolean;
  blockers: string[];
}
export type MatchState = 'WAITING' | 'MATCHED' | 'WITHIN_TOLERANCE' | 'VARIANCE';
export interface ThreeWayMatch {
  receivingId: string;
  rcvNo: string;
  poNo: string | null;
  grnPosted: boolean;
  invoice: 'OK' | 'NOT_AVAILABLE';
  tolerancePct: number | null;
  amounts: Record<string, unknown> | null;
  lines: {variantId: string; item: string; poQty: number | null; poRate: string | null; gstRate: number | null; grnQty: number | null; invoiceQty: number | null; invoiceRate: string | null; variance: string | number | null; state: MatchState}[];
}
export interface TimelineItem {
  id: string;
  source: 'GATE' | 'RECEIVING';
  type: string;
  label: string;
  at: string;
  by: Person;
  note: string | null;
}
export interface Timeline {
  receivingId: string;
  rcvNo: string;
  items: TimelineItem[];
  next: {label: string; deepLink: string} | null;
}
export interface Comment {
  id: string;
  body: string;
  by: {id: string; name: string | null};
  mine: boolean;
  at: string;
}
export interface GrnResult {
  receivingId: string;
  rcvNo: string;
  status: string;
  grnPostedAt: string | null;
  grns: {grnNo: string; cnNo: string; receiptId: string; poNo: string | null; acceptedUnits: number}[];
  next: string;
}
export interface ReceivingCounts {
  pending: number;
  received: number;
  variances: number;
  stages: Record<QueueStage, number>;
  grn: {ready: number; blocked: number; pendingApproval: number; generated: number};
}
export interface InboundOverview {
  expectedConsignments: number | null;
  atGate: number | null;
  inReceiving: number;
  awaitingQc: number;
  grnReady: number;
  receivedGrn: number;
  putawayPending: number | null;
  queue: {id: string; rcvNo: string; vendorName: string | null; vehicleRegNo: string | null; poNo: string | null; status: string; statusLabel: string; ageMins: number}[];
  progressMix: {status: string; label: string; count: number}[];
  trend7d: {day: string; grnPosted: number}[];
  qrPending: number;
  qcHolds: number;
  discrepancies: number;
  period: {from: string; to: string};
  received: {consignments: number; qty: number; delta: {previous: number; changePct: number | null; basis: string}};
  trend: {day: string; receivedQty: number; consignments: number}[];
  asOf: string;
}
export interface TopVendor {
  vendor: {id: string; name: string | null};
  receivings: number;
}
export interface ReceivingFilter {
  tab?: ReceivingTab;
  warehouseId?: string;
  q?: string;
  vendorId?: string;
  from?: string;
  to?: string;
  stage?: QueueStage;
  grnStatus?: GrnStatus;
  page?: number;
  limit?: number;
}

// ── helpers ──
/** {from, to} for the last n days ending today (IST). */
export const lastDays = (n: number) => {
  const to = istToday();
  return {from: addDays(to, -(n - 1)), to};
};
/** GENERATED needs from + to (receiving.docs.ts list); default the last 90 days (server limit 92). */
export const withGrnRange = (f: ReceivingFilter): ReceivingFilter => (f.grnStatus === 'GENERATED' && (!f.from || !f.to) ? {...f, ...lastDays(90)} : f);
export const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata'}) : '—';
export const dateOnly = (iso: string | null | undefined) => (iso ? new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'}) : '—');
/** For useWrite onError: show the backend's own message for 409 / 422 (GRN_BLOCKED, GRN_APPROVAL_REQUIRED, not cut over …). */
export const showBackendError = (title: string) => (e: unknown) => {
  if (isApiError(e) && (e.status === 409 || e.status === 422)) {
    toast.error(title, errorMessage(e));
    return true;
  }
  return false;
};

// ── board rows (ManifestBoard: GRN queue / consignment ledger) ──
export type ManifestTab = 'ready' | 'yet' | 'generated' | 'variance';
export interface ManifestRow {
  /** RCV number (display) */
  id: string;
  receivingId: string;
  vendor: string;
  product: string;
  po: string;
  expected: number;
  accepted?: number;
  rejected?: number;
  tab: ManifestTab;
  statusLabel: string;
  grnNo: string | null;
}
export const manifestTabOf = (r: ReceivingRow): ManifestTab =>
  r.grnStatus === 'GENERATED' ? 'generated' : r.varianceCount > 0 || r.grnStatus === 'BLOCKED' ? 'variance' : r.grnStatus === 'READY' || r.grnStatus === 'PENDING_APPROVAL' ? 'ready' : 'yet';
export const toManifestRow = (r: ReceivingRow): ManifestRow => {
  const counted = r.countedUnits > 0 || r.status !== 'QUEUED';
  return {
    id: r.rcvNo,
    receivingId: r.id,
    vendor: r.vendor?.name ?? '—',
    product: `${r.lineCount} line${r.lineCount === 1 ? '' : 's'}${r.vehicleRegNo ? ` · ${r.vehicleRegNo}` : ''}`,
    po: r.poNo ?? '—',
    expected: r.expectedUnits,
    ...(counted ? {accepted: r.countedUnits - r.damagedUnits, rejected: r.damagedUnits} : {}),
    tab: manifestTabOf(r),
    statusLabel: r.statusLabel,
    grnNo: r.grnNo,
  };
};
/** The list query for a board tab (one ManifestTab → its own filter; several → the open queue). */
export const manifestFilter = (tabs: readonly ManifestTab[]): ReceivingFilter => {
  if (tabs.length !== 1) return tabs.every(t => t === 'generated') ? {grnStatus: 'GENERATED'} : {tab: 'pending'};
  switch (tabs[0]) {
    case 'ready':
      return {grnStatus: 'READY'};
    case 'yet':
      return {stage: 'YET_TO_RECEIVE'};
    case 'generated':
      return {grnStatus: 'GENERATED'};
    default:
      return {tab: 'variances'};
  }
};
export const manifestCounts = (c: ReceivingCounts): Record<ManifestTab, number> => ({ready: c.grn.ready, yet: c.stages.YET_TO_RECEIVE, generated: c.grn.generated, variance: c.variances});
/** export.csv tab for a filter */
export const exportTabOf = (f: ReceivingFilter): ReceivingTab => (f.grnStatus === 'GENERATED' || f.tab === 'received' ? 'received' : f.tab === 'variances' ? 'variances' : 'pending');

// ── repository ──
export const receivingGrnRepository = {
  /** Receiving / consignment queue (numbered pages → meta.total). */
  list: (f: ReceivingFilter, o: Sig = {}): Promise<Page<ReceivingRow>> => {
    const x = withGrnRange(f);
    const filtered = x.stage !== undefined || x.grnStatus !== undefined;
    return op('GET /v1/wms/receiving').page<ReceivingRow>({
      query: q({
        tab: filtered ? undefined : (x.tab ?? 'pending'),
        warehouseId: x.warehouseId,
        q: x.q && x.q.trim().length >= 2 ? x.q.trim() : undefined,
        vendorId: x.vendorId,
        from: x.from,
        to: x.to,
        stage: x.stage,
        grnStatus: x.stage === undefined ? x.grnStatus : undefined,
        page: x.page ?? 1,
        limit: x.limit ?? 10,
      }),
      signal: o.signal,
    });
  },
  counts: (warehouseId: string | undefined, o: Sig = {}) => op('GET /v1/wms/receiving/counts').call<ReceivingCounts>({query: q({warehouseId}), signal: o.signal}),
  exportCsv: (f: {tab: ReceivingTab; warehouseId?: string; from: string; to: string}): Promise<FileResult> => op('GET /v1/wms/receiving/export.csv').file({query: q(f)}),
  overview: (warehouseId: string, range: {from?: string; to?: string} = {}, o: Sig = {}) =>
    op('GET /v1/wms/receiving/overview').call<InboundOverview>({query: q({warehouseId, from: range.from && range.to ? range.from : undefined, to: range.from && range.to ? range.to : undefined}), signal: o.signal}),
  topVendors: (f: {warehouseId?: string; from: string; to: string; limit?: number}, o: Sig = {}) => op('GET /v1/wms/receiving/top-vendors').call<TopVendor[]>({query: q(f), signal: o.signal}),

  detail: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}').call<ReceivingDetail>({params: {id}, signal: o.signal}),
  verification: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/verification').call<Verification>({params: {id}, signal: o.signal}),
  threeWayMatch: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/three-way-match').call<ThreeWayMatch>({params: {id}, signal: o.signal}),
  timeline: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/timeline').call<Timeline>({params: {id}, signal: o.signal}),
  comments: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/comments').call<{receivingId: string; items: Comment[]}>({params: {id}, signal: o.signal}),
  addComment: (id: string, body: string, idempotencyKey: string) => op('POST /v1/wms/receiving/{id}/comments').call<Comment>({params: {id}, body: {body}, idempotencyKey}),

  /** Post the GRN (one per CN). 409 GRN_BLOCKED / GRN_APPROVAL_REQUIRED / GRN_PENDING_APPROVAL. Guard receiving.grn. */
  generateGrn: (id: string, idempotencyKey: string) => op('POST /v1/wms/receiving/{id}/grn').call<GrnResult>({params: {id}, idempotencyKey}),
  /** Submit the GRN for (admin) approval. Guard receiving.grn. */
  submitGrn: (id: string, note: string | null, idempotencyKey: string) => op('POST /v1/wms/receiving/{id}/grn/submit').call<ReceivingDetail>({params: {id}, body: q({note}), idempotencyKey}),
  /** GRN PDF (409 until the GRN is posted). */
  grnPdf: (id: string): Promise<FileResult> => op('GET /v1/wms/receiving/{id}/grn.pdf').file({params: {id}}),
  /** Cancel / void a receiving (reason ≥ 5 chars). Guard inventory.receive. */
  voidReceiving: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/receiving/{id}/void').call<ReceivingDetail>({params: {id}, body: {reason}, idempotencyKey}),
};
