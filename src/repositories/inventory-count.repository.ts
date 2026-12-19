/**
 * Module 03 Inventory (Prompt 03B): cycle counts (03.12 / 03.15–03.17, 03.32–03.48), reconciliation session (D6)
 * and stock adjustments (03.14). Reads inventory.view. Count writes: counts.manage (create, assign, freeze,
 * unfreeze, cancel, schedules, recount) or counts.count (pause, resume, progress, submit, recount submit).
 * Adjustment request inventory.adjust; approve / reject needs the tier's GLOBAL admin key, so the panel never
 * shows it. Every write sends an Idempotency-Key; schedule edits send expectedVersion.
 */
import {op} from '@/api/op';
import type {Page} from '@/api/types';

type Sig = {signal?: AbortSignal};
const q = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Partial<T>;
const wh = (warehouseId?: string) => (warehouseId ? {warehouseId} : {});

export const COUNT_TYPES = ['BIN', 'RACK', 'ZONE', 'SKU', 'ABC'] as const;
export type CountType = (typeof COUNT_TYPES)[number];
export const COUNT_STATUSES = ['SCHEDULED', 'FROZEN', 'IN_PROGRESS', 'VARIANCE', 'RECOUNT', 'PENDING_APPROVAL', 'COMPLETED', 'CANCELLED'] as const;
export type CountStatus = (typeof COUNT_STATUSES)[number];
export const OPEN_STATUSES: CountStatus[] = ['SCHEDULED', 'FROZEN', 'IN_PROGRESS', 'VARIANCE', 'RECOUNT', 'PENDING_APPROVAL'];
export const ABC = ['A', 'B', 'C'] as const;
export type Abc = (typeof ABC)[number];
export const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY'] as const;
export type Frequency = (typeof FREQUENCIES)[number];
type Person = {id: string; name: string | null};

export interface CountTask {
  id: string;
  countNo: string;
  warehouseId: string;
  countType: CountType;
  scopeLabel: string;
  binCount: number;
  blind: boolean;
  abcClass: Abc | null;
  status: CountStatus;
  counter: Person | null;
  counters: Person[];
  paused: boolean;
  pausedAt: string | null;
  itemsToCount: number | null;
  systemUnits: number | null;
  category: Person | null;
  dueAt: string | null;
  scheduleId: string | null;
  createdAt: string;
  version: number;
}
export interface CountDetail extends CountTask {
  scope: Record<string, unknown>;
  binIds: string[];
  frozenBins: number;
  remarks: string | null;
  pauseReason: string | null;
  pausedBy: string | null;
  frozenAt: string | null;
  startedAt: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  recountCount: number;
  adjustmentId: string | null;
  recounts: {id: string; recountNo: string; counterId: string; status: 'OPEN' | 'SUBMITTED' | 'CANCELLED'; lines: number; submittedAt: string | null}[];
}
export interface CountLine {
  id: string;
  lineNo: number;
  bin: {id: string; code: string | null};
  product: {variantId: string; sku: string | null; name: string | null};
  batch: {id: string; batchNo: string | null; expiry: string | null};
  status: string;
  unexpected: boolean;
  /** null in a blind count (counter view; the server leaves it out). */
  systemQty: number | null;
  countedQty: number | null;
  recountQty: number | null;
}
/** GET …/lines and PUT …/progress. */
export interface CountSheet {
  count: Pick<CountDetail, 'id' | 'countNo' | 'status' | 'blind'> & {systemQtyHidden: boolean};
  lines: CountLine[];
}
export type Tier = {tier: number; permission: string; label: string};
export interface VarianceLine extends CountLine {
  counted: number | null;
  variance: number;
  variancePct: number | null;
  value: number;
  tier: Tier | null;
  needsRecount: boolean;
}
export interface Variance {
  count: CountDetail;
  lines: VarianceLine[];
  totals: {lines: number; varianceLines: number; units: number; net: number; value: number; tier: Tier | null};
}
export interface CountKpis {
  scheduled: number;
  inProgress: number;
  variance: number;
  pendingApproval: number;
  paused: number;
  dueThisWeek: number;
  overdue: number;
  totalUnits: number;
  abcFocusPct: number | null;
  completed7d: number;
  delta: {previous: number; changePct: number | null; basis: 'PREVIOUS_PERIOD'};
}
export interface Schedule {
  id: string;
  warehouseId: string;
  name: string;
  abcClass: Abc | null;
  zoneId: string | null;
  frequency: Frequency;
  nextCountAt: string;
  blind: boolean;
  counterId: string | null;
  active: boolean;
  lastCountId: string | null;
  version: number;
  runsInMonth?: string[];
}
export type ScheduleInput = {name?: string; abcClass?: Abc | null; zoneId?: string | null; frequency?: Frequency; nextCountAt?: string; blind?: boolean; counterId?: string | null; active?: boolean};
export type FreezePreview = {warehouseId: string; bins: number; activePicks: number; openAllocations: number; openFloorTasks: number; alreadyFrozen: string[]; blockers: 'ALREADY_FROZEN'[]; note: string};
export type CountSettings = {freezeUntil: 'APPROVAL' | 'SUBMIT'; freezeMaxHours: number; maxRecounts: number};
export type CountFilter = {warehouseId?: string; status?: string; abcClass?: Abc; q?: string; from?: string; to?: string; zoneId?: string; categoryId?: string};
export type CreateCountInput = {
  warehouseId: string;
  countType: CountType;
  scope: {binIds?: string[]; rackId?: string; zoneId?: string; variantId?: string; abcClass?: Abc};
  counterId?: string;
  counterIds?: string[];
  blind?: boolean;
  dueAt?: string;
  remarks?: string;
};
export type SubmitLine = {lineId: string; countedQty: number} | {binCode: string; code: string; countedQty: number};

