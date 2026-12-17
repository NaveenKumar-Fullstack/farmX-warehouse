/**
 * Module 02 Inbound — put-away (warehouse-service features/floor, D-74 W8 + D-78).
 * Tasks come from the GRN (unlabelled lines) and label completion. Steps on the panel:
 * scan items → choose bin (suggested or approved override) → scan bin → confirm.
 * Reads inventory.view · steps inventory.receive · create / assign / cancel putaway.assign.
 * Approve / reject an override (putaway.approve) belongs to the approver and is not shown here.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};

export const STORAGE_CLASSES = ['AMB', 'AMB_CTL', 'CC_REF', 'CC_FRZ', 'HAZ'] as const;
export type StorageClass = (typeof STORAGE_CLASSES)[number];
export const TASK_STATUSES = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_APPROVAL', 'DONE', 'CANCELLED'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type Priority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export const MANUAL_REASONS = ['QR_DAMAGED', 'QR_MISSING', 'SCANNER_FAULT', 'OTHER'] as const;
export type ManualReason = (typeof MANUAL_REASONS)[number];
export const OVERRIDE_REASONS = ['SUGGESTED_FULL', 'SUGGESTED_BLOCKED', 'CLOSER_BIN', 'CONSOLIDATE', 'DAMAGED_BIN', 'OTHER'] as const;
export type OverrideReason = (typeof OVERRIDE_REASONS)[number];

export interface BinRef {
  id: string;
  code: string | null;
}
/** WmsFloorTask — the same row for put-away, replenishment and bin transfer. */
export interface FloorTask {
  id: string;
  taskNo: string;
  kind: 'PUTAWAY' | 'REPLENISH' | 'BIN_TRANSFER';
  warehouseId: string;
  cnNo: string | null;
  grnNo: string | null;
  dueAt: string | null;
  overdue: boolean;
  note: string | null;
  receiptId: string | null;
  lineNo: number | null;
  product: {variantId: string; sku: string | null; name: string | null; packLabel: string | null; imageUrl: string | null};
  batch: {id: string; batchNo: string | null; expiry: string | null};
  qty: number;
  scannedQty: number;
  movedQty: number;
  storageClass: string;
  coldChain: boolean;
  priority: Priority;
  status: TaskStatus;
  stepLabel: string;
  assignee: {id: string; name: string | null} | null;
  sourceBin: BinRef | null;
  destBin: BinRef | null;
  allocatedBin: BinRef | null;
  usedAlternate: boolean;
  binVerified: boolean;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  version: number;
}
export interface PutawayApproval {
  id: string;
  approvalNo: string;
  type: 'OVERRIDE' | 'DEVIATION';
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  binId: string;
  reasonCode: string;
  note: string | null;
  requestedAt: string;
  decidedAt: string | null;
  decisionNote: string | null;
  task: {id: string; taskNo: string | null; qty: number | null};
  bin: {id: string; code: string | null; zone: string | null};
  approverPermission: string;
}
export type Step = 'SCAN_ITEMS' | 'ALLOCATE_BIN' | 'VERIFY_BIN' | 'CONFIRM' | 'APPROVAL' | 'DONE' | 'CANCELLED' | 'SCAN_SOURCE';
export interface TaskDetail extends FloorTask {
  temperature: {minC: number | null; maxC: number | null; label: string; liveC: null};
  steps: {step: Step; label: string; done: boolean}[];
  current: {step: Step; label: string};
  claimedUnits: number;
  scans: {at: string; step: string; code: string; method: string; ok: boolean; reason: string | null; qty: number | null}[];
  approvals: PutawayApproval[];
}
export interface Summary {
  awaiting: number;
  coldStorage: number;
  assigned: number;
  readyToScan: number;
  inProgress: number;
  pendingApproval: number;
  completed: number;
  exceptions: number;
  delta?: {previous: number; changePct: number | null; basis: 'YESTERDAY'};
}
export interface BinOffer {
  bin: {id: string; code: string; path: string; binType: string; zone: {code?: string; name?: string; [k: string]: unknown}};
  checks: {key: string; ok: boolean}[];
  before: {units: number; kg: number; m3: number};
  after: {units: number; kg: number | null; m3: number | null};
  max: {units: number | null; kg: number; m3: number};
  occupiedPctAfter: number | null;
  strategy: string | null;
  required: number;
  tempAllowed: string[];
  rank?: number;
}
export interface ScanOut {
  scannedQty: number;
  remaining: number;
  added: number;
  kind: 'UNIT' | 'PARENT' | 'BATCH';
  batch: {id: string; no: string; expiry: string | null};
}
export interface Effect {
  bin: BinRef | null;
  qty: number;
  binUsedBefore: number;
  binUsedAfter: number;
  maxUnits: number | null;
  onQcHold: number;
  releasedInBin: number;
  availableAfterQc: number;
  statusAfter: string;
}
export interface ConfirmOut {
  taskId: string;
  taskNo: string;
  status: string;
  at: string | null;
  binId: string | null;
  binCode: string | null;
  qty: number;
  qualityStatus: 'QC_HOLD' | 'AVAILABLE' | 'MIXED';
  usedAlternate: boolean;
}
export interface Strategy {
  warehouseId: string;
  version: number;
  auditNo: string | null;
  updatedAt: string | null;
  isDefault: boolean;
  rules: {type: string; priority: number; enabled: boolean; name: string; condition: string; params?: Record<string, unknown>}[];
  catalogue: string[];
  note?: string;
}
export interface TaskFilter {
  warehouseId?: string;
  status?: string;
  storageClass?: StorageClass;
  q?: string;
  grnNo?: string;
  receiptId?: string;
  receiptDate?: string;
  assigneeId?: string;
}

