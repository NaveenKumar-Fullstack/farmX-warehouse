/**
 * Order Fulfilment (Prompt 05A) on the Prompt 00 data layer. Every call is a contract op key
 * (src/api/generated/wms-ops.ts); shapes come from the service code (see fulfilment-flow.types.ts).
 *
 * Paging: routes that take `page` are called in page mode (meta.page + meta.total); cursor-only routes
 * (ops/orders, tasks, activity, backorders, exports, compliance queue) return meta.nextCursor for Load more.
 * Writes: only `POST shipments/{id}/assign` honours Idempotency-Key, but every write sends the key anyway
 * (harmless elsewhere). Optimistic locking is `expectedVersion` in the body; no route uses If-Match.
 */
import {op, opPath} from '@/api/op';
import {uploadFile} from '@/api/upload';
import type {Page, PageMeta, Query} from '@/api/types';
import type * as T from './fulfilment-flow.types';

type Sig = AbortSignal | undefined;
/** Page mode when `page` is set, cursor mode otherwise. */
export type Paging = {page?: number; cursor?: string | null; limit?: number};
const paging = (p: Paging = {}): Query => (p.page ? {page: p.page, limit: p.limit ?? 20} : {cursor: p.cursor ?? undefined, limit: p.limit ?? 20});
const clean = (q: Record<string, unknown>): Query => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== null)) as Query;
type W = {idempotencyKey?: string};

