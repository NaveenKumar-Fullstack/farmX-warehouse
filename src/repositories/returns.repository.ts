/**
 * Module 10 Returns & Reverse Logistics (Prompt 10, D-77 W17 returns + W14.10 returns to vendor + W19.06 SOR due).
 * Customer returns are approved in order-service; RTOs come from failed deliveries. The warehouse plans the reverse
 * pickup (`returns.manage`), receives and grades the units (`inventory.receive`) and decides each unit's disposition
 * (restock needs `quality.hold_release`, hold / RTV / disposal open a W14 quality hold: `quality.hold_create`).
 * Every change is reported to order-service by the backend; the UI only re-reads. Refunds / credit notes are
 * order-service data (the read-only `refund` block, null today). RTV approve is admin-only (not called here).
 * All lists are keyset (cursor + Load more, no total). Writes send an Idempotency-Key and expectedVersion.
 */
import {op} from '@/api/op';
import type {FileResult, Page} from '@/api/types';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;

// ── returns (W17) ──
export const RETURN_STATUSES = ['EXPECTED', 'PICKUP_SCHEDULED', 'PICKED_UP', 'RECEIVED', 'INSPECTED', 'CLOSED', 'CANCELLED'] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];
export type ReturnType = 'CUSTOMER_RETURN' | 'RTO';
export const CONDITIONS = ['INTACT', 'PACKAGING_DAMAGED', 'DAMAGED', 'OPENED'] as const;
export type Condition = (typeof CONDITIONS)[number];
export const GRADES = ['RESELLABLE', 'DAMAGED', 'EXPIRED', 'NOT_ELIGIBLE'] as const;
export type Grade = (typeof GRADES)[number];
export const ACTIONS = ['RESTOCK', 'HOLD', 'RTV', 'DISPOSAL'] as const;
export type DispositionAction = (typeof ACTIONS)[number];

/** C51 list row. */
export interface ReturnSummary {
  id: string;
  returnNo: string;
  type: ReturnType;
  status: ReturnStatus;
  statusLabel: string;
  orderReturnId: string | null;
  orderReturnNo: string | null;
  orderId: string;
  shipmentId: string;
  shipmentNo: string;
  warehouseId: string;
  biological: boolean;
  units: number;
  receivedUnits: number;
  pickupDate: string | null;
  receivedAt: string | null;
  closedAt: string | null;
  version: number;
  createdAt: string;
  /** List only: RTO failed-delivery reason (customer returns carry none yet). */
  reason?: string | null;
  productSummary?: string | null;
  valuePaise?: number | null;
  /** Future: order-service refund / credit note (always null today). */
  refund?: Record<string, unknown> | null;
}
export interface ReturnLine {
  orderLineNo: number;
  variantId: string;
  qty: number;
  receivedQty: number;
  acceptedQty: number;
  sku: string | null;
  name: string | null;
}
export interface ReturnUnit {
  id: string;
  orderLineNo: number;
  variantId: string;
  batchId: string;
  positionId: string | null;
  qty: number;
  condition: Condition | null;
  grade: Grade | null;
  coldChainIntact: boolean | null;
  note: string | null;
  disposition: DispositionAction | null;
  dispositionRef: string | null;
  batchNo: string | null;
  expiryDate: string | null;
}
export interface AuditEntry {
  id: string;
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  after: unknown;
  reason: string | null;
  createdAt: string;
}
export interface ReturnDetail extends Omit<ReturnSummary, 'units'> {
  lines: ReturnLine[];
  units: ReturnUnit[];
  pickup: {
    date: string | null;
    driverId: string | null;
    vehicleId: string | null;
    attempts: number;
    failReason: string | null;
    pickedUpAt: string | null;
  };
  receiptId: string | null;
  receiptNo: string | null;
  evidenceKeys: string[];
  receivedBy: string | null;
  inspectedAt: string | null;
  inspectedBy: string | null;
  cancelReason: string | null;
  history: AuditEntry[];
}
export interface ReturnFilter {
  warehouseId?: string;
  /** One or more statuses, comma separated. */
  status?: string;
  type?: ReturnType;
  q?: string;
  from?: string;
  to?: string;
  reason?: string;
}
/** N18. */
export interface ReturnKpis {
  from: string;
  to: string;
  total: number;
  inProcess: number;
  closed: number;
  rejected: number;
  inTransit: number;
  /** Future (order-service). */
  refundCreditPaise: number | null;
  delta: {
    previous: {total: number};
    changePct: {total: number | null};
    basis: string;
  };
}
/** N19. */
export interface ReturnAnalytics {
  from: string;
  to: string;
  trend: {day: string; count: number}[];
  reasons: {reason: string; count: number; pct: number}[];
  insights: {
    avgCycleDays: number | null;
    returnRatePct: number | null;
    damageRatioPct: number | null;
    valueAtRiskPaise: number;
  };
  flow: {stage: string; count: number}[];
  dispositions: {type: string; count: number; pct: number}[];
}
export type Range = {warehouseId?: string; from?: string; to?: string};
export interface ReceiveLine {
  orderLineNo: number;
  batchId: string;
  qty: number;
  condition: Condition;
  binId?: string | null;
}