export const putawayRepository = {
  tasks: (f: TaskFilter, page: number, limit: number, o: Sig = {}): Promise<Page<FloorTask>> => op('GET /v1/wms/putaway/tasks').page<FloorTask>({query: {...f, page, limit}, signal: o.signal}),
  summary: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/putaway/tasks/summary').call<Summary>({query: {warehouseId}, signal: o.signal}),
  task: (id: string, o: Sig = {}) => op('GET /v1/wms/putaway/tasks/{id}').call<TaskDetail>({params: {id}, signal: o.signal}),
  create: (body: {receiptId: string; lineNo: number}, idempotencyKey: string) => op('POST /v1/wms/putaway/tasks').call<FloorTask>({body, idempotencyKey}),
  assign: (id: string, body: {assigneeId?: string; priority?: Priority; dueAt?: string | null; note?: string | null; expectedVersion: number}, idempotencyKey: string) =>
    op('PATCH /v1/wms/putaway/tasks/{id}').call<FloorTask>({params: {id}, body, idempotencyKey}),
  start: (id: string, idempotencyKey: string) => op('POST /v1/wms/putaway/tasks/{id}/start').call<FloorTask>({params: {id}, idempotencyKey}),
  cancel: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/putaway/tasks/{id}/cancel').call<FloorTask>({params: {id}, body: {reason}, idempotencyKey}),
  scan: (id: string, body: {code: string; method?: 'SCAN' | 'MANUAL'; reasonCode?: ManualReason}, idempotencyKey: string) => op('POST /v1/wms/putaway/tasks/{id}/scan').call<ScanOut>({params: {id}, body, idempotencyKey}),
  suggest: (id: string, idempotencyKey: string) => op('POST /v1/wms/putaway/tasks/{id}/suggest').call<BinOffer>({params: {id}, idempotencyKey}),
  bins: (id: string, limit = 10, o: Sig = {}) => op('GET /v1/wms/putaway/tasks/{id}/bins').call<BinOffer[]>({params: {id}, query: {limit}, signal: o.signal}),
  allocate: (id: string, binId: string, idempotencyKey: string) => op('POST /v1/wms/putaway/tasks/{id}/allocate').call<FloorTask>({params: {id}, body: {binId}, idempotencyKey}),
  requestOverride: (id: string, body: {type: 'OVERRIDE' | 'DEVIATION'; binId: string; reasonCode: OverrideReason; note?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/putaway/tasks/{id}/approvals').call<PutawayApproval>({params: {id}, body, idempotencyKey}),
  verifyBin: (id: string, body: {binCode: string; method?: 'SCAN' | 'MANUAL'; reasonCode?: ManualReason}, idempotencyKey: string) =>
    op('POST /v1/wms/putaway/tasks/{id}/verify-bin').call<FloorTask>({params: {id}, body, idempotencyKey}),
  preview: (id: string, o: Sig = {}) => op('GET /v1/wms/putaway/tasks/{id}/preview').call<Effect>({params: {id}, signal: o.signal}),
  confirm: (id: string, expectedVersion: number, idempotencyKey: string) => op('POST /v1/wms/putaway/tasks/{id}/confirm').call<ConfirmOut>({params: {id}, body: {expectedVersion, confirmedChecks: true}, idempotencyKey}),
  approvals: (f: {warehouseId?: string; status?: PutawayApproval['status']; page: number; limit: number}, o: Sig = {}) => op('GET /v1/wms/putaway/approvals').page<PutawayApproval>({query: f, signal: o.signal}),
  strategy: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/putaway/strategy').call<Strategy>({query: {warehouseId}, signal: o.signal}),
};
