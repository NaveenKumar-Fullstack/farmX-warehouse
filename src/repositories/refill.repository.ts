/**
 * Stock Refill & Procurement (W4.06 – W4.12): restock requests and their POs (features/restock), the restock plan
 * and the reorder rules (features/stock). Reads need `inventory.view`, writes `inventory.restock_request`
 * in the destination warehouse. Approve / reject / send-back / short-close / SLA are admin-panel routes
 * (restock.routes.ts registers them for the admin audience only), so they are not bound here.
 * Depletion alerts and thresholds live in stock.repository, ASNs and open gate POs in gate-asn.repository.
 */
import {op} from '@/api/op';
import type {Page, PageMeta} from '@/api/types';
import type {Alert} from './stock.repository';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

export type Named = {id: string; code?: string | null; name: string | null};
export type RequestType = 'PROCUREMENT' | 'TRANSFER';
export type RequestStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'IN_TRANSIT' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CLOSED';
export const PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface RefillRow {
  id: string;
  requestNo: string;
  type: RequestType;
  typeLabel: string;
  destination: Named;
  source: Named | null;
  requiredBy: string | null;
  periodMonth: string | null;
  status: RequestStatus;
  statusLabel: string;
  priority: Priority;
  requestedBy: {id: string; name: string | null};
  /** Transfer ETA; else the required-by date once a PO is issued. */
  expectedAt: string | null;
  products: number;
  requestedPacks: number;
  poNo: string | null;
  /** Rupees excl. GST (decimal string); an estimate before approval. */
  subtotal: string | null;
  taxTotal: string | null;
  total: string | null;
  createdAt: string;
}
export interface RefillLine {
  variantId: string;
  sku: string | null;
  name: string | null;
  available: number;
  suggestedQty: number;
  requestedQty: number;
  approvedQty: number | null;
  dispatchedQty: number;
  receivedQty: number;
  acceptedQty: number;
  unitPrice: string | null;
  gstRate: string | null;
  hsnCode: string | null;
  lineTotal: string | null;
}
export interface RefillRequest extends RefillRow {
  vendor: Named | null;
  notes: string | null;
  decisionNote: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  version: number;
  lines: RefillLine[];
  po: {poNo: string; issuedAt: string | null; total: string | null; pdfPath: string} | null;
  closedAt: string | null;
  closeReason: string | null;
}
export type RefillFilter = {month?: string; status?: RequestStatus; type?: RequestType; warehouseId?: string; priority?: Priority; mine?: boolean; /** Request / PO number, 2–20 characters. */ q?: string};
export interface RefillKpis {
  month: string;
  requests: {total: number; draft: number; underReview: number; approved: number; rejected: number};
  pos: {created: number; inTransit: number; received: number; cancelled: number};
  expectedNext7d: number;
  pendingValuePaise: number;
  delta: {requestsPct: number | null};
}
export interface PrefillRow {
  variantId: string;
  sku: string | null;
  name: string | null;
  warehouseId: string;
  available: number;
  minimum: number;
  target: number;
  inbound: number;
  suggestedQty: number;
  lastPrice: {unitPrice: string; poNo: string; at: string | null} | null;
}
export type RefillLineInput = {variantId: string; requestedQty: number; unitPrice: number | null};
export interface RefillInput {
  destWarehouseId: string;
  vendorId: string;
  requiredBy: string;
  priority: Priority;
  notes: string | null;
  lines: RefillLineInput[];
}

export type PlanFilter = {warehouseId?: string; vendorId?: string; q?: string};
export type PlanMeta = PageMeta & {month?: string; note?: string};
export interface PlanItem {
  variantId: string;
  warehouseId: string;
  available: number;
  target: number;
  minimum: number;
  inbound: number;
  suggested: number;
  issuedLast3Months: {month: string; units: number}[];
  avgMonthlyIssue: number;
  leadTimeDays: number | null;
  preferredVendorId: string | null;
}
export type RuleState = 'REFILL_NEEDED' | 'WITHIN_LIMITS';
export interface ReorderRule {
  warehouseId: string;
  variantId: string;
  sku: string;
  name: string;
  uom: string | null;
  reorderLevel: number;
  safetyStock: number;
  targetStock: number;
  available: number;
  inbound: number;
  leadTimeDays: number | null;
  preferredVendor: {id: string; name: string | null} | null;
  recommendedQty: number;
  state: RuleState;
}