// ── returns to vendor (W14.10) ──
export const RTV_STATUSES = ['DRAFT', 'APPROVED', 'DISPATCHED', 'CLOSED', 'CANCELLED'] as const;
export type RtvStatus = (typeof RTV_STATUSES)[number];
export const RTV_SOURCES = ['HOLD', 'EXPIRY', 'DAMAGE', 'SOR_AGEING', 'RETURN'] as const;
export type RtvSource = (typeof RTV_SOURCES)[number];
export interface VendorReturn {
  id: string;
  rtvNo: string;
  warehouseId: string;
  vendorId: string;
  source: RtvSource;
  sourceId: string | null;
  reason: string;
  status: RtvStatus;
  statusLabel: string;
  qty: number;
  valuePaise: number;
  ewayRequired: boolean;
  ewayNo: string | null;
  debitNoteId: string | null;
  vendorRef: string | null;
  createdBy: string | null;
  createdAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  dispatchedAt: string | null;
  closedAt: string | null;
  cancelReason: string | null;
  version: number;
  lines: {
    lineNo: number;
    positionId: string | null;
    variantId: string;
    batchId: string;
    fromStatus: string;
    qty: number;
    unitCostPaise: number;
  }[];
  /** Detail only. */
  timeline?: AuditEntry[];
}
export interface RtvFilter {
  warehouseId?: string;
  status?: RtvStatus;
  vendorId?: string;
  source?: RtvSource;
}
/** W19.06 SOR returns due row. */
export interface SorDue {
  warehouseId: string;
  vendorId: string;
  variantId: string;
  batchId: string;
  batchNo: string | null;
  sku: string | null;
  productName: string | null;
  vendorName: string | null;
  units: number;
  available: number;
  /** Rupees as a decimal string. */
  value: string;
  firstReceivedAt: string;
  windowDays: number;
  dueOn: string;
  daysLeft: number;
  state: 'OVERDUE' | 'DUE_TODAY' | 'DUE_SOON';
  alertedAt: string | null;
  rtvId: string | null;
}

