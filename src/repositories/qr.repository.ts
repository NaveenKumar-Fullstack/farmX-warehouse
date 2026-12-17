/**
 * Module 02 Inbound — QR labels (warehouse-service features/labels, D-74 W7 + D-78).
 * Flow: CN (receiving confirm) → label queue → hierarchy → label job (LBL-) → print job (PRJ-)
 * → scan verify → complete → put-away. Reads: inventory.view. Writes: labels.manage.
 * On the panel a reprint (and a DAMAGED / UNREADABLE / OTHER relabel) is a request for approval
 * (D4): it returns `{approvalRequired, request}`; approve / reject are admin-only and never shown.
 */
import {op} from '@/api/op';
import type {Page, PageMeta} from '@/api/types';

type Sig = {signal?: AbortSignal};

export const LEVELS = ['PALLET', 'CARTON', 'CASE', 'UNIT'] as const;
export type Level = (typeof LEVELS)[number];
export interface LevelSpec {
  level: Level;
  qtyPerParent: number | null;
}
export type QueueStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

// ── queue / consignment ──────────────────────────────────────────────────────
export interface QueueLine {
  lineNo: number;
  variantId: string;
  sku: string | null;
  name: string | null;
  batchId: string;
  batchNo: string | null;
  expiryDate: string | null;
  qty: number;
  uom: string | null;
  levels: LevelSpec[];
  job: {id: string; jobNo: string; status: string; labelCount: number} | null;
}
export interface QueueRow {
  receiptId: string;
  cnNo: string;
  poNo: string | null;
  warehouseId: string;
  receivingId: string | null;
  vendor: {id: string; code: string | null; name: string | null} | null;
  productCount: number;
  totalQty: number;
  labelStatus: QueueStatus | 'VOID';
  labelsCount: number;
  createdAt: string;
  lines: QueueLine[];
}
export interface Consignment extends QueueRow {
  version: number;
  completedAt: string | null;
  jobs: LabelJob[];
}
export interface QueueKpis {
  pendingConsignments: number;
  totalUnits: number;
  labelsGenerated: number;
  printed: number;
  readyToPrint: number;
  printedToday: number;
  reprintRequests: number;
  scanValidatedPct: number | null;
}
export interface QueueFilter {
  warehouseId?: string;
  status: QueueStatus;
  q?: string;
  grnNo?: string;
  level?: Level;
  from?: string;
  to?: string;
}

// ── jobs ─────────────────────────────────────────────────────────────────────
export type JobStatus = 'GENERATING' | 'GENERATED' | 'FAILED' | 'CANCELLED';
export interface LabelJob {
  id: string;
  jobNo: string;
  warehouseId: string;
  receiptId: string;
  cnNo: string | null;
  lineNo: number;
  batchId: string;
  variantId: string;
  unitQty: number;
  levels: LevelSpec[];
  counts: Partial<Record<Level, number>>;
  labelCount: number;
  status: JobStatus;
  attempts: number;
  lastError: string | null;
  progress: {labels: number; printed: number; verified: number};
  createdAt: string;
  generatedAt: string | null;
  cancelledAt: string | null;
}
export interface JobPreview {
  receiptId: string;
  lineNo: number;
  unitQty: number;
  levels: LevelSpec[];
  counts: Partial<Record<Level, number>>;
  labelCount: number;
  async: boolean;
}
export interface JobHistoryRow {
  id: string;
  jobNo: string;
  receiptId: string;
  cnNo: string | null;
  grnNo: string | null;
  product: {variantId: string; sku: string | null; name: string | null};
  batchNo: string | null;
  labels: number;
  printed: number;
  verified: number;
  reprints: number;
  status: string;
  generatedAt: string | null;
  createdAt: string;
}
export interface JobHistory {
  kpis: {batches: number; labelsGenerated: number; validated: number; reprints: number};
  items: JobHistoryRow[];
  page: number;
  limit: number;
  total: number;
}

