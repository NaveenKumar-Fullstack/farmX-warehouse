/**
 * Receiving core (Prompt 02B): queue, counts, overview, one receiving (detail, challan, staging, count lines,
 * summary, confirm → CN, void), verification, comments, timeline, landed charges and the supplier invoice.
 * Backend: warehouse-service features/receiving (+ valuation charges, accounting supplier-invoice).
 * Guards: reads inventory.view; writes inventory.receive (comments: any of inventory.receive / receiving.inspect /
 * receiving.grn, checked by the server). Every write sends an Idempotency-Key; PUT lines sends expectedVersion.
 * Blind count, inspection, variances, debit notes, disposals, GRN and three-way match live in other repositories.
 */
import {op, opPath} from '@/api/op';
import type {Page} from '@/api/types';
import {uploadFile} from '@/api/upload';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

// ── enums ──
export type RecvTabKey = 'pending' | 'received' | 'variances';
export const RECEIVING_STATUSES = ['QUEUED', 'CHALLAN', 'COUNTING', 'REVIEW', 'RECEIVED', 'INSPECTED', 'GRN_POSTED', 'CANCELLED', 'VOID'] as const;
export type ReceivingStatus = (typeof RECEIVING_STATUSES)[number];
/** Statuses where challan / count / staging can still change (backend R.EDITABLE). */
export const EDITABLE_STATUSES: readonly string[] = ['QUEUED', 'CHALLAN', 'COUNTING', 'REVIEW'];
export const isEditable = (s: string) => EDITABLE_STATUSES.includes(s);
export const QUEUE_STAGES = ['YET_TO_RECEIVE', 'IN_PROGRESS', 'PENDING_QC', 'QC_PASSED', 'QC_HOLD'] as const;
export type QueueStage = (typeof QUEUE_STAGES)[number];
export type GrnStatus = 'READY' | 'PENDING_APPROVAL' | 'BLOCKED' | 'GENERATED';
export type QcStatus = 'PENDING' | 'PASSED' | 'PARTIAL' | 'FAILED';
export const CHARGE_KINDS = ['FREIGHT', 'HANDLING', 'INSURANCE', 'OTHER'] as const;
export type ChargeKind = (typeof CHARGE_KINDS)[number];

export type Vendor = {id: string; name: string | null} | null;
export type Person = {id: string; name: string | null} | null;

