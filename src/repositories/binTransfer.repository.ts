/**
 * Shared floor moves (warehouse-service features/floor): bin transfers (BT-) and replenishment (RP-).
 * Used by Module 02D (Storage) and 03A. Reads inventory.view · writes floor.move. Creates, complete and
 * confirm take an Idempotency-Key; the scan routes are rate-limited.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';
import type {FloorTask} from './putaway.repository';

type Sig = {signal?: AbortSignal};

export interface MoveTask extends FloorTask {
  card: {sourceAvailable: number; destCurrent: number; destMin: number | null; destMax: number | null; afterQty: number};
}
export interface MoveDetail extends MoveTask {
  sourceScanned: boolean;
  scans: {at: string; step: string; code: string; ok: boolean; reason: string | null}[];
}
export interface TransferInput {
  warehouseId: string;
  sourceBinId: string;
  destBinId: string;
  /** One batch… */
  batchId?: string;
  qty?: number;
  /** …or up to 20 batches of the same source bin (all or none). */
  lines?: {batchId: string; qty: number}[];
  remarks?: string;
}

export const binTransferRepository = {
  list: (f: {warehouseId?: string; status?: string; from?: string; to?: string; page: number; limit: number}, o: Sig = {}): Promise<Page<MoveTask>> =>
    op('GET /v1/wms/bin-transfers').page<MoveTask>({query: f, signal: o.signal}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/bin-transfers/{id}').call<MoveDetail>({params: {id}, signal: o.signal}),
  create: (body: TransferInput, idempotencyKey: string) => op('POST /v1/wms/bin-transfers').call<MoveTask | {lines: MoveTask[]; remarks: string | null}>({body, idempotencyKey}),
  scanSource: (id: string, body: {binCode: string; codes?: string[]}, idempotencyKey: string) => op('POST /v1/wms/bin-transfers/{id}/scan-source').call<MoveTask>({params: {id}, body, idempotencyKey}),
  scanDestination: (id: string, binCode: string, idempotencyKey: string) => op('POST /v1/wms/bin-transfers/{id}/scan-destination').call<MoveTask>({params: {id}, body: {binCode}, idempotencyKey}),
  confirm: (id: string, idempotencyKey: string) => op('POST /v1/wms/bin-transfers/{id}/confirm').call<MoveTask>({params: {id}, body: {}, idempotencyKey}),
  cancel: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/bin-transfers/{id}/cancel').call<MoveTask>({params: {id}, body: {reason}, idempotencyKey}),
};

export const replenishmentRepository = {
  /** Cursor paging only (no page / total on this route). */
  list: (f: {warehouseId?: string; status?: string}, cursor?: string, o: Sig = {}): Promise<Page<MoveTask>> =>
    op('GET /v1/wms/replenishment/tasks').page<MoveTask>({query: {...f, cursor, limit: 20}, signal: o.signal}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/replenishment/tasks/{id}').call<MoveDetail>({params: {id}, signal: o.signal}),
  create: (body: {warehouseId: string; destBinId: string; variantId?: string; sourceBinId?: string; qty?: number}, idempotencyKey: string) =>
    op('POST /v1/wms/replenishment/tasks').call<MoveTask>({body, idempotencyKey}),
  scanSource: (id: string, body: {binCode: string; codes?: string[]}, idempotencyKey: string) => op('POST /v1/wms/replenishment/tasks/{id}/scan-source').call<MoveTask>({params: {id}, body, idempotencyKey}),
  scanDestination: (id: string, binCode: string, idempotencyKey: string) => op('POST /v1/wms/replenishment/tasks/{id}/scan-destination').call<MoveTask>({params: {id}, body: {binCode}, idempotencyKey}),
  complete: (id: string, qty: number | undefined, idempotencyKey: string) => op('POST /v1/wms/replenishment/tasks/{id}/complete').call<MoveTask>({params: {id}, body: qty ? {qty} : {}, idempotencyKey}),
  cancel: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/replenishment/tasks/{id}/cancel').call<MoveTask>({params: {id}, body: {reason}, idempotencyKey}),
};