// ── labels ───────────────────────────────────────────────────────────────────
export interface LabelRow {
  code: string;
  level: Level;
  parentCode: string | null;
  variantId: string;
  sku: string | null;
  name: string | null;
  batchId: string;
  batchNo: string | null;
  expiryDate: string | null;
  uom: string | null;
  gs1: string | null;
  qtyPerLabel: number;
  childCount: number;
  printStatus: 'NOT_PRINTED' | 'PRINTED' | null;
  printCount: number;
  scanStatus: 'NOT_SCANNED' | 'VERIFIED' | 'INVALID' | null;
  status: 'ACTIVE' | 'BROKEN' | 'VOID' | 'REPLACED';
  stockStatus: string | null;
  binId: string | null;
  jobId: string | null;
}
export interface LabelFacets {
  level?: Record<string, number>;
  printStatus?: Record<string, number>;
  scanStatus?: Record<string, number>;
}
export type LabelsMeta = PageMeta & {facets?: LabelFacets};
export interface LabelFilter {
  jobId?: string;
  receiptId?: string;
  cnNo?: string;
  level?: Level;
  printStatus?: 'NOT_PRINTED' | 'PRINTED';
  scanStatus?: 'NOT_SCANNED' | 'VERIFIED' | 'INVALID';
  q?: string;
}
export interface LabelHistory {
  code: string;
  prints: {printJobId: string; printNo: string; at: string; by: string | null; reprint: boolean; reason: string | null; status: string}[];
  scans: {at: string; by: string | null; result: string; reason: string | null}[];
}
export interface ScanResult {
  code: string;
  result: 'VERIFIED' | 'INVALID';
  reason: string | null;
  level: Level | null;
  receiptId: string | null;
  label: LabelRow | null;
}
export interface Resolved {
  kind: 'PARENT_LABEL' | 'UNIT' | 'VENDOR_BARCODE' | 'GTIN' | 'GS1';
  code: string;
  variantId: string;
  batchId: string | null;
  units: number;
  [k: string]: unknown;
}
export interface Traceability {
  sku: string | null;
  product: string | null;
  batchNo: string | null;
  available: number;
  reserved: number;
  receipts: {cnNo: string; receiptId: string; warehouseId: string; qty: number; receivedAt: string; sourceType: string}[];
  outbound: {type: string; label: string; qty: number; refNo: string | null; at: string}[];
  [k: string]: unknown;
}

// ── printing ─────────────────────────────────────────────────────────────────
export type PrintFormat = 'PDF' | 'ZPL';
export type PrintStatus = 'QUEUED' | 'PRINTING' | 'DONE' | 'FAILED' | 'CANCELLED';
export interface PrintJob {
  id: string;
  printNo: string;
  warehouseId: string;
  labelJobId: string | null;
  receiptId: string | null;
  format: PrintFormat;
  printerId: string | null;
  total: number;
  sent: number;
  printed: number;
  progressLabel: string;
  status: PrintStatus;
  error: string | null;
  reprintOf: string | null;
  reason: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  grnNo?: string | null;
  progressPct?: number | null;
  copies?: number;
}
export interface PrintInput {
  warehouseId: string;
  labelJobId?: string;
  receiptId?: string;
  codes?: string[];
  level?: Level;
  onlyUnsent?: boolean;
  format?: PrintFormat;
  printerId?: string;
  copies?: number;
}
export interface Printer {
  id: string;
  name: string;
  format: PrintFormat;
}
export interface PrintSettings {
  scope: string;
  print: {
    widthMm?: number;
    heightMm?: number;
    dpi?: 203 | 300;
    defaultFormat?: PrintFormat;
    printers?: Printer[];
    defaultPrinterId?: string | null;
    content?: {batchExpiry?: boolean; coldTag?: boolean; vendorGrnRef?: boolean};
    templates?: Partial<Record<Level, {widthMm: number; heightMm: number}>>;
    printAfterGrn?: boolean;
  };
  verifyRequired: boolean;
}
export interface PrintLogKpis {
  printJobs: number;
  labelsSent: number;
  printed: number;
  reprinted: number;
  failedJobs: number;
  verified: number;
  invalid: number;
  queued: number;
  printing: number;
  completedToday: number;
}
export interface PrintLogFilter {
  warehouseId?: string;
  from: string;
  to: string;
  status?: PrintStatus;
  printerId?: string;
  q?: string;
  reprints?: boolean;
}

// ── reprints (D4) ────────────────────────────────────────────────────────────
export interface ReprintRequest {
  id: string;
  warehouseId: string;
  codes: string[];
  labels: number;
  copies: number;
  reason: string;
  format: PrintFormat | null;
  printerId: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approvalTier: number | null;
  requiredPermission: string | null;
  requestedBy: {id: string; name: string | null};
  requestedAt: string;
  decidedBy: {id: string; name: string | null} | null;
  decidedAt: string | null;
  decisionNote: string | null;
  printJobId: string | null;
  version: number;
}
export interface ApprovalAsk {
  approvalRequired: boolean;
  request: ReprintRequest;
}
export type RelabelReason = 'DAMAGED' | 'UNREADABLE' | 'WRONG_DATA' | 'OTHER';