export const fulfilmentFlowRepository = {
  // ── Dashboard (W3.01). `channel` (D-78 C42) filters status-strip, status-mix and recent-orders only. ──
  statusStrip: (q: {warehouseId?: string; channel?: string; fresh?: boolean}, signal?: Sig) => op('GET /v1/wms/fulfilment/dashboard/status-strip').call<T.StatusStripData>({query: clean(q), signal}),
  kpis: (q: {warehouseId?: string; from?: string; to?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/dashboard/kpis').call<T.DashboardKpis>({query: clean(q), signal}),
  trend: (q: {warehouseId?: string; from?: string; to?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/dashboard/trend').call<T.TrendData>({query: clean(q), signal}),
  rate: (q: {warehouseId?: string; from?: string; to?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/dashboard/fulfilment-rate').call<T.FulfilmentRateData>({query: clean(q), signal}),
  statusMix: (q: {warehouseId?: string; from?: string; to?: string; channel?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/dashboard/status-mix').call<T.StatusMixData>({query: clean(q), signal}),
  recentOrders: (q: {warehouseId?: string; channel?: string; limit?: number}, signal?: Sig) => op('GET /v1/wms/fulfilment/dashboard/recent-orders').call<T.RecentOrdersData>({query: clean(q), signal}),
  opsStatus: (q: {warehouseId?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/dashboard/ops-status').call<T.OpsStatusData>({query: clean(q), signal}),
  /** Whole caller scope (the route takes no warehouseId). */
  warehousePerformance: (q: {from?: string; to?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/dashboard/warehouse-performance').call<{items: T.WarehousePerfRow[]}>({query: clean({...q, groupBy: 'warehouse'}), signal}),
  controlSummary: (q: {warehouseId?: string; from?: string; to?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/control/summary').call<T.ControlSummary>({query: clean(q), signal}),
  opsOrders: (q: {warehouseId?: string; tab?: 'all' | 'priority' | 'high_value' | 'delayed'}, cursor?: string | null, signal?: Sig): Promise<Page<T.OpsOrderRow, T.OpsOrdersMeta>> =>
    op('GET /v1/wms/fulfilment/ops/orders').page<T.OpsOrderRow, T.OpsOrdersMeta>({query: clean({...q, cursor, limit: 20}), signal}),
  navCounts: (q: {warehouseId?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/nav-counts').call<T.NavCounts>({query: clean(q), signal}),

  // ── Orders (W3.02 / W3.03) ──
  orderKpis: (q: {warehouseId?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/kpis').call<T.OrderKpis>({query: clean(q), signal}),
  orders: (f: T.OrderFilter, p: Paging, signal?: Sig): Promise<Page<T.OrderRow>> => op('GET /v1/wms/fulfilment/orders').page<T.OrderRow>({query: {...clean(f), ...paging(p)}, signal}),
  ordersCsv: (f: T.OrderFilter) => op('GET /v1/wms/fulfilment/orders/export.csv').file({query: clean(f), timeoutMs: 120_000}),
  filterOptions: (field: 'pin' | 'customer', q?: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/filter-options').call<T.FilterOption[]>({query: clean({field, q}), signal}),
  order: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}').call<T.OrderDetail>({params: {orderId}, signal}),
  orderCustomer: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/customer').call<T.OrderCustomer>({params: {orderId}, signal}),
  orderItems: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/items').call<T.OrderItem[]>({params: {orderId}, signal}),
  orderActivity: (orderId: string, cursor?: string | null, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/activity').page<T.OrderActivity>({params: {orderId}, query: clean({cursor, limit: 30}), signal}),
  orderAudit: (orderId: string, cursor?: string | null, signal?: Sig) =>
    op('GET /v1/wms/fulfilment/orders/{orderId}/audit').page<{id: string; actorUserId: string | null; action: string; reason: string | null; createdAt: string}>({params: {orderId}, query: clean({cursor, limit: 30}), signal}),
  shelfLife: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/shelf-life-check').call<T.ShelfLifeCheck>({params: {orderId}, signal}),

  // ── Allocation (W3.04 / W3.12) ──
  allocation: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/allocation').call<T.AllocationViewData>({params: {orderId}, signal}),
  candidates: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/allocation-candidates').call<T.AllocationCandidates>({params: {orderId}, signal}),
  allocationMap: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/allocation-map').call<T.AllocationMap>({params: {orderId}, signal}),
  /** fulfilment.reallocate (held globally). The saga runs before the answer; poll reallocation() while PENDING. */
  allocate: (orderId: string, body: T.AllocateBody, w: W = {}) => op('POST /v1/wms/fulfilment/orders/{orderId}/allocate').call<T.Reallocation>({params: {orderId}, body, ...w}),
  reallocation: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/reallocations/{id}').call<T.Reallocation>({params: {id}, signal}),

  // ── Shipment / FEFO (W3.05 / W3.13) ──
  shipment: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}').call<T.ShipmentHeader>({params: {id}, signal}),
  shipmentLines: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/lines').call<T.ShipmentLine[]>({params: {id}, signal}),
  lineLots: (id: string, lineNo: number, sort: 'fefo' | 'available' | 'bin' = 'fefo', signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/lines/{lineNo}/lots').call<T.LineLots>({params: {id, lineNo}, query: {sort}, signal}),
  allocations: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/allocations').call<T.AllocationView[]>({params: {id}, signal}),
  allocationSummary: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/allocation-summary').call<T.AllocationSummary>({params: {id}, signal}),
  pickPlan: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/pick-plan').call<T.PickPlan>({params: {id}, signal}),
  /** Empty body = auto-FEFO every line still to allocate. */
  reserve: (id: string, body: T.ReserveBody, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/allocations').call<T.ReserveResult>({params: {id}, body, ...w}),
  changeBatch: (id: string, body: {allocationId: string; positionId: string; qty?: number; reason: string}, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/allocations/change-batch').call<T.AllocationSummary>({params: {id}, body, ...w}),
  /** No body: lineNo and reason go in the query string. */
  release: (id: string, q: {lineNo?: number; reason?: string}, w: W = {}) => op('DELETE /v1/wms/fulfilment/shipments/{id}/allocations').call<T.AllocationSummary>({params: {id}, query: clean(q), ...w}),
  /** 05.07 Confirm & assign (Idempotency-Key, 24 h replay). */
  confirmAssign: (id: string, body: T.AssignBody, w: W = {}) => op('POST /v1/wms/fulfilment/shipments/{id}/assign').call<T.ConfirmAssignResult>({params: {id}, body, ...w}),

  // ── Tasks (W3.06) ──
  tasks: (f: T.TaskFilter, cursor?: string | null, signal?: Sig) => op('GET /v1/wms/fulfilment/tasks').page<T.TaskListItem>({query: clean({...f, cursor, limit: 20}), signal}),
  task: (taskId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/tasks/{taskId}').call<T.TaskView>({params: {taskId}, signal}),
  taskTemplate: (warehouseId?: string, signal?: Sig) => op('GET /v1/wms/fulfilment/task-templates/{type}').call<T.TaskTemplate>({params: {type: 'PICK_PACK'}, query: clean({warehouseId}), signal}),
  operators: (q: {warehouseId: string; workArea?: T.WorkArea; onShift?: boolean; q?: string}, signal?: Sig) =>
    op('GET /v1/wms/fulfilment/operators').call<{userId: string; name: string | null; roleLabel: string | null; onShift: boolean; openTasks: number; completedToday: number}[]>({query: clean(q), signal}),
  createTask: (shipmentId: string, body: {assigneeUserId: string; priority?: T.ShipmentPriority; deadlineAt?: string; note?: string | null}, w: W = {}) =>
    op('POST /v1/wms/fulfilment/shipments/{id}/tasks').call<{id: string; taskNo: string}>({params: {id: shipmentId}, body, ...w}),
  taskBatch: (body: {shipmentIds: string[]; assigneeUserId: string; priority?: T.ShipmentPriority; deadlineAt?: string}, w: W = {}) => op('POST /v1/wms/fulfilment/tasks/batch').call<T.TaskBatchResult>({body, ...w}),
  patchTask: (taskId: string, body: T.TaskPatch, w: W = {}) => op('PATCH /v1/wms/fulfilment/tasks/{taskId}').call<T.TaskView>({params: {taskId}, body, ...w}),

  // ── Processing (W3.07) ──
  processing: (f: T.ProcessingFilter, p: Paging, signal?: Sig): Promise<Page<T.ProcessingRow>> => op('GET /v1/wms/fulfilment/processing').page<T.ProcessingRow>({query: {...clean(f), ...paging(p)}, signal}),
  processingCounts: (q: {warehouseId?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/processing/counts').call<T.ProcessingCounts>({query: clean(q), signal}),
  processingKpis: (q: {warehouseId?: string; date?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/processing/kpis').call<T.ProcessingKpis>({query: clean(q), signal}),
  processingByZone: (q: {warehouseId?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/processing/by-zone').call<T.ProcessingByZone>({query: clean(q), signal}),
  /** Never fails as a whole: read results[].reason per id. */
  processingBulk: (body: {ids: string[]; action: T.BulkAction; assigneeUserId?: string; priority?: T.ShipmentPriority}, w: W = {}) => op('POST /v1/wms/fulfilment/processing/bulk').call<T.ProcessingBulkResult>({body, ...w}),

  // ── Dispatched (W3.08) ──
  dispatched: (f: T.DispatchedFilter, p: Paging, signal?: Sig): Promise<Page<T.DispatchedRow>> => op('GET /v1/wms/fulfilment/dispatched').page<T.DispatchedRow>({query: {...clean(f), ...paging(p)}, signal}),
  dispatchSummary: (shipmentId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{shipmentId}/dispatch-summary').call<T.DispatchSummary>({params: {shipmentId}, signal}),
  dispatchInfo: (shipmentId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{shipmentId}/dispatch-info').call<T.DispatchInfo>({params: {shipmentId}, signal}),
  tracking: (shipmentId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{shipmentId}/tracking').call<T.ShipmentTracking | null>({params: {shipmentId}, signal}),
  vehicle: (shipmentId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{shipmentId}/vehicle').call<T.ShipmentVehicle>({params: {shipmentId}, signal}),

  // ── Delivered / fulfilled (W3.09 / W3.10) ──
  delivered: (f: T.DeliveredFilter, p: Paging, signal?: Sig): Promise<Page<T.DeliveryRow>> => op('GET /v1/wms/fulfilment/delivered').page<T.DeliveryRow>({query: {...clean(f), ...paging(p)}, signal}),
  deliveredKpis: (q: {warehouseId?: string; from?: string; to?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/delivered/kpis').call<T.DeliveredKpis>({query: clean(q), signal}),
  fulfilled: (f: T.FulfilledFilter, p: Paging, signal?: Sig): Promise<Page<T.DeliveryRow>> => op('GET /v1/wms/fulfilment/fulfilled').page<T.DeliveryRow>({query: {...clean(f), ...paging(p)}, signal}),
  fulfilledKpis: (q: {warehouseId?: string; month?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/fulfilled/kpis').call<T.FulfilledKpis>({query: clean(q), signal}),
  pod: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/pod').call<T.ShipmentPod>({params: {id}, signal}),
  deliveryAttempts: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/delivery-attempts').call<T.DeliveryAttempts>({params: {id}, signal}),
  createExport: (body: {type: T.ExportType; filters?: {warehouseId?: string; from?: string; to?: string}; shipmentIds?: string[]}, w: W = {}) => op('POST /v1/wms/exports').call<T.ExportJob>({body, ...w}),
  exports: (cursor?: string | null, signal?: Sig) => op('GET /v1/wms/exports').page<T.ExportJob>({query: clean({cursor, limit: 20}), signal}),
  exportJob: (id: string, signal?: Sig) => op('GET /v1/wms/exports/{id}').call<T.ExportJob>({params: {id}, signal}),
  exportDownload: (id: string) => op('GET /v1/wms/exports/{id}/download').file({params: {id}, timeoutMs: 120_000}),

  // ── Exceptions (W3.11). The list default is the three open statuses; send status=all for every status. ──
  exceptions: (f: T.ExceptionFilter, p: Paging, signal?: Sig): Promise<Page<T.ExceptionRow>> => op('GET /v1/wms/fulfilment/exceptions').page<T.ExceptionRow>({query: {...clean(f), ...paging(p)}, signal}),
  exceptionsCsv: (f: T.ExceptionFilter) => op('GET /v1/wms/fulfilment/exceptions/export.csv').file({query: clean(f), timeoutMs: 120_000}),
  exceptionKpis: (q: {warehouseId?: string; from?: string; to?: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/exceptions/kpis').call<T.ExceptionKpis>({query: clean(q), signal}),
  exceptionAnalysis: (q: {warehouseId?: string; from: string; to: string}, signal?: Sig) => op('GET /v1/wms/fulfilment/exceptions/analysis').call<T.ExceptionAnalysis>({query: clean(q), signal}),
  exceptionAnalysisCsv: (q: {warehouseId?: string; from: string; to: string}) => op('GET /v1/wms/fulfilment/exceptions/analysis/export.csv').file({query: clean(q), timeoutMs: 120_000}),
  exception: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/exceptions/{id}').call<T.ExceptionDetail>({params: {id}, signal}),
  exceptionHistory: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/exceptions/{id}/history').call<T.ExceptionHistory>({params: {id}, query: {limit: 50}, signal}),
  exceptionRules: (signal?: Sig) => op('GET /v1/wms/fulfilment/exception-rules').call<{items: T.ExceptionRule[]}>({signal}),
  sop: (signal?: Sig) => op('GET /v1/wms/settings/sop').call<T.SopCard>({signal}),
  /** inventory.exception_raise */
  createException: (body: T.ExceptionCreate, w: W = {}) => op('POST /v1/wms/fulfilment/exceptions').call<T.ExceptionDetail>({body, ...w}),
  patchException: (id: string, body: {status?: 'OPEN' | 'IN_REVIEW' | 'CLOSED'; severity?: T.Severity; assignedTo?: string | null; note?: string | null; expectedVersion: number}, w: W = {}) =>
    op('PATCH /v1/wms/fulfilment/exceptions/{id}').call<T.ExceptionDetail>({params: {id}, body, ...w}),
  assignException: (id: string, body: {userId: string; note?: string | null; expectedVersion: number}, w: W = {}) => op('POST /v1/wms/fulfilment/exceptions/{id}/assign').call<T.ExceptionDetail>({params: {id}, body, ...w}),
  investigate: (id: string, body: {rootCauseCode: string; correctiveAction: string; inventoryImpactQty?: number | null; costImpactPaise?: number | null; expectedVersion: number}, w: W = {}) =>
    op('POST /v1/wms/fulfilment/exceptions/{id}/investigation').call<T.ExceptionDetail>({params: {id}, body, ...w}),
  approveException: (id: string, body: {note?: string | null; expectedVersion: number}, w: W = {}) => op('POST /v1/wms/fulfilment/exceptions/{id}/approve').call<T.ExceptionDetail>({params: {id}, body, ...w}),
  returnException: (id: string, body: {reason: string; expectedVersion: number}, w: W = {}) => op('POST /v1/wms/fulfilment/exceptions/{id}/return').call<T.ExceptionDetail>({params: {id}, body, ...w}),
  cancelException: (id: string, body: {reason: string; expectedVersion: number}, w: W = {}) => op('POST /v1/wms/fulfilment/exceptions/{id}/cancel').call<T.ExceptionDetail>({params: {id}, body, ...w}),
  escalateException: (id: string, body: {reason: string; expectedVersion: number}, w: W = {}) => op('POST /v1/wms/fulfilment/exceptions/{id}/escalate').call<T.ExceptionDetail>({params: {id}, body, ...w}),
  resolveException: (id: string, body: {action: T.ResolveAction; params?: Record<string, unknown>; note?: string | null; expectedVersion: number}, w: W = {}) =>
    op('POST /v1/wms/fulfilment/exceptions/{id}/resolve').call<T.ExceptionDetail>({params: {id}, body, ...w}),
  exceptionBulk: (body: {ids: string[]; action: T.ExceptionBulkAction; warehouseId?: string; assignedTo?: string; note?: string}, w: W = {}) =>
    op('POST /v1/wms/fulfilment/exceptions/bulk').call<{done: number; results: {id: string; ok: boolean; reason: string | null}[]}>({body, ...w}),

  // ── Split / partial / backorders (W3.14) ──
  splitContext: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/split-context').call<T.SplitContext>({params: {orderId}, signal}),
  splitProposal: (orderId: string, strategy: T.SplitStrategy, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/split-proposal').call<T.SplitProposal>({params: {orderId}, query: {strategy}, signal}),
  splitMap: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/split-map').call<T.SplitMap>({params: {orderId}, signal}),
  /** A read (fulfilment.view) sent as POST: changes nothing. */
  splitPreview: (orderId: string, body: T.SplitPlanBody, signal?: Sig) => op('POST /v1/wms/fulfilment/orders/{orderId}/split-preview').call<T.SplitPreview>({params: {orderId}, body, signal}),
  split: (orderId: string, body: T.SplitPlanBody & {reason: string; notifyCustomer?: boolean}, w: W = {}) => op('POST /v1/wms/fulfilment/orders/{orderId}/split').call<T.SplitResult>({params: {orderId}, body, ...w}),
  reroute: (orderId: string, body: {warehouseId: string; reason: string}, w: W = {}) => op('POST /v1/wms/fulfilment/orders/{orderId}/reroute').call<T.Reallocation>({params: {orderId}, body, ...w}),
  partial: (orderId: string, body: T.PartialBody, w: W = {}) => op('POST /v1/wms/fulfilment/orders/{orderId}/partial').call<T.SplitContext>({params: {orderId}, body, ...w}),
  /** The route's top-level `counts` sibling is not kept by the client; nav-counts.backorders gives the open count. */
  backorders: (q: {status?: 'OPEN' | 'ALLOCATED' | 'CANCELLED'; warehouseId?: string; orderId?: string}, cursor?: string | null, signal?: Sig) =>
    op('GET /v1/wms/fulfilment/backorders').page<T.BackorderRow>({query: clean({...q, cursor, limit: 20}), signal}),
  patchBackorder: (id: string, body: {promiseDate?: string | null; note?: string | null; expectedVersion: number}, w: W = {}) => op('PATCH /v1/wms/fulfilment/backorders/{id}').call<T.BackorderView | null>({params: {id}, body, ...w}),
  cancelBackorder: (id: string, reason: string, w: W = {}) => op('POST /v1/wms/fulfilment/backorders/{id}/cancel').call<T.BackorderView | null>({params: {id}, body: {reason}, ...w}),
  dispatchSlots: (warehouseId: string, days = 3, signal?: Sig) => op('GET /v1/wms/fulfilment/dispatch-slots').call<T.DispatchSlot[]>({query: {warehouseId, days}, signal}),
  manifest: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/manifest').call<T.ShipmentManifest>({params: {id}, signal}),

  // ── Holds / amendments (W3.15). Held list = orders?held=true. ──
  hold: (orderId: string, signal?: Sig) => op('GET /v1/wms/fulfilment/orders/{orderId}/hold').call<T.HoldView>({params: {orderId}, signal}),
  placeHold: (orderId: string, body: T.HoldBody, w: W = {}) => op('POST /v1/wms/fulfilment/orders/{orderId}/hold').call<T.HoldView>({params: {orderId}, body, ...w}),
  patchHold: (orderId: string, body: {autoReleaseAt?: string | null; note?: string | null; expectedVersion: number}, w: W = {}) => op('PATCH /v1/wms/fulfilment/orders/{orderId}/hold').call<T.HoldView>({params: {orderId}, body, ...w}),
  releaseHold: (orderId: string, note: string | null, w: W = {}) => op('POST /v1/wms/fulfilment/orders/{orderId}/release-hold').call<T.HoldView>({params: {orderId}, body: {note}, ...w}),
  /** Read guard (fulfilment.view) on a POST. Prepaid: increases come back as BALANCE_PAYMENT_NOT_AVAILABLE. */
  amendQuote: (orderId: string, body: T.AmendBody, signal?: Sig) => op('POST /v1/wms/fulfilment/orders/{orderId}/amendments/quote').call<T.AmendQuote>({params: {orderId}, body, signal}),
  amend: (orderId: string, body: T.AmendBody & {reason: string}, w: W = {}) => op('POST /v1/wms/fulfilment/orders/{orderId}/amendments').call<T.AmendResult>({params: {orderId}, body, ...w}),

  // ── Compliance (W3.16) ──
  complianceKpis: (q: {warehouseId?: string}, signal?: Sig) => op('GET /v1/wms/compliance/kpis').call<T.ComplianceKpis>({query: clean(q), signal}),
  /** Cursor only: the registry ignores `page`. */
  complianceQueue: (q: {warehouseId?: string; type?: 'ORD' | 'EWB' | 'TRF' | 'RTV'; q?: string}, cursor?: string | null, signal?: Sig) =>
    op('GET /v1/wms/compliance/queue').page<T.QueueItem>({query: clean({...q, cursor, limit: 20}), signal}),
  cases: (q: {status?: T.CaseStatus; q?: string; warehouseId?: string}, p: Paging, signal?: Sig): Promise<Page<T.CaseCard>> => op('GET /v1/wms/compliance/cases').page<T.CaseCard>({query: {...clean(q), ...paging(p)}, signal}),
  caseDetail: (id: string, signal?: Sig) => op('GET /v1/wms/compliance/cases/{id}').call<T.CaseDetail>({params: {id}, signal}),
  caseEvidence: (id: string, signal?: Sig) => op('GET /v1/wms/compliance/cases/{id}/evidence').call<T.Evidence[]>({params: {id}, signal}),
  restrictedLedger: (id: string, signal?: Sig) => op('GET /v1/wms/compliance/cases/{id}/restricted-ledger').call<T.RestrictedLedger>({params: {id}, signal}),
  inspectors: (signal?: Sig) => op('GET /v1/wms/compliance/inspectors').call<T.Inspector[]>({signal}),
  /** compliance.review (global); the uploader of a check cannot decide it. */
  checkDecision: (id: string, checkId: string, body: {decision: 'VERIFIED' | 'REJECTED'; note?: string | null}, w: W = {}) =>
    op('POST /v1/wms/compliance/cases/{id}/checks/{checkId}/decision').call<T.CaseDetail>({params: {id, checkId}, body, ...w}),
  requestDocument: (id: string, checkId: string, channel: 'SMS' | 'IN_APP' = 'SMS', w: W = {}) =>
    op('POST /v1/wms/compliance/cases/{id}/checks/{checkId}/request').call<{requested: true; deliveredVia: string}>({params: {id, checkId}, body: {channel}, ...w}),
  caseDecision: (id: string, body: {decision: 'APPROVE' | 'HOLD' | 'REJECT'; note?: string | null; expectedVersion: number}, w: W = {}) => op('POST /v1/wms/compliance/cases/{id}/decision').call<T.CaseDetail>({params: {id}, body, ...w}),
  /** A compliance file → media receipt (purpose wms_document; must be uploaded by the caller). */
  uploadDocument: (file: File) => uploadFile<{receipt: string}>(`${opPath('POST /v1/upload')}?purpose=wms_document`, file),
  /** `receipt` = a media upload receipt with purpose wms_document. */
  addDocument: (id: string, body: {checkId: string; receipt: string; documentNo?: string | null; issuerName?: string | null; validUntil?: string | null; note?: string | null}, w: W = {}) =>
    op('POST /v1/wms/compliance/cases/{id}/documents').call<T.CaseDetail>({params: {id}, body, ...w}),
  addEvidence: (id: string, body: {docType: T.Evidence['docType']; receipt: string; checkId?: string | null; note?: string | null}, w: W = {}) => op('POST /v1/wms/compliance/cases/{id}/evidence').call<T.Evidence[]>({params: {id}, body, ...w}),
  addNote: (id: string, body: string, w: W = {}) => op('POST /v1/wms/compliance/cases/{id}/notes').call<T.CaseNote[]>({params: {id}, body: {body}, ...w}),
  waiver: (id: string, body: {authorizationNo: string; totpCode: string; checkIds?: string[]; note?: string | null}, w: W = {}) => op('POST /v1/wms/compliance/cases/{id}/waiver').call<T.CaseDetail>({params: {id}, body, ...w}),
  setInspector: (id: string, inspectorUserId: string | null, w: W = {}) => op('PUT /v1/wms/compliance/cases/{id}/inspector').call<T.CaseDetail>({params: {id}, body: {inspectorUserId}, ...w}),
  shipmentDocuments: (id: string, signal?: Sig) => op('GET /v1/wms/fulfilment/shipments/{id}/documents').call<T.ShipmentDocuments>({params: {id}, signal}),

  // ── Payments view (W3.18, prepaid, read only). The `tabs` sibling of the list is not kept by the client; kpis give the counts. ──
  paymentsKpis: (q: {warehouseId?: string; month?: string}, signal?: Sig) => op('GET /v1/wms/payments-view/kpis').call<T.PaymentsKpis>({query: clean(q), signal}),
  ledger: (q: {tab?: T.LedgerTab; q?: string; warehouseId?: string}, p: Paging, signal?: Sig): Promise<Page<T.LedgerItem>> => op('GET /v1/wms/payments-view/orders').page<T.LedgerItem>({query: {...clean(q), ...paging(p)}, signal}),
  ledgerCsv: (q: {tab?: T.LedgerTab; q?: string; warehouseId?: string}) => op('GET /v1/wms/payments-view/orders/export.csv').file({query: clean(q), timeoutMs: 120_000}),
  paymentsSla: (month?: string, signal?: Sig) => op('GET /v1/wms/payments-view/sla').call<T.PaymentsSla>({query: clean({month}), signal}),
  paymentsCustomer: (userId: string, signal?: Sig) => op('GET /v1/wms/payments-view/customers/{userId}').call<T.PaymentsCustomer>({params: {userId}, signal}),

  // ── Bulk (W3.17 / W3.19) ──
  bulkKpis: (q: {warehouseId?: string}, signal?: Sig) => op('GET /v1/wms/bulk/kpis').call<T.BulkKpis>({query: clean(q), signal}),
  bulkOrders: (q: {tab?: T.BulkTab; q?: string; warehouseId?: string}, p: Paging, signal?: Sig): Promise<Page<T.BulkOrder>> => op('GET /v1/wms/bulk/orders').page<T.BulkOrder>({query: {...clean(q), ...paging(p)}, signal}),
  bulkCsv: (q: {tab?: T.BulkTab; q?: string; warehouseId?: string}) => op('GET /v1/wms/bulk/orders/export.csv').file({query: clean(q), timeoutMs: 120_000}),
  bulkBays: (warehouseId: string, signal?: Sig) => op('GET /v1/wms/bulk/bays').call<T.BulkBays>({query: {warehouseId}, signal}),
  bulkCorridors: (warehouseId: string, signal?: Sig) => op('GET /v1/wms/bulk/corridors').call<T.BulkCorridor[]>({query: {warehouseId}, signal}),
};

export type {PageMeta};
