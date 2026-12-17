/**
 * Action Center, My Team and the Assign Team Task wizard (D-78 N01 / N02 / N03 / D12): team
 * summary and tasks, reassignment through each task type's own route, my tasks, approvals inbox,
 * refill (restock) requests. Writes send an Idempotency-Key; version-checked writes send
 * expectedVersion (409 VERSION_CONFLICT → the screen reloads).
 */
import {op, opPath} from '@/api/op';
import type {Page} from '@/api/types';
import {uploadFile} from '@/api/upload';

type Sig = {signal?: AbortSignal};

// ── team (N01 / N02 / D12) ───────────────────────────────────────────────────
export type TeamTaskType = 'PICK' | 'PUTAWAY' | 'REPLENISH' | 'BIN_TRANSFER' | 'COUNT' | 'GENERAL';
export type TeamTaskStatus = 'OPEN' | 'IN_PROGRESS' | 'NEEDS_REVIEW' | 'DONE' | 'CANCELLED';
export type TeamTaskPriority = 'URGENT' | 'HIGH' | 'STANDARD';
export interface TeamSummary {
  team: {total: number; onShift: number; byRole: {roleKey: string; roleName: string; count: number}[]};
  tasks: {open: number; inProgress: number; needsReview: number; completedToday: number; slaAtRisk: number; byArea: {area: string; open: number; done: number; donePct: number | null}[]};
  shifts: {shiftId: string; name: string; start: string; end: string; onNow: boolean; planned: number; present: number | null}[];
}
export interface TeamTaskRow {
  taskId: string;
  taskNo: string;
  type: TeamTaskType;
  title: string;
  refNo: string | null;
  assignee: {id: string; name: string | null; roleName: string | null} | null;
  priority: TeamTaskPriority | string;
  status: TeamTaskStatus | string;
  dueAt: string | null;
  slaState: 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE' | null;
  deepLink: string | null;
  version: number;
}
export interface TeamTask {
  id: string;
  taskNo: string;
  warehouseId: string;
  type: 'GENERAL';
  title: string;
  description: string | null;
  items: {label: string; qty: number | null; done: boolean}[];
  documents: {mime: string; sizeBytes: number; url: string}[];
  refNo: string | null;
  assignee: {id: string; name: string | null; roleName: string | null} | null;
  priority: TeamTaskPriority;
  status: TeamTaskStatus;
  dueAt: string | null;
  slaState: string | null;
  cancelReason: string | null;
  version: number;
}
export interface TeamTaskFilter {
  warehouseId: string;
  status?: TeamTaskStatus;
  type?: TeamTaskType;
  priority?: TeamTaskPriority;
  assigneeId?: string;
  q?: string;
  page: number;
  limit: number;
}
export interface TeamTaskInput {
  warehouseId: string;
  title: string;
  description?: string | null;
  items?: {label: string; qty: number | null; done?: boolean}[];
  documents?: string[];
  refNo?: string | null;
  assigneeId?: string | null;
  priority?: TeamTaskPriority;
  dueAt?: string | null;
}

/** Permission key that reassigns each task type (N02: "reassign uses each type's own route"). */
export const REASSIGN_KEY: Partial<Record<TeamTaskType, string>> = {PICK: 'fulfilment.manage', PUTAWAY: 'putaway.assign', COUNT: 'counts.manage', GENERAL: 'fulfilment.supervise'};

// ── my tasks / approvals / refill ───────────────────────────────────────────
export interface MyTask {
  source: 'PICK' | 'PUTAWAY' | 'REPLENISH' | 'BIN_TRANSFER' | 'COUNT' | string;
  id: string;
  taskNo: string;
  warehouseId: string;
  status: string;
  priority: string;
  label: string;
  dueAt: string | null;
  createdAt: string;
  completedAt: string | null;
  deepLink: string | null;
}
export interface MyTasks {
  open: MyTask[];
  doneToday: MyTask[];
  future: Record<string, string>;
}
export interface MyStats {
  day: string;
  assigned: number;
  done: number;
  completionPct: number | null;
  byKind: Record<string, {assigned: number; done: number}>;
  quota: unknown;
  accuracyPct: unknown;
}
export type InboxSubject = 'STOCK_ADJUSTMENT' | 'RECEIVING_VARIANCE' | 'DEBIT_NOTE' | 'GRN' | 'RESTOCK' | 'WRITE_OFF' | 'TRANSFER_CLAIM' | 'LABEL_REPRINT' | 'PUTAWAY_OVERRIDE' | 'GATE_OVERRIDE';
export type InboxStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export interface ApprovalRow {
  subject: InboxSubject;
  id: string;
  refNo: string | null;
  title: string;
  warehouseId: string;
  requestedBy: {id: string; name: string | null};
  requestedAt: string;
  approverRole: string | null;
  status: InboxStatus;
  decidedAt: string | null;
  deepLink: string | null;
}
export interface RestockRow {
  id: string;
  requestNo: string;
  type: 'PROCUREMENT' | 'TRANSFER';
  typeLabel: string;
  destination: {id: string; code?: string | null; name: string | null};
  source: {id: string; code?: string | null; name: string | null} | null;
  requiredBy: string | null;
  status: string;
  statusLabel: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  products: number;
  requestedPacks: number;
  createdAt: string;
}
export interface RestockInput {
  type: 'PROCUREMENT' | 'TRANSFER';
  destWarehouseId: string;
  sourceWarehouseId?: string;
  vendorId?: string;
  requiredBy: string;
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  notes?: string | null;
  lines: {variantId: string; requestedQty: number}[];
}
export interface ProductHit {
  variantId: string;
  sku: string | null;
  name: string;
  available: number;
}
export interface VendorHit {
  id: string;
  code?: string | null;
  name: string | null;
}

