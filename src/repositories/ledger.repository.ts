/**
 * Module 03 Inventory — stock status lifecycle (W4.11), vendors (read) and stock exceptions (Prompt 03A).
 * Lifecycle reads inventory.view; proposing a rule warehouse.configure. Approve / reject, the proposal SLA
 * and vendor writes are admin-only (/v1/admin/wms) and never appear here. Exceptions use the fulfilment
 * exceptions routes (list fulfilment.view, raise inventory.exception_raise).
 */
import {op} from '@/api/op';
import type {StockStatus} from './stock.repository';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

export type Lifecycle = {journey: StockStatus[]; sideStates: StockStatus[]; note: string; transitions: number};
export type Transition = {from: StockStatus; to: StockStatus; requiredEvent: string; authorizedRole: string; permissionKey: string | null; systemOnly: boolean; isActive: boolean};
export interface Proposal {
  id: string;
  fromStatus: StockStatus;
  toStatus: StockStatus;
  action: 'ADD' | 'REMOVE';
  reasonEvent: string;
  roleLabel: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  proposedBy: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
}

export interface Vendor {
  id: string;
  code: string;
  name: string;
  gstin: string | null;
  phone: string | null;
  email: string | null;
  defaultOwnership: string;
  ownership: string;
  status: 'ACTIVE' | 'INACTIVE';
}
export interface VendorDetail extends Vendor {
  variants: {variantId: string; sku: string | null; productName: string | null; ownership: string; leadTimeDays: number; moq: number; isPreferred: boolean; requiresUnitQr: boolean}[];
}

export const STOCK_EXCEPTION_TYPES = ['STOCK_DRIFT', 'DAMAGE', 'QUALITY', 'TEMPERATURE', 'SCAN_MISMATCH', 'OWNERSHIP', 'BIN_CAPACITY', 'BIN_TEMPERATURE', 'BIN_LOCATION', 'ALLOCATION_MISMATCH', 'ISSUE_MISMATCH', 'TRANSFER_VARIANCE'] as const;
export type StockExType = (typeof STOCK_EXCEPTION_TYPES)[number];
export const EX_STATUSES = ['OPEN', 'IN_REVIEW', 'PENDING_APPROVAL', 'RESOLVED', 'CLOSED', 'CANCELLED'] as const;
export const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export interface StockException {
  id: string;
  exNo: string;
  type: string;
  typeLabel: string;
  cause: string | null;
  severity: (typeof SEVERITIES)[number];
  status: (typeof EX_STATUSES)[number];
  title: string;
  warehouse: {id: string; code: string | null; name: string | null};
  variantId: string | null;
  sku: string | null;
  productName: string | null;
  batchId: string | null;
  requiredQty: number;
  availableQty: number;
  impactedQty: number;
  reportedLocation: string | null;
  slaDueAt: string | null;
  overdue: boolean;
  createdAt: string;
  assignedTo: {id: string; name: string | null; role: string | null} | null;
}
export interface ExceptionDetail extends Omit<StockException, 'assignedTo'> {
  resolution: Record<string, unknown> | null;
  resolvedAt: string | null;
  links: {refType: string; refId: string; label: string | null}[];
  slaMinutesLeft: number | null;
  investigation: {rootCauseCode: string | null; correctiveAction: string | null; inventoryImpactQty: number | null} | null;
  version?: number;
}
export type ExKpis = {open: number; critical: number; overdue: number; pendingApproval: number; resolvedWithinSlaPct: number; byType: Record<string, number>; tabs: {key: string; label: string; count: number}[]; asOf: string};
export type ExFilter = {type?: string; status?: string; severity?: string; q?: string; warehouseId?: string};
export type RaiseInput = {type: StockExType; severity?: string; warehouseId: string; variantId?: string; batchId?: string; impactedQty?: number; reportedLocation?: string; title: string};

export const lifecycleRepository = {
  overview: (o: Sig = {}) => op('GET /v1/wms/stock/lifecycle').call<Lifecycle>({signal: o.signal}),
  transitions: (o: Sig = {}) => op('GET /v1/wms/stock/lifecycle/transitions').call<Transition[]>({signal: o.signal}),
  proposals: (status: Proposal['status'] | undefined, cursor?: string, o: Sig = {}) => op('GET /v1/wms/stock/lifecycle/proposals').page<Proposal>({query: q({status, cursor, limit: 20}), signal: o.signal}),
  propose: (body: {from: StockStatus; to: StockStatus; action: 'ADD' | 'REMOVE'; reasonEvent: string; roleLabel?: string | null}, idempotencyKey: string) =>
    op('POST /v1/wms/stock/lifecycle/proposals').call<Proposal>({body, idempotencyKey}),
};

export const vendorRepository = {
  list: (f: {q?: string; variantId?: string; status?: 'ACTIVE' | 'INACTIVE'}, cursor?: string, o: Sig = {}) => op('GET /v1/wms/vendors').page<Vendor>({query: {...q(f), cursor, limit: 20}, signal: o.signal}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/vendors/{id}').call<VendorDetail>({params: {id}, signal: o.signal}),
};

export const exceptionRepository = {
  /** total only comes back when page is sent. */
  list: (f: ExFilter, page: number, limit: number, o: Sig = {}) => op('GET /v1/wms/fulfilment/exceptions').page<StockException>({query: {...q(f), page, limit}, signal: o.signal}),
  kpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/fulfilment/exceptions/kpis').call<ExKpis>({query: q({warehouseId}), signal: o.signal}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/fulfilment/exceptions/{id}').call<ExceptionDetail>({params: {id}, signal: o.signal}),
  raise: (body: RaiseInput, idempotencyKey: string) => op('POST /v1/wms/fulfilment/exceptions').call<ExceptionDetail>({body: q(body), idempotencyKey}),
  /** W15.04 OPEN / IN_REVIEW → PENDING_APPROVAL (fulfilment.manage). Impact is recorded only, never posted. */
  investigate: (id: string, body: {rootCauseCode: string; correctiveAction: string; inventoryImpactQty?: number | null; costImpactPaise?: number | null; expectedVersion: number}, idempotencyKey: string) =>
    op('POST /v1/wms/fulfilment/exceptions/{id}/investigation').call<ExceptionDetail>({params: {id}, body, idempotencyKey}),
};