// ── list ──
export interface ReceivingRow {
  id: string;
  rcvNo: string;
  warehouseId: string;
  gateEntryId: string | null;
  gateEntryNo: string | null;
  vehicleRegNo: string | null;
  vendor: Vendor;
  poNo: string | null;
  asnNo: string | null;
  mode: 'STANDARD' | 'BLIND';
  lineCount: number;
  expectedUnits: number;
  countedUnits: number;
  damagedUnits: number;
  varianceCount: number;
  status: ReceivingStatus;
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
export type ReceivingFilter = {
  tab?: RecvTabKey;
  warehouseId?: string;
  q?: string;
  vendorId?: string;
  from?: string;
  to?: string;
  stage?: QueueStage;
  grnStatus?: GrnStatus;
  scheduledDate?: string;
  categoryId?: string;
};
export interface ReceivingCounts {
  pending: number;
  /** GRN posted since the start of today (IST). */
  received: number;
  /** Open + pending-approval variances. */
  variances: number;
  grnPending: number;
  stages: Record<QueueStage, number>;
  grn: {ready: number; blocked: number; pendingApproval: number; generated: number};
}
export interface ReceivingOverview {
  expectedConsignments: number | null;
  atGate: number | null;
  inReceiving: number;
  awaitingQc: number;
  grnReady: number;
  receivedGrn: number;
  putawayPending: null;
  queue: {id: string; rcvNo: string; vendorName: string | null; vehicleRegNo: string | null; poNo: string | null; status: string; statusLabel: string; ageMins: number}[];
  progressMix: {status: string; label: string; count: number}[];
  trend7d: {day: string; grnPosted: number}[];
  qrPending: number;
  qcHolds: number;
  discrepancies: number;
  period: {from: string; to: string};
  asOf: string;
}
export type TopVendor = {vendor: {id: string | null; name: string | null}; receivings: number};

// ── one receiving ──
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
  /** null while a blind count is not submitted. */
  expectedQty: number | null;
  countedQty: number;
  damagedQty: number;
  acceptedQty: number;
  ownerType: string | null;
  mediaIds: string[];
  remarks: string | null;
  scanStatus: 'SCANNED' | 'PENDING';
  tempC: number | null;
  receipt: {receiptId: string; lineNo: number | null} | null;
}
export interface ReceivingVarianceItem {
  id: string;
  varNo: string;
  lineNo: number | null;
  type: 'SHORT' | 'EXCESS' | 'DAMAGED' | 'UNPLANNED' | 'QUALITY';
  typeLabel: string;
  qty: number;
  value: string;
  status: string;
}
export interface ReceivingDetail {
  id: string;
  rcvNo: string;
  warehouseId: string;
  status: ReceivingStatus;
  statusLabel: string;
  step: string;
  steps: string[];
  mode: 'STANDARD' | 'BLIND';
  gateEntry: {id: string; entryNo: string | null; vehicleRegNo: string | null} | null;
  shipmentId: string | null;
  asnId: string | null;
  vendor: Vendor;
  poNo: string | null;
  restockRequestId: string | null;
  challan: {no: string | null; date: string | null; mediaId: string | null};
  staging: {dockCode: string | null; stagingAreaId: string | null};
  inspection: {inspectionNo: string | null; result: string | null; remarks: string | null; at: string | null; by: Person} | null;
  queueStage: QueueStage | null;
  qcStatus: QcStatus | null;
  documents: ConsignmentDoc[];
  dock: {code: string | null; [k: string]: unknown};
  driver: {name: string | null; phoneMasked: string | null} | null;
  grn: {status: GrnStatus | null; no: string | null; nos: string[]; postedAt: string | null; postedBy: Person};
  cns: {receiptId: string; cnNo: string; grnNo: string | null; voided: boolean}[];
  lines: ReceivingLine[];
  variances: {open: number; pendingApproval: number; items: ReceivingVarianceItem[]};
  confirmedAt: string | null;
  grnPostedAt: string | null;
  version: number;
  createdAt: string;
  ageMins: number;
}
/** Gate document of the consignment (gate.views docView). */
export interface ConsignmentDoc {
  id: string;
  docType: string;
  label: string;
  refNo: string | null;
  validUntil: string | null;
  status: string;
  required: boolean;
  expired: boolean;
  verifiedAt: string | null;
}
export type QuarantineBin = {id?: string; code: string; [k: string]: unknown} | null;
export interface ReceivingSummary {
  receivingId: string;
  rcvNo: string;
  status: ReceivingStatus;
  accepted: {units: number; destination: string};
  damaged: {units: number; destination: string};
  quarantineBin: QuarantineBin;
  expectedUnits: number;
  countedUnits: number;
  cnsToCreate: number;
  /** CHALLAN_REQUIRED · BLIND_NOT_SUBMITTED · NOTHING_COUNTED · BATCH_REQUIRED */
  blockers: string[];
}
export const BLOCKER_LABEL: Record<string, string> = {
  CHALLAN_REQUIRED: 'Capture the delivery challan',
  BLIND_NOT_SUBMITTED: 'Submit the blind count',
  NOTHING_COUNTED: 'Count at least one line',
  BATCH_REQUIRED: 'Every counted line needs a batch number',
  INSPECTION: 'Quality inspection pending',
  DOCUMENTS: 'Documents not verified',
  VARIANCE: 'Open variances need approval',
};
export interface ConfirmResult {
  receivingId: string;
  rcvNo: string;
  status: ReceivingStatus;
  cns: {cnNo: string; receiptId: string; poNo: string | null; accepted: number; damaged: number; finalForGate: boolean}[];
  quarantineBin: QuarantineBin;
  next: string;
  warnings?: {code: string; reason: string}[];
}
export interface LineInput {
  lineNo?: number;
  restockRequestId?: string | null;
  variantId: string;
  batchNo?: string | null;
  mfgDate?: string | null;
  expiryDate?: string | null;
  countedQty: number;
  damagedQty?: number;
  ownerType?: 'SOR' | 'FARMX' | 'JIT' | null;
  remarks?: string | null;
  tempC?: number | null;
}
export interface QuickInput {
  warehouseId: string;
  restockRequestId?: string | null;
  vendorId?: string | null;
  challanNo: string;
  challanDate: string;
  dockCode?: string | null;
  lines: LineInput[];
}
export interface Verification {
  receivingId: string;
  rcvNo: string;
  status: ReceivingStatus;
  lines: {lineNo: number; sku: string | null; name: string | null; batchNo: string | null; expected: number; received: number; rejected: number; accepted: number; short: number; ownership: string | null}[];
  prerequisites: {key: 'INSPECTION' | 'DOCUMENTS' | 'VARIANCE' | string; label: string; ref: string | null; done: boolean; detail: string}[];
  canGenerateGrn: boolean;
  blockers: string[];
}
export interface ReceivingComment {
  id: string;
  body: string;
  by: {id: string; name: string | null};
  mine: boolean;
  at: string;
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
export interface ReceivingTimeline {
  receivingId: string;
  rcvNo: string;
  items: TimelineItem[];
  next: {label: string; deepLink: string} | null;
}
export interface LandedCharge {
  id: string;
  receivingId: string;
  kind: ChargeKind;
  amountPaise: number | string;
  /** Rupees (server-computed). */
  amount: number;
  note: string | null;
  createdBy: string;
  createdAt: string;
}
export interface SupplierInvoiceInput {
  invoiceNo: string;
  invoiceDate: string;
  taxPaise: number;
  lines: {variantId: string; qty: number; ratePaise: number}[];
  /** media receipts (purpose wms_document), the invoice copy first */
  documents: string[];
}
export interface SupplierInvoice {
  id: string;
  siNo?: string | null;
  invoiceNo: string;
  status?: string;
  hasDiscrepancy?: boolean;
  totalPaise?: number;
  [k: string]: unknown;
}

// ── helpers ──
export const fmtNum = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN'));
export const fmtDate = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'}) : '—');
export const fmtDateTime = (s: string | null | undefined) => (s ? new Date(s).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');
export const rupees = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `₹${n.toLocaleString('en-IN', {maximumFractionDigits: 2})}`);
/** YYYY-MM-DD in IST, `days` before today. */
export const istDay = (daysAgo = 0) => new Date(Date.now() + 330 * 60_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
export const ageLabel = (mins: number) => (mins < 60 ? `${mins} min` : mins < 1440 ? `${Math.floor(mins / 60)} h ${mins % 60} m` : `${Math.floor(mins / 1440)} d`);
/** Line → PUT lines body (keeps everything the server already has). */
export const toLineInput = (l: ReceivingLine, patch: Partial<LineInput> = {}): LineInput => ({
  lineNo: l.lineNo,
  restockRequestId: l.restockRequestId,
  variantId: l.variantId,
  batchNo: l.batchNo,
  mfgDate: l.mfgDate,
  expiryDate: l.expiryDate,
  countedQty: l.countedQty,
  damagedQty: l.damagedQty,
  remarks: l.remarks,
  tempC: l.tempC,
  ...patch,
});

export const receivingCore = {
  // lists / reports
  list: (f: ReceivingFilter, page: {page?: number; cursor?: string; limit?: number}, o: Sig = {}) =>
    op('GET /v1/wms/receiving').page<ReceivingRow>({query: q({...f, ...page, limit: page.limit ?? 20}), signal: o.signal}),
  counts: (warehouseId: string | undefined, o: Sig = {}) => op('GET /v1/wms/receiving/counts').call<ReceivingCounts>({query: q({warehouseId}), signal: o.signal}),
  overview: (warehouseId: string, range: {from?: string; to?: string} = {}, o: Sig = {}) =>
    op('GET /v1/wms/receiving/overview').call<ReceivingOverview>({query: q({warehouseId, ...range}), signal: o.signal}),
  topVendors: (f: {warehouseId?: string; from: string; to: string; limit?: number}, o: Sig = {}) =>
    op('GET /v1/wms/receiving/top-vendors').call<TopVendor[]>({query: q({...f, limit: f.limit ?? 10}), signal: o.signal}),
  /** Root product categories with stock here (ATP lookup, inventory.view) for the queue's category filter. */
  categories: async (warehouseId: string | undefined, o: Sig = {}) =>
    (await op('GET /v1/wms/atp/categories').call<{total: number; categories: {categoryId: string | null; name: string | null; skus: number}[]}>({query: q({warehouseId}), signal: o.signal})).categories,
  exportCsv: (f: {tab: RecvTabKey; warehouseId?: string; from: string; to: string}) => op('GET /v1/wms/receiving/export.csv').file({query: q(f)}),

  // create
  start: (body: {warehouseId: string; restockRequestId?: string | null; vendorId?: string | null; mode?: 'STANDARD' | 'BLIND'}, idempotencyKey: string) =>
    op('POST /v1/wms/receiving').call<ReceivingDetail>({body: q(body), idempotencyKey}),
  quick: (body: QuickInput, idempotencyKey: string) => op('POST /v1/wms/receiving/quick').call<ReceivingDetail>({body: q(body), idempotencyKey}),

  // one receiving
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}').call<ReceivingDetail>({params: {id}, signal: o.signal}),
  summary: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/summary').call<ReceivingSummary>({params: {id}, signal: o.signal}),
  timeline: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/timeline').call<ReceivingTimeline>({params: {id}, signal: o.signal}),
  verification: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/verification').call<Verification>({params: {id}, signal: o.signal}),
  comments: async (id: string, o: Sig = {}) => (await op('GET /v1/wms/receiving/{id}/comments').call<{receivingId: string; items: ReceivingComment[]}>({params: {id}, signal: o.signal})).items,
  addComment: async (id: string, body: string, idempotencyKey: string) =>
    (await op('POST /v1/wms/receiving/{id}/comments').call<{receivingId: string; items: ReceivingComment[]}>({params: {id}, body: {body}, idempotencyKey})).items,
  challan: (id: string, body: {challanNo: string; challanDate: string; mediaId?: string | null}, idempotencyKey: string) =>
    op('PUT /v1/wms/receiving/{id}/challan').call<ReceivingDetail>({params: {id}, body: q(body), idempotencyKey}),
  staging: (id: string, body: {dockCode?: string | null; stagingAreaId?: string | null}, idempotencyKey: string) =>
    op('PUT /v1/wms/receiving/{id}/staging').call<ReceivingDetail>({params: {id}, body, idempotencyKey}),
  putLines: (id: string, expectedVersion: number, lines: LineInput[], idempotencyKey: string) =>
    op('PUT /v1/wms/receiving/{id}/lines').call<ReceivingDetail>({params: {id}, body: {expectedVersion, lines: lines.map(l => q(l) as LineInput)}, idempotencyKey}),
  confirm: (id: string, idempotencyKey: string) => op('POST /v1/wms/receiving/{id}/confirm').call<ConfirmResult>({params: {id}, idempotencyKey}),
  void: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/receiving/{id}/void').call<ReceivingDetail>({params: {id}, body: {reason}, idempotencyKey}),

  // landed charges + supplier invoice
  charges: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}/charges').call<LandedCharge[]>({params: {id}, signal: o.signal}),
  addCharge: (id: string, body: {kind: ChargeKind; amountPaise: number; note?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/receiving/{id}/charges').call<LandedCharge[]>({params: {id}, body: q(body), idempotencyKey}),
  supplierInvoice: (id: string, body: SupplierInvoiceInput, idempotencyKey: string) =>
    op('POST /v1/wms/receiving/{id}/supplier-invoice').call<SupplierInvoice>({params: {id}, body, idempotencyKey}),
  /** Invoice copy upload (media-service private purpose wms_document) → signed receipt. */
  uploadInvoiceCopy: async (file: File) => (await uploadFile<{receipt: string}>(`${opPath('POST /v1/upload')}?purpose=wms_document`, file)).receipt,
};

export type ReceivingPage = Page<ReceivingRow>;
