/**
 * Module 03 Inventory (Prompt 03B): accounting stock + reconciliation (D-74) and supplier invoices (D-78 D5,
 * N44–N49). Reads inventory.view. Capture inventory.receive; verify / reject accounting.verify; approve & post
 * accounting.post. The capturer can never verify, post or reject their own invoice (409 SAME_USER).
 * Money comes from the server in paise and is only formatted here.
 */
import {op, opPath} from '@/api/op';
import {uploadFile} from '@/api/upload';
import type {Page, PageMeta} from '@/api/types';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;
const wh = (warehouseId?: string) => (warehouseId ? {warehouseId} : {});
type Named = {id: string; code?: string | null; name: string | null};

/** ₹ from integer paise (display only). */
export const paise = (p: number | null | undefined) =>
  p === null || p === undefined ? '—' : `₹${(p / 100).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

export interface AccountingKpis {
  physical: number;
  accounting: number;
  unposted: {pendingGrn: number; rejected: number};
  pendingCountDelta: number;
  stockValue: {amount: string | number | null; basis?: string; [k: string]: unknown} | null;
  traceabilityPct: number | null;
  delta: Record<string, {previous: number; changePct: number | null; basis: string} | null>;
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
export interface MismatchItem {
  variantId: string;
  sku: string | null;
  name: string | null;
  category: string | null;
  physical: number;
  accounting: number;
  difference: number;
  variancePct: number | null;
  status: 'PENDING' | 'RECOUNT_REQUESTED';
  countId: string | null;
}
export interface Mismatches {
  summary: {physical: number; accounting: number; variance: number; variancePct: number | null; pendingSkus: number; reconciledSkus: number; totalSkus: number; varianceValuePaise: number};
  byCategory: {rootCategoryId: string | null; name: string | null; varianceUnits: number; variancePct: number | null}[];
  items: MismatchItem[];
  page: number;
  limit: number;
  total: number;
}
export interface Unposted {
  receiptId: string;
  cnNo: string;
  receivingId: string | null;
  warehouse: Named;
  vendor: Named | null;
  receivedAt: string;
  ageHours: number;
  pendingGrnQty: number;
  rejectedUnpostedQty: number;
}

export const INVOICE_STATUSES = ['PENDING', 'VERIFIED', 'POSTED', 'REJECTED'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
export interface InvoiceRow {
  id: string;
  docNo: string;
  rcvNo: string;
  grnNos: string[];
  vendorName: string | null;
  invoiceNo: string;
  invoiceDate: string;
  totalPaise: number;
  hasDiscrepancy: boolean;
  status: InvoiceStatus;
  capturedAt: string;
  version: number;
}
export type LedgerMeta = PageMeta & {summary?: {byStatus: Partial<Record<InvoiceStatus, number>>; pendingInvoice: number}};
export interface InvoiceLine {
  variantId: string;
  sku: string | null;
  name: string | null;
  grnQty: number;
  invoiceQty: number;
  qtyDiff: number;
  poRatePaise: number | null;
  ratePaise: number;
  rateDiffPaise: number | null;
  amountPaise: number;
}
export interface Invoice {
  id: string;
  docNo: string;
  warehouseId: string;
  receivingId: string;
  rcvNo: string;
  grnNos: string[];
  vendor: Named | null;
  invoiceNo: string;
  invoiceDate: string;
  taxablePaise: number;
  taxPaise: number;
  totalPaise: number;
  grnValuePaise: number | null;
  valueDiffPaise: number | null;
  hasDiscrepancy: boolean;
  lines: InvoiceLine[];
  documents: {mime: string; sizeBytes: number; fileName: string | null; url: string}[];
  history: {action: 'CAPTURED' | 'RESUBMITTED' | 'VERIFIED' | 'POSTED' | 'REJECTED'; by: string; at: string; note: string | null}[];
  status: InvoiceStatus;
  capturedBy?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  postedBy?: string | null;
  postedAt?: string | null;
  rejectedBy?: string | null;
  rejectedAt?: string | null;
  rejectReason?: string | null;
  version: number;
}
export type CaptureInput = {invoiceNo: string; invoiceDate: string; taxPaise: number; lines: {variantId: string; qty: number; ratePaise: number}[]; documents: string[]};

/** A posted GRN (receiving with grn.status GENERATED) and its lines, for the invoice capture form. */
export interface GrnReceiving {
  id: string;
  rcvNo: string;
  vendor: Named | null;
  poNo: string | null;
  grn: {status: string | null; no: string | null; nos: string[]; postedAt: string | null};
  lines: {lineNo: number; variantId: string; sku: string | null; name: string | null; packLabel: string | null; acceptedQty: number; poNo: string | null}[];
}
export type GrnRow = {id: string; rcvNo: string; vendor: Named | null; poNo: string | null; grnNo: string | null; grnStatus: string | null; receivedQty: number; createdAt: string};

export const accountingRepository = {
  kpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/stock/accounting/kpis').call<AccountingKpis>({query: wh(warehouseId), signal: o.signal}),
  reconciliation: (warehouseId: string | undefined, date?: string, o: Sig = {}) =>
    op('GET /v1/wms/stock/accounting/reconciliation').call<Reconciliation>({query: q({warehouseId, date}), signal: o.signal}),
  mismatches: (f: {warehouseId?: string; status?: MismatchItem['status']; categoryId?: string}, page: number, limit: number, o: Sig = {}) =>
    op('GET /v1/wms/stock/accounting/mismatches').call<Mismatches>({query: {...q(f), page, limit}, signal: o.signal}),
  unposted: (warehouseId: string | undefined, cursor?: string, o: Sig = {}): Promise<Page<Unposted>> =>
    op('GET /v1/wms/stock/accounting/unposted').page<Unposted>({query: q({warehouseId, cursor, limit: 20}), signal: o.signal}),

  documents: (f: {warehouseId?: string; status?: InvoiceStatus; q?: string}, page: number, limit: number, o: Sig = {}) =>
    op('GET /v1/wms/stock/accounting/documents').page<InvoiceRow, LedgerMeta>({query: {...q(f), page, limit}, signal: o.signal}),
  document: (id: string, o: Sig = {}) => op('GET /v1/wms/stock/accounting/documents/{id}').call<Invoice>({params: {id}, signal: o.signal}),
  capture: (receivingId: string, body: CaptureInput, idempotencyKey: string) =>
    op('POST /v1/wms/receiving/{id}/supplier-invoice').call<Invoice>({params: {id: receivingId}, body, idempotencyKey}),
  verify: (id: string, expectedVersion: number, note: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/stock/accounting/documents/{id}/verify').call<Invoice>({params: {id}, body: {expectedVersion, note}, idempotencyKey}),
  approve: (id: string, expectedVersion: number, note: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/stock/accounting/documents/{id}/approve').call<Invoice>({params: {id}, body: {expectedVersion, note}, idempotencyKey}),
  reject: (id: string, expectedVersion: number, reason: string, idempotencyKey: string) =>
    op('POST /v1/wms/stock/accounting/documents/{id}/reject').call<Invoice>({params: {id}, body: {expectedVersion, reason}, idempotencyKey}),

  /** Posted GRNs (D-78 queue filter grnStatus=GENERATED). No route lists only the ones still without an invoice. */
  postedGrns: (f: {warehouseId?: string; q?: string; from: string; to: string}, page: number, o: Sig = {}) =>
    op('GET /v1/wms/receiving').page<GrnRow>({query: {...q(f), grnStatus: 'GENERATED', page, limit: 20}, signal: o.signal}),
  receiving: (id: string, o: Sig = {}) => op('GET /v1/wms/receiving/{id}').call<GrnReceiving>({params: {id}, signal: o.signal}),
  /** Invoice copy → a media receipt (purpose wms_document), sent in capture.documents. */
  uploadDocument: (file: File) => uploadFile<{receipt: string}>(`${opPath('POST /v1/upload')}?purpose=wms_document`, file),
};

/** Old links used a GRN / invoice number; a UUID is the invoice id. */
export async function resolveInvoice(idOrNo: string, warehouseId?: string, o: Sig = {}): Promise<string | null> {
  if (/^[0-9a-f-]{36}$/i.test(idOrNo)) return idOrNo;
  if (idOrNo.trim().length < 2) return null;
  const r = await accountingRepository.documents({warehouseId, q: idOrNo.trim()}, 1, 5, o);
  return r.items[0]?.id ?? null;
}
