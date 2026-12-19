/** Short picks (warehouse-service features/fulfilment) and private evidence uploads for picking and packing. */
import {op, opPath} from '@/api/op';
import type {Page, Query} from '@/api/types';
import {uploadFile} from '@/api/upload';

type Sig = AbortSignal | undefined;
type W = {idempotencyKey?: string};
const clean = (q: Record<string, unknown>): Query => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;

export const SHORT_REASONS = ['NOT_FOUND', 'DAMAGED', 'EXPIRED', 'WRONG_ITEM', 'QTY_MISMATCH', 'OTHER'] as const;
export type ShortReason = (typeof SHORT_REASONS)[number];
export type ShortStatus = 'OPEN' | 'REALLOCATED' | 'ESCALATED' | 'CANCELLED';
export interface ShortPick {
  id: string;
  spNo: string;
  status: ShortStatus;
  warehouseId: string;
  shipment: {id: string; shipmentNo: string | null};
  orderId: string | null;
  allocationId: string;
  lineNo: number;
  variant: {id: string; sku: string | null; name: string | null};
  batch: {id: string; batchNo: string | null; expiryDate: string | null};
  bin: {id: string; code: string | null} | null;
  expectedQty: number;
  shortQty: number;
  foundQty: number;
  reasonCode: ShortReason;
  note: string | null;
  evidenceKeys: string[];
  reportedBy: {userId: string; name: string | null} | null;
  resolvedBy: {userId: string; name: string | null} | null;
  resolvedAt: string | null;
  exceptionId: string | null;
  countId: string | null;
  version: number;
  createdAt: string;
}
export interface ShortPickDetail extends ShortPick {
  nextFefo: {positionId: string; batchId: string; batchNo: string; expiryDate: string | null; bin: {id: string; code: string | null} | null; available: number; proposedQty: number; recommended: boolean}[];
}

export const pickVerifyRepository = {
  shortPicks: (q: {warehouseId?: string; shipmentId?: string; status?: ShortStatus | 'all'; cursor?: string | null; limit?: number}, signal?: Sig): Promise<Page<ShortPick>> => op('GET /v1/wms/fulfilment/short-picks').page<ShortPick>({query: clean(q), signal}),
  shortPick: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/short-picks/{id}').call<ShortPickDetail>({params: {id}, signal}),
  /** inventory.pick */
  report: (shipmentId: string, body: {allocationId: string; shortQty: number; reasonCode: ShortReason; note?: string; evidenceKeys?: string[]}, w: W = {}) =>
    op('POST /v1/wms/fulfilment/shipments/{id}/short-picks').call<ShortPick>({params: {id: shipmentId}, body, ...w}),
  /** fulfilment.supervise, not the reporter. Without positionId the next FEFO lot is used. */
  reallocate: (id: string, body: {expectedVersion: number; positionId?: string; reason?: string}, w: W = {}) => op('POST /v1/wms/fulfilment/short-picks/{id}/reallocate').call<ShortPick>({params: {id}, body, ...w}),
  /** fulfilment.supervise, not the reporter. */
  escalate: (id: string, body: {note: string; expectedVersion: number}, w: W = {}) => op('POST /v1/wms/fulfilment/short-picks/{id}/escalate').call<ShortPick>({params: {id}, body, ...w}),
  /** The reporter (inventory.pick) or a supervisor. */
  cancel: (id: string, body: {note?: string; expectedVersion: number}, w: W = {}) => op('POST /v1/wms/fulfilment/short-picks/{id}/cancel').call<ShortPick>({params: {id}, body, ...w}),
  /** Photo or PDF, up to 10 MB, stored privately; the key goes into evidenceKeys / photoKeys. */
  upload: (file: File) => uploadFile<{key: string; fileName: string | null}>(`${opPath('POST /v1/upload')}?purpose=wms_evidence`, file),
};