// ── completion / barcode maps ────────────────────────────────────────────────
export interface Completion {
  receiptId: string;
  cnNo: string;
  status: string;
  verifyRequired: boolean;
  lines: Record<string, unknown>[];
  totals: {labels: number; printed: number; verified: number};
  canComplete: boolean;
  blockers: {code: string; lineNo: number; detail: string}[];
  completedAt: string | null;
}
export interface BarcodeMap {
  id: string;
  vendorBarcode: string;
  variant: {variantId: string; sku: string | null; name: string | null; gtin: string | null};
  vendor: {id?: string; code?: string | null; name?: string | null} | null;
  status: 'ACTIVE' | 'RETIRED';
  note: string | null;
  version: number;
  createdAt: string;
  retiredAt: string | null;
}

export const qrRepository = {
  // queue + consignment
  queue: (f: QueueFilter, cursor?: string, o: Sig = {}): Promise<Page<QueueRow>> => op('GET /v1/wms/labels/queue').page<QueueRow>({query: {...f, cursor, limit: 20}, signal: o.signal}),
  queueKpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/labels/queue/kpis').call<QueueKpis>({query: {warehouseId}, signal: o.signal}),
  consignment: (receiptId: string, o: Sig = {}) => op('GET /v1/wms/labels/consignments/{receiptId}').call<Consignment>({params: {receiptId}, signal: o.signal}),
  saveHierarchy: (receiptId: string, body: {expectedVersion: number; lines: {lineNo: number; levels: LevelSpec[]}[]}, idempotencyKey: string) =>
    op('PUT /v1/wms/labels/consignments/{receiptId}/hierarchy').call<{receiptId: string; lines: unknown[]}>({params: {receiptId}, body, idempotencyKey}),
  completion: (receiptId: string, o: Sig = {}) => op('GET /v1/wms/labels/consignments/{receiptId}/completion').call<Completion>({params: {receiptId}, signal: o.signal}),
  complete: (receiptId: string, idempotencyKey: string) => op('POST /v1/wms/labels/consignments/{receiptId}/complete').call<Completion>({params: {receiptId}, idempotencyKey}),

  // jobs
  preview: (body: {receiptId: string; lineNo: number; levels?: LevelSpec[]}) => op('POST /v1/wms/labels/jobs/preview').call<JobPreview>({body}),
  createJob: (body: {receiptId: string; lineNo: number; levels?: LevelSpec[]}, idempotencyKey: string) => op('POST /v1/wms/labels/jobs').call<LabelJob>({body, idempotencyKey}),
  jobs: (f: {warehouseId?: string; status?: JobStatus; q?: string; from?: string; to?: string; page: number; limit: number}, o: Sig = {}) => op('GET /v1/wms/labels/jobs').call<JobHistory>({query: f, signal: o.signal}),
  job: (id: string, o: Sig = {}) => op('GET /v1/wms/labels/jobs/{id}').call<LabelJob>({params: {id}, signal: o.signal}),
  retryJob: (id: string, idempotencyKey: string) => op('POST /v1/wms/labels/jobs/{id}/retry').call<LabelJob>({params: {id}, idempotencyKey}),
  cancelJob: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/labels/jobs/{id}/cancel').call<LabelJob>({params: {id}, body: {reason}, idempotencyKey}),
  manifestCsv: (id: string) => op('GET /v1/wms/labels/jobs/{id}/manifest.csv').file({params: {id}}),

  // labels
  labels: (f: LabelFilter & {facets?: boolean}, cursor?: string, o: Sig = {}): Promise<Page<LabelRow, LabelsMeta>> =>
    op('GET /v1/wms/labels').page<LabelRow, LabelsMeta>({query: {...f, cursor, limit: 50}, signal: o.signal}),
  label: (code: string, o: Sig = {}) => op('GET /v1/wms/labels/{code}').call<LabelRow>({params: {code}, signal: o.signal}),
  history: (code: string, o: Sig = {}) => op('GET /v1/wms/labels/{code}/history').call<LabelHistory>({params: {code}, signal: o.signal}),
  traceability: (batchId: string, warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/batches/{batchId}/traceability').call<Traceability>({params: {batchId}, query: {warehouseId}, signal: o.signal}),
  scan: (body: {warehouseId: string; code: string; expectedReceiptId?: string}, idempotencyKey: string) => op('POST /v1/wms/labels/scan').call<ScanResult>({body, idempotencyKey}),
  resolve: (code: string, o: Sig = {}) => op('GET /v1/wms/labels/resolve').call<Resolved>({query: {code}, signal: o.signal}),

  // printing
  createPrint: (body: PrintInput, idempotencyKey: string) => op('POST /v1/wms/labels/print-jobs').call<PrintJob>({body, idempotencyKey}),
  printJob: (id: string, o: Sig = {}) => op('GET /v1/wms/labels/print-jobs/{id}').call<PrintJob>({params: {id}, signal: o.signal}),
  printFile: (id: string, format: 'pdf' | 'zpl', from = 0) => op('GET /v1/wms/labels/print-jobs/{id}/file').file({params: {id}, query: {format, from}}),
  /** The browser printed the file: report it (monotonic; the first `printed` codes become PRINTED). */
  printProgress: (id: string, body: {sent: number; printed: number; error?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/labels/print-jobs/{id}/progress').call<PrintJob>({params: {id}, body, idempotencyKey}),
  retryPrint: (id: string, idempotencyKey: string) => op('POST /v1/wms/labels/print-jobs/{id}/retry').call<PrintJob>({params: {id}, idempotencyKey}),
  settings: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/labels/print-settings').call<PrintSettings>({query: {warehouseId}, signal: o.signal}),
  /** Always warehouse-scoped from the panel (no GLOBAL writes). */
  saveSettings: (warehouseId: string, body: {print?: PrintSettings['print']; verifyRequired?: boolean}, idempotencyKey: string) =>
    op('PUT /v1/wms/labels/print-settings').call<PrintSettings>({query: {warehouseId}, body, idempotencyKey}),
  printLog: (f: PrintLogFilter, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/labels/print-log').page<PrintJob>({query: {...f, page, limit}, signal: o.signal}),
  printLogKpis: (f: {warehouseId?: string; from: string; to: string}, o: Sig = {}) => op('GET /v1/wms/labels/print-log/kpis').call<PrintLogKpis>({query: f, signal: o.signal}),
  printLogCsv: (f: {warehouseId?: string; from: string; to: string}) => op('GET /v1/wms/labels/print-log/export.csv').file({query: f}),

  // reprints (D4: requests for approval)
  reprintOne: (code: string, body: {reason: string; copies?: number; format?: PrintFormat; printerId?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/labels/{code}/reprint').call<ApprovalAsk>({params: {code}, body, idempotencyKey}),
  reprintMany: (body: {codes: string[]; reason: string; copies?: number; format?: PrintFormat; printerId?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/labels/reprint').call<ApprovalAsk>({body, idempotencyKey}),
  reprintRequests: (f: {warehouseId?: string; status?: ReprintRequest['status']; page: number; limit: number}, o: Sig = {}) =>
    op('GET /v1/wms/labels/reprint-requests').page<ReprintRequest>({query: f, signal: o.signal}),
  createReprintRequest: (body: {codes: string[]; reason: string; copies?: number; format?: PrintFormat; printerId?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/labels/reprint-requests').call<ReprintRequest>({body, idempotencyKey}),
  reprintRequest: (id: string, o: Sig = {}) => op('GET /v1/wms/labels/reprint-requests/{id}').call<ReprintRequest>({params: {id}, signal: o.signal}),
  /** WRONG_DATA → print job with a new parent code; any other reason → `{approvalRequired, request}`. */
  relabel: (code: string, body: {reasonCode: RelabelReason; remarks: string; format?: PrintFormat; printerId?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/labels/{code}/relabel').call<PrintJob | ApprovalAsk>({params: {code}, body, idempotencyKey}),

  // vendor barcode maps (GS1)
  maps: (f: {status?: 'ACTIVE' | 'RETIRED'; q?: string; variantId?: string}, cursor?: string, o: Sig = {}) => op('GET /v1/wms/labels/barcode-maps').page<BarcodeMap>({query: {...f, cursor, limit: 20}, signal: o.signal}),
  createMap: (body: {vendorBarcode: string; variantId: string; vendorId?: string | null; note?: string | null}, idempotencyKey: string) => op('POST /v1/wms/labels/barcode-maps').call<BarcodeMap>({body, idempotencyKey}),
  updateMap: (id: string, body: {expectedVersion: number; variantId?: string; vendorId?: string | null; note?: string | null}, idempotencyKey: string) =>
    op('PATCH /v1/wms/labels/barcode-maps/{id}').call<BarcodeMap>({params: {id}, body, idempotencyKey}),
  retireMap: (id: string, body: {expectedVersion: number; reason: string}, idempotencyKey: string) => op('POST /v1/wms/labels/barcode-maps/{id}/retire').call<BarcodeMap>({params: {id}, body, idempotencyKey}),
};

export const isApprovalAsk = (x: PrintJob | ApprovalAsk): x is ApprovalAsk => 'approvalRequired' in x;