export const refillRepository = {
  // Requests and POs (numbered pages with total)
  requests: (f: RefillFilter, page: number, limit: number, o: Sig = {}): Promise<Page<RefillRow>> =>
    op('GET /v1/wms/stock/restock-requests').page<RefillRow>({query: q({...f, mine: f.mine || undefined, page, limit}), signal: o.signal}),
  request: (id: string, o: Sig = {}) => op('GET /v1/wms/stock/restock-requests/{id}').call<RefillRequest>({params: {id}, signal: o.signal}),
  kpis: (f: {warehouseId?: string; month?: string}, o: Sig = {}) => op('GET /v1/wms/stock/restock-requests/kpis').call<RefillKpis>({query: q(f), signal: o.signal}),
  /** Levels + suggested quantity per SKU; with `vendorId` also that vendor's last PO rate. Max 100 SKUs. */
  prefill: (warehouseId: string, variantIds: string[], vendorId?: string, o: Sig = {}) =>
    op('GET /v1/wms/stock/restock-requests/prefill').call<PrefillRow[]>({query: q({warehouseId, variantIds: variantIds.join(','), vendorId}), signal: o.signal}),
  /** Saved as DRAFT; `submit` sends it for approval. */
  create: (body: RefillInput, idempotencyKey: string) => op('POST /v1/wms/stock/restock-requests').call<RefillRequest>({body: {...body, type: 'PROCUREMENT'}, idempotencyKey}),
  /** DRAFT only; `lines` replaces every line. */
  update: (id: string, expectedVersion: number, body: Omit<RefillInput, 'destWarehouseId'>, idempotencyKey: string) =>
    op('PATCH /v1/wms/stock/restock-requests/{id}').call<RefillRequest>({params: {id}, body: {...body, expectedVersion}, idempotencyKey}),
  submit: (id: string, idempotencyKey: string) => op('POST /v1/wms/stock/restock-requests/{id}/submit').call<RefillRequest>({params: {id}, idempotencyKey}),
  cancel: (id: string, note: string | null, idempotencyKey: string) => op('POST /v1/wms/stock/restock-requests/{id}/cancel').call<RefillRequest>({params: {id}, body: {note}, idempotencyKey}),
  poPdf: (id: string) => op('GET /v1/wms/stock/restock-requests/{id}/po.pdf').file({params: {id}, timeoutMs: 120_000}),

  // Restock plan + reorder rules
  plan: (f: PlanFilter, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/stock/restock-plan').page<Alert, PlanMeta>({query: q({...f, page, limit}), signal: o.signal}),
  planItem: (warehouseId: string, variantId: string, o: Sig = {}) => op('GET /v1/wms/stock/restock-plan/item').call<PlanItem>({query: {warehouseId, variantId}, signal: o.signal}),
  rules: (f: {warehouseId?: string; q?: string; state?: RuleState}, page: number, limit: number, o: Sig = {}) =>
    op('GET /v1/wms/stock/thresholds').page<ReorderRule>({query: q({...f, page, limit}), signal: o.signal}),

  // Vendors (one id-ordered page of 20)
  vendors: async (f: {q?: string; variantId?: string}, o: Sig = {}) => (await op('GET /v1/wms/vendors').page<Named>({query: q({...f, status: 'ACTIVE', limit: 20}), signal: o.signal})).items,
  vendor: (id: string, o: Sig = {}) => op('GET /v1/wms/vendors/{id}').call<Named>({params: {id}, signal: o.signal}),
};
