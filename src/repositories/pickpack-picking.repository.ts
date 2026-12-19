/**
 * Picking floor (warehouse-service features/fulfilment): P&P summary, recent scans, the pick lines of one
 * task in walking order, scan / confirm / complete. Task and stage lists are in fulfilment-flow.repository.
 * Picking has no "start" call: the first pick (scan or confirm) moves ALLOCATED / ASSIGNED to PICKING and
 * the task to IN_PROGRESS.
 */
import {op} from '@/api/op';
import type {Page, Query} from '@/api/types';
import type {PickPlanLine, ShipmentPriority, ShipmentStatus, TaskStatus, TaskView} from './fulfilment-flow.types';

type Sig = AbortSignal | undefined;
type W = {idempotencyKey?: string};
const clean = (q: Record<string, unknown>): Query => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;

export interface PnpSummary {
  date: string;
  from: string;
  to: string;
  picking: {readyToPick: number; assigned: number; inProgress: number; activePickers: number; activeWaves: number; openShortPicks: number};
  packing: {awaitingPack: number; inQc: number; ready: number};
  today: {itemsPicked: number; itemsPacked: number; scansOk: number; scansBad: number; scanAccuracyPct: number | null; avgPickToPackMin: number | null; qcFirstPassPct: number | null};
  packingAccuracyPct: number | null;
  reworks: number;
  taskDistribution: {type: string; count: number}[];
  productivity: {bucket: string; picked: number; packed: number}[];
  delta: {previous: {itemsPicked: number; itemsPacked: number; packingAccuracyPct: number | null}; changePct: {itemsPicked: number | null; itemsPacked: number | null}; basis: string};
  asOf: string;
}
export interface RecentScan {
  id: string;
  at: string;
  warehouseId: string;
  stage: 'PICK' | 'PACK' | 'LOAD' | string;
  result: string;
  code: string | null;
  binCode: string | null;
  qty: number | null;
  shipmentId: string | null;
  userId: string | null;
  ok: boolean;
  user: {userId: string; name: string | null} | null;
}
export interface PickLine extends PickPlanLine {
  binId: string | null;
  remaining: number;
}
export interface PickLines {
  taskId: string;
  taskNo: string;
  status: TaskStatus;
  assigneeUserId: string | null;
  pickBatchId: string | null;
  deadlineAt: string | null;
  shipmentId: string;
  shipmentNo: string;
  shipmentStatus: ShipmentStatus;
  priority: ShipmentPriority;
  holdActive: boolean;
  /** Walking order. */
  lines: PickLine[];
  totals: {lines: number; units: number; picked: number};
}
export interface PickPath {
  shipmentId: string;
  shipmentNo: string;
  stopCount: number;
  units: number;
  stops: {
    seq: number;
    binId: string | null;
    binCode: string | null;
    zone: {id: string; code: string | null; name: string | null} | null;
    lines: {allocationId: string; sku: string | null; name: string | null; batchNo: string | null; expiryDate: string | null; pallet: string | null; remaining: number}[];
  }[];
}
export type PickScanBody = {allocationId: string; binCode: string; code: string; qty?: number};
export interface PickScanResult {
  result: string;
  allocationId: string;
  qty: number;
  picked: number;
  remaining: number;
  lineDone: boolean;
  shipmentStatus: ShipmentStatus;
}
/** `details` of a refused scan (409). */
export interface ScanRefusal {
  reason?: string;
  expected?: {binCode?: string | null; sku?: string | null; batchNo?: string | null; remaining?: number | null};
}
/** State after a pick / complete / stage command. */
export interface ShipmentState {
  id: string;
  shipmentNo: string;
  status: ShipmentStatus;
  qcPassedAt: string | null;
  palletCount: number | null;
  lines: {lineNo: number; variantId: string; ordered: number; allocated: number; picked: number; packed: number}[];
  version: number;
}

export const pickPackPickingRepository = {
  /** fulfilment.view. Range up to 92 days; the counters of "now" ignore it. */
  summary: (q: {warehouseId?: string; from?: string; to?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/pnp/summary').call<PnpSummary>({query: clean(q), signal}),
  scans: (q: {warehouseId?: string; stage?: 'PICK' | 'PACK' | 'LOAD'; cursor?: string | null; limit?: number}, signal?: Sig): Promise<Page<RecentScan>> => op('GET /v1/wms/fulfilment/scans/recent').page<RecentScan>({query: clean(q), signal}),
  pickLines: (taskId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/tasks/{taskId}/pick-lines').call<PickLines>({params: {taskId}, signal}),
  pickPath: (shipmentId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/pick-path').call<PickPath>({params: {id: shipmentId}, signal}),
  /** inventory.pick. Checks bin, then item / batch, then quantity. `qty` is for barcodes only (a unit QR is always 1). */
  scan: (shipmentId: string, body: PickScanBody, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/pick/scan').call<PickScanResult>({params: {id: shipmentId}, body, ...w}),
  /** inventory.pick. Confirm quantities without a scan. */
  pick: (shipmentId: string, lines: {allocationId: string; qty: number}[], w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/pick').call<ShipmentState>({params: {id: shipmentId}, body: {lines}, ...w}),
  /** inventory.pick. Every unit picked and no open short pick; PICKING moves to PACKING. */
  complete: (shipmentId: string, note: string | undefined, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/pick/complete').call<ShipmentState>({params: {id: shipmentId}, body: note ? {note} : {}, ...w}),
  /** The task's assignee or a supervisor. */
  tick: (taskId: string, key: string, done: boolean, w: W = {}) => op('PUT /v1/wms/fulfilment/tasks/{taskId}/checklist/{key}').call<TaskView>({params: {taskId, key}, body: {done}, ...w}),
};