export const commandRepository = {
  teamSummary: (warehouseId: string, o: Sig = {}) => op('GET /v1/wms/team/summary').call<TeamSummary>({query: {warehouseId}, signal: o.signal}),
  teamTasks: (f: TeamTaskFilter, o: Sig = {}): Promise<Page<TeamTaskRow>> => op('GET /v1/wms/team/tasks').page<TeamTaskRow>({query: {...f}, signal: o.signal}),
  teamTask: (id: string, o: Sig = {}) => op('GET /v1/wms/team/tasks/{id}').call<TeamTask>({params: {id}, signal: o.signal}),
  createTeamTask: (body: TeamTaskInput, idempotencyKey: string) => op('POST /v1/wms/team/tasks').call<TeamTask>({body, idempotencyKey}),
  updateTeamTask: (id: string, body: Partial<Omit<TeamTaskInput, 'warehouseId' | 'documents'>> & {status?: TeamTaskStatus; note?: string | null; expectedVersion: number}, idempotencyKey: string) =>
    op('PATCH /v1/wms/team/tasks/{id}').call<TeamTask>({params: {id}, body, idempotencyKey}),
  cancelTeamTask: (id: string, reason: string, expectedVersion: number, idempotencyKey: string) => op('POST /v1/wms/team/tasks/{id}/cancel').call<TeamTask>({params: {id}, body: {reason, expectedVersion}, idempotencyKey}),
  /** Task documents: media receipt (purpose wms_document) for `documents[]`. */
  uploadTaskDocument: (file: File) => uploadFile<{receipt: string}>(`${opPath('POST /v1/upload')}?purpose=wms_document`, file),

  /** Reassign one task row through its type's route. REPLENISH / BIN_TRANSFER have no reassign route. */
  reassign: (row: TeamTaskRow, assigneeId: string, idempotencyKey: string): Promise<unknown> => {
    const expectedVersion = row.version;
    switch (row.type) {
      case 'PICK':
        return op('PATCH /v1/wms/fulfilment/tasks/{taskId}').call({params: {taskId: row.taskId}, body: {assigneeUserId: assigneeId, expectedVersion}, idempotencyKey});
      case 'PUTAWAY':
        return op('PATCH /v1/wms/putaway/tasks/{id}').call({params: {id: row.taskId}, body: {assigneeId, expectedVersion}, idempotencyKey});
      case 'COUNT':
        return op('POST /v1/wms/counts/{id}/assign').call({params: {id: row.taskId}, body: {counterId: assigneeId}, idempotencyKey});
      case 'GENERAL':
        return op('PATCH /v1/wms/team/tasks/{id}').call({params: {id: row.taskId}, body: {assigneeId, expectedVersion}, idempotencyKey});
      default:
        return Promise.reject(new Error(`No reassign route for ${row.type} tasks`));
    }
  },

  myTasks: (warehouseId: string | undefined, o: Sig = {}) => op('GET /v1/wms/floor/my-tasks').call<MyTasks>({query: {warehouseId}, signal: o.signal}),
  myStats: (warehouseId: string | undefined, o: Sig = {}) => op('GET /v1/wms/floor/my-stats').call<MyStats>({query: {warehouseId}, signal: o.signal}),

  approvals: (f: {warehouseId?: string; status?: InboxStatus; subject?: InboxSubject; page: number; limit: number}, o: Sig = {}) => op('GET /v1/wms/approvals/inbox').page<ApprovalRow>({query: {...f}, signal: o.signal}),

  restockRequests: (f: {warehouseId?: string; mine?: boolean; page: number; limit: number}, o: Sig = {}) => op('GET /v1/wms/stock/restock-requests').page<RestockRow>({query: {...f}, signal: o.signal}),
  createRestock: (body: RestockInput, idempotencyKey: string) => op('POST /v1/wms/stock/restock-requests').call<RestockRow>({body, idempotencyKey}),
  submitRestock: (id: string, idempotencyKey: string) => op('POST /v1/wms/stock/restock-requests/{id}/submit').call<RestockRow>({params: {id}, idempotencyKey}),
  restockPrefill: (warehouseId: string, variantIds: string[], o: Sig = {}) =>
    op('GET /v1/wms/stock/restock-requests/prefill').call<{variantId: string; suggestedQty: number; available: number}[]>({query: {warehouseId, variantIds: variantIds.join(',')}, signal: o.signal}),
  searchProducts: async (warehouseId: string | undefined, text: string, o: Sig = {}): Promise<ProductHit[]> =>
    (await op('GET /v1/wms/stock/products/search').page<ProductHit>({query: {warehouseId, q: text, limit: 10}, signal: o.signal})).items,
  /** One product (refill deep link from Real-time Stock). */
  product: async (variantId: string): Promise<ProductHit> => {
    const v = await op('GET /v1/wms/stock/products/{variantId}').call<{variantId?: string; sku?: string | null; name?: string; available?: number; totals?: {available?: number}}>({params: {variantId}});
    return {variantId, sku: v.sku ?? null, name: v.name ?? variantId, available: v.available ?? v.totals?.available ?? 0};
  },
  vendors: async (text: string, o: Sig = {}): Promise<VendorHit[]> => (await op('GET /v1/wms/vendors').page<VendorHit>({query: {q: text, limit: 10}, signal: o.signal})).items,
};
