/** Reconciliation (03.11–03.13), stock adjustment (03.14) and cycle counts (03.15–03.17). */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/inventory-count.mock';
import {clone, mock, mockDb, pick, post} from './http';

export type {MismatchRow, MismatchStatus, FeedItem, FeedStatus, TaskRow, AdjSku, PlanRow, Abc, ScanItem, ResultRow, ResultKind} from '@/mocks/inventory-count.mock';

export const INVENTORY_COUNT_ENDPOINTS = {
  RECON: '/wms/inventory/reconciliation',
  SESSION: '/wms/inventory/reconciliation/session',
  VARIANCE: '/wms/inventory/reconciliation/variance',
  ADJUSTMENT: '/wms/inventory/adjustments',
  PLANNER: '/wms/inventory/cycle-count/plans',
  SCAN: '/wms/inventory/cycle-count/scan',
  REVIEW: '/wms/inventory/cycle-count/review',
};

/** Session-persisted demo edits. */
const {db, save} = mockDb('inventory-count.v1', () => ({
  mismatchStatus: {} as Record<string, M.MismatchStatus>,
  feedStatus: {} as Record<string, M.FeedStatus>,
  plans: clone(M.MOCK_PLANS),
  planSeq: 457,
  scanCounts: {} as Record<string, number>,
  binIndex: 0,
  adjSeq: 177,
}));

// ── Reads ───────────────────────────────────────────────────────────────────
export const getReconciliation = () =>
  pick(
    {
      filters: M.MOCK_RECON_FILTERS,
      kpis: M.MOCK_RECON_KPIS,
      categories: M.MOCK_RECON_CATEGORIES,
      counts: M.MOCK_MISMATCH_COUNTS,
      rows: M.MOCK_MISMATCH.map(r => ({...r, status: db.mismatchStatus[r.id] ?? r.status})),
    },
    INVENTORY_COUNT_ENDPOINTS.RECON,
  );

export const getReconSession = () =>
  pick(
    {
      session: M.MOCK_SESSION,
      tasks: M.MOCK_TASKS,
      feed: M.MOCK_FEED.map(f => ({...f, status: db.feedStatus[f.id] ?? f.status})),
      sheets: M.MOCK_COUNT_SHEETS,
    },
    INVENTORY_COUNT_ENDPOINTS.SESSION,
  );

export const getVariance = () => pick(M.MOCK_VARIANCE, INVENTORY_COUNT_ENDPOINTS.VARIANCE);
export const getAdjustmentForm = () => pick({skus: M.MOCK_ADJ_SKUS, form: M.MOCK_ADJ_FORM}, INVENTORY_COUNT_ENDPOINTS.ADJUSTMENT);
export const getCyclePlanner = () => pick({...M.MOCK_PLANNER, plans: db.plans}, INVENTORY_COUNT_ENDPOINTS.PLANNER);
export const getScanSession = () =>
  pick(
    {
      ...M.MOCK_SCAN,
      binIndex: db.binIndex,
      items: M.MOCK_SCAN.items.map(i => ({...i, counted: db.scanCounts[i.id] ?? i.counted})),
    },
    INVENTORY_COUNT_ENDPOINTS.SCAN,
  );
export const getCountReview = () => pick({...M.MOCK_REVIEW, rows: M.MOCK_REVIEW_ROWS}, INVENTORY_COUNT_ENDPOINTS.REVIEW);

// ── Writes ──────────────────────────────────────────────────────────────────
export async function requestRecount(ids: string[]) {
  if (!isMockMode()) return post<{ok: true}>(`${INVENTORY_COUNT_ENDPOINTS.RECON}/recount`, {ids});
  ids.forEach(id => (db.mismatchStatus[id] = 'Recount Requested'));
  save();
  return mock({ok: true as const}, 250);
}

export async function setFeedStatus(id: string, status: M.FeedStatus) {
  if (!isMockMode()) return post<{ok: true}>(`${INVENTORY_COUNT_ENDPOINTS.SESSION}/discrepancies/${encodeURIComponent(id)}`, {status}, 'PUT');
  db.feedStatus[id] = status;
  save();
  return mock({ok: true as const}, 200);
}

export async function submitAdjustment(body: {sku: string; diff: number; reason: string; category: string; comments: string; files: string[]}) {
  if (!isMockMode()) return post<{id: string}>(INVENTORY_COUNT_ENDPOINTS.ADJUSTMENT, body);
  db.adjSeq += 1;
  save();
  return mock({id: `ADJ-25-${String(db.adjSeq).padStart(4, '0')}`}, 400);
}

export async function createCountPlan(p: Omit<M.PlanRow, 'id' | 'status'>) {
  if (!isMockMode()) return post<M.PlanRow>(INVENTORY_COUNT_ENDPOINTS.PLANNER, p);
  db.planSeq += 1;
  const row: M.PlanRow = {...p, id: `CCP-${String(db.planSeq).padStart(6, '0')}`, status: 'Planned'};
  db.plans = [row, ...db.plans];
  save();
  return mock(row, 300);
}

export async function saveScanCounts(counts: Record<string, number>, binIndex?: number) {
  if (!isMockMode()) return post<{ok: true}>(INVENTORY_COUNT_ENDPOINTS.SCAN, {counts, binIndex});
  db.scanCounts = {...db.scanCounts, ...counts};
  if (binIndex !== undefined) db.binIndex = binIndex;
  save();
  return mock({ok: true as const}, 250);
}

export async function decideCountReview(body: {action: 'approve' | 'recount' | 'adjust'; remarks: string; ids: string[]}) {
  if (!isMockMode()) return post<{ok: true}>(`${INVENTORY_COUNT_ENDPOINTS.REVIEW}/decision`, body);
  return mock({ok: true as const}, 350);
}

/** Small CSV download helper shared by these screens. */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