export const countRepository = {
  kpis: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/counts/kpis').call<CountKpis>({query: wh(warehouseId), signal: o.signal}),
  /** `page` with total; COMPLETED / CANCELLED need from + to (IST days, ≤ 92). */
  list: (f: CountFilter, page: number, limit: number, o: Sig = {}): Promise<Page<CountTask>> => op('GET /v1/wms/counts').page<CountTask>({query: {...q(f), page, limit}, signal: o.signal}),
  get: (id: string, o: Sig = {}) => op('GET /v1/wms/counts/{id}').call<CountDetail>({params: {id}, signal: o.signal}),
  /** The server wraps the lines with a short count header; the screens only need the lines. */
  lines: async (id: string, o: Sig = {}) => (await op('GET /v1/wms/counts/{id}/lines').call<CountSheet>({params: {id}, signal: o.signal})).lines,
  /** The variance answer carries only a short count header, so the full count is read with it. */
  variance: async (id: string, o: Sig = {}): Promise<Variance> => {
    const [count, v] = await Promise.all([
      op('GET /v1/wms/counts/{id}').call<CountDetail>({params: {id}, signal: o.signal}),
      op('GET /v1/wms/counts/{id}/variance').call<Omit<Variance, 'count'> & {count: Partial<CountDetail>}>({params: {id}, signal: o.signal}),
    ]);
    return {...v, count: {...count, ...v.count}};
  },
  freezePreview: (f: {countId?: string; warehouseId?: string; binIds?: string[]}, o: Sig = {}) => op('GET /v1/wms/counts/freeze-preview').call<FreezePreview>({query: q(f), signal: o.signal}),
  settings: (warehouseId?: string, o: Sig = {}) => op('GET /v1/wms/counts/settings').call<CountSettings>({query: wh(warehouseId), signal: o.signal}),
  schedules: (warehouseId: string | undefined, month?: string, o: Sig = {}) => op('GET /v1/wms/counts/schedules').call<Schedule[]>({query: q({warehouseId, month}), signal: o.signal}),

  create: (body: CreateCountInput, idempotencyKey: string) => op('POST /v1/wms/counts').call<CountDetail>({body, idempotencyKey}),
  assign: (id: string, body: {counterId?: string; counterIds?: string[]; remarks?: string}, idempotencyKey: string) => op('POST /v1/wms/counts/{id}/assign').call<CountDetail>({params: {id}, body, idempotencyKey}),
  freeze: (id: string, remarks: string | undefined, idempotencyKey: string) => op('POST /v1/wms/counts/{id}/freeze').call<CountDetail>({params: {id}, body: q({remarks}), idempotencyKey}),
  unfreeze: (id: string, remarks: string, idempotencyKey: string) => op('POST /v1/wms/counts/{id}/unfreeze').call<CountDetail>({params: {id}, body: {remarks}, idempotencyKey}),
  cancel: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/counts/{id}/cancel').call<CountDetail>({params: {id}, body: {reason}, idempotencyKey}),
  pause: (id: string, reason: string, idempotencyKey: string) => op('POST /v1/wms/counts/{id}/pause').call<CountDetail>({params: {id}, body: {reason}, idempotencyKey}),
  resume: (id: string, idempotencyKey: string) => op('POST /v1/wms/counts/{id}/resume').call<CountDetail>({params: {id}, body: {}, idempotencyKey}),
  progress: (id: string, lines: {lineId: string; countedQty: number}[], idempotencyKey: string) => op('PUT /v1/wms/counts/{id}/progress').call<CountSheet>({params: {id}, body: {lines}, idempotencyKey}),
  submit: (id: string, body: {lines: SubmitLine[]; unexpected?: {binId: string; code: string; qty: number}[]; remarks?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/counts/{id}/submit').call<CountDetail>({params: {id}, body, idempotencyKey}),
  recount: (id: string, body: {counterId: string; lineIds?: string[]; remarks?: string}, idempotencyKey: string) => op('POST /v1/wms/counts/{id}/recount').call<CountDetail>({params: {id}, body, idempotencyKey}),
  submitRecount: (id: string, rcId: string, body: {lines: {lineId: string; countedQty: number}[]; remarks?: string}, idempotencyKey: string) =>
    op('POST /v1/wms/counts/{id}/recounts/{rcId}/submit').call<CountDetail>({params: {id, rcId}, body, idempotencyKey}),
  createSchedule: (body: ScheduleInput & {warehouseId: string; name: string; frequency: Frequency; nextCountAt: string}, idempotencyKey: string) =>
    op('POST /v1/wms/counts/schedules').call<Schedule>({body, idempotencyKey}),
  updateSchedule: (id: string, expectedVersion: number, body: ScheduleInput, idempotencyKey: string) =>
    op('PUT /v1/wms/counts/schedules/{id}').call<Schedule>({params: {id}, body: {...body, expectedVersion}, idempotencyKey}),
};

// ── Adjustments (03.14) ──
export const ADJUSTMENT_REASONS = ['CYCLE_COUNT', 'COUNT_DISCREPANCY', 'PHYSICAL_VARIANCE', 'DAMAGE_FOUND', 'SYSTEM_ERROR', 'FOUND_STOCK', 'LOST', 'SPOILAGE', 'EXPIRED', 'OTHER'] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];
export interface Adjustment {
  id: string;
  adjNo: string;
  warehouseId: string;
  lines: {positionId: string | null; status: string; delta: number; variantId: string; batchId: string; binId: string | null}[];
  totalUnits: number;
  cycleCountId: string | null;
  countLineIds: string[];
  approvalTier: number | null;
  requiredPermission: string | null;
  reasonCode: string;
  note: string | null;
  status: 'PENDING_APPROVAL' | 'APPLIED' | 'REJECTED';
  requestedBy: string;
  decidedBy: string | null;
  version: number;
  createdAt?: string;
}
export type AdjustmentInput = {
  warehouseId: string;
  reasonCode: AdjustmentReason;
  note?: string | null;
  reasonCategory?: string;
  lines?: {positionId: string; status?: string; delta: number}[];
  cycleCountId?: string;
  countLineIds?: string[];
};
export type ApprovalPreview = {subject: string; tier: number; approverLabel: string; permission: string};

export const adjustmentRepository = {
  list: (f: {warehouseId?: string; status?: Adjustment['status']}, page: number, limit: number, o: Sig = {}) =>
    op('GET /v1/wms/stock/adjustments').page<Adjustment>({query: {...q(f), page, limit}, signal: o.signal}),
  preview: (f: {units: number; pct?: number; value?: number}, o: Sig = {}) =>
    op('GET /v1/wms/stock/adjustments/approval-preview').call<ApprovalPreview>({query: q({subject: 'STOCK_ADJUSTMENT', ...f}), signal: o.signal}),
  create: (body: AdjustmentInput, idempotencyKey: string) => op('POST /v1/wms/stock/adjustments').call<Adjustment>({body: q(body), idempotencyKey}),
};