export const returnsRepository = {
  list: (f: ReturnFilter, cursor: string | undefined, limit = 20, o: Sig = {}) =>
    op('GET /v1/wms/returns').page<ReturnSummary>({
      query: q({...f, cursor, limit}),
      signal: o.signal,
    }) as Promise<Page<ReturnSummary>>,
  kpis: (r: Range, o: Sig = {}) =>
    op('GET /v1/wms/returns/kpis').call<ReturnKpis>({
      query: q(r),
      signal: o.signal,
    }),
  analytics: (r: Range, o: Sig = {}) =>
    op('GET /v1/wms/returns/analytics').call<ReturnAnalytics>({
      query: q(r),
      signal: o.signal,
    }),
  get: (id: string, o: Sig = {}) =>
    op('GET /v1/wms/returns/{id}').call<ReturnDetail>({
      params: {id},
      signal: o.signal,
    }),

  schedulePickup: (
    id: string,
    body: {
      expectedVersion: number;
      pickupDate: string;
      driverId?: string | null;
      vehicleId?: string | null;
    },
    idempotencyKey: string,
  ) =>
    op('POST /v1/wms/returns/{id}/pickup').call<ReturnDetail>({
      params: {id},
      body,
      idempotencyKey,
    }),
  pickedUp: (id: string, expectedVersion: number, idempotencyKey: string) =>
    op('POST /v1/wms/returns/{id}/picked-up').call<ReturnDetail>({
      params: {id},
      body: {expectedVersion},
      idempotencyKey,
    }),
  pickupFailed: (id: string, expectedVersion: number, reason: string, idempotencyKey: string) =>
    op('POST /v1/wms/returns/{id}/pickup-failed').call<ReturnDetail>({
      params: {id},
      body: {expectedVersion, reason},
      idempotencyKey,
    }),
  cancel: (id: string, expectedVersion: number, reason: string, idempotencyKey: string) =>
    op('POST /v1/wms/returns/{id}/cancel').call<ReturnDetail>({
      params: {id},
      body: {expectedVersion, reason},
      idempotencyKey,
    }),
  receive: (
    id: string,
    body: {
      expectedVersion: number;
      lines: ReceiveLine[];
      evidenceKeys?: string[];
      notes?: string;
    },
    idempotencyKey: string,
  ) =>
    op('POST /v1/wms/returns/{id}/receive').call<ReturnDetail>({
      params: {id},
      body,
      idempotencyKey,
    }),
  inspect: (
    id: string,
    body: {
      expectedVersion: number;
      units: {
        unitId: string;
        grade: Grade;
        coldChainIntact?: boolean;
        note?: string;
      }[];
    },
    idempotencyKey: string,
  ) =>
    op('POST /v1/wms/returns/{id}/inspect').call<ReturnDetail>({
      params: {id},
      body,
      idempotencyKey,
    }),
  disposition: (
    id: string,
    body: {
      expectedVersion: number;
      units: {unitId: string; action: DispositionAction; note: string}[];
    },
    idempotencyKey: string,
  ) =>
    op('POST /v1/wms/returns/{id}/disposition').call<ReturnDetail>({
      params: {id},
      body,
      idempotencyKey,
    }),

  vendorReturns: (f: RtvFilter, cursor: string | undefined, limit = 20, o: Sig = {}) =>
    op('GET /v1/wms/quarantine/vendor-returns').page<VendorReturn>({
      query: q({...f, cursor, limit}),
      signal: o.signal,
    }) as Promise<Page<VendorReturn>>,
  vendorReturn: (id: string, o: Sig = {}) =>
    op('GET /v1/wms/quarantine/vendor-returns/{id}').call<VendorReturn>({
      params: {id},
      signal: o.signal,
    }),
  dispatchRtv: (id: string, expectedVersion: number, ewayNo: string | null, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/vendor-returns/{id}/dispatch').call<VendorReturn>({
      params: {id},
      body: {expectedVersion, ewayNo},
      idempotencyKey,
    }),
  closeRtv: (id: string, body: {expectedVersion: number; vendorRef: string; note?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/quarantine/vendor-returns/{id}/close').call<VendorReturn>({
      params: {id},
      body,
      idempotencyKey,
    }),
  cancelRtv: (id: string, expectedVersion: number, reason: string, idempotencyKey: string) => op('POST /v1/wms/quarantine/vendor-returns/{id}/cancel').call<VendorReturn>({params: {id}, body: {expectedVersion, reason}, idempotencyKey}),
  rtvPdf: (id: string): Promise<FileResult> =>
    op('GET /v1/wms/quarantine/vendor-returns/{id}/pdf').file({
      params: {id},
    }),

  sorDue: (f: {warehouseId?: string; vendorId?: string; dueWithin?: number}, cursor: string | undefined, limit = 20, o: Sig = {}) =>
    op('GET /v1/wms/vendors/sor-returns-due').page<SorDue>({
      query: q({...f, cursor, limit}),
      signal: o.signal,
    }) as Promise<Page<SorDue>>,
};
