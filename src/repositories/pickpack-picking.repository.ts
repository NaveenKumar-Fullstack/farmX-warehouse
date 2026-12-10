/** Picking & Packing — picking screens (Overview, Pick List, Assigned Pallet & Bin Location, Scan Product & Pallet). */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/pickpack-picking.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/pick-pack';
const {db, save} = mockDb('pickpack-picking', () => ({
  tasks: clone(M.MOCK_PICK_TASKS),
  checklist: clone(M.MOCK_PACKAGE_VERIFICATION),
  scanned: [] as string[],
}));

export type PickOverview = {
  kpis: M.PickKpi[];
  checklist: M.VerifyItem[];
  label: typeof M.MOCK_CARTON_LABEL;
  active: M.ActivePickList[];
  activeCounts: typeof M.MOCK_ACTIVE_COUNTS;
  productivity: typeof M.MOCK_PRODUCTIVITY;
  accuracy: typeof M.MOCK_PACKING_ACCURACY;
  completion: typeof M.MOCK_PACK_COMPLETION;
  distribution: typeof M.MOCK_TASK_DISTRIBUTION;
  flow: typeof M.MOCK_FLOW_STEPS;
  queue: M.PickerQueueRow[];
};
export type BinLocator = {cols: string[]; rows: string[]; zones: string[]; grid: M.BinState[][]; assigned: M.BinDetail; source: {r: number; c: number}};
export type ScanExpected = typeof M.MOCK_SCAN_EXPECTED & {scanned: string[]};
export type ScanResult = {ok: boolean; kind?: 'pallet' | 'sku' | 'batch'; scanned: string[]; message: string};

const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, '');

export const pickPackPickingRepository = {
  overview: (): Promise<PickOverview> =>
    isMockMode()
      ? mock({
          kpis: M.MOCK_PICK_KPIS,
          checklist: db.checklist,
          label: M.MOCK_CARTON_LABEL,
          active: M.MOCK_ACTIVE_PICK_LISTS,
          activeCounts: M.MOCK_ACTIVE_COUNTS,
          productivity: M.MOCK_PRODUCTIVITY,
          accuracy: M.MOCK_PACKING_ACCURACY,
          completion: M.MOCK_PACK_COMPLETION,
          distribution: M.MOCK_TASK_DISTRIBUTION,
          flow: M.MOCK_FLOW_STEPS,
          queue: M.MOCK_PICKER_QUEUE,
        })
      : get<PickOverview>(`${BASE}/overview`),

  /** Overview "Verify Pack": ticks every remaining checklist item. */
  verifyPack: async (): Promise<M.VerifyItem[]> => {
    if (!isMockMode()) return post<M.VerifyItem[]>(`${BASE}/verify-pack`, {});
    await wait(400);
    db.checklist.forEach(c => (c.done = true));
    save();
    return clone(db.checklist);
  },
  setChecklistItem: async (label: string, done: boolean): Promise<M.VerifyItem[]> => {
    if (!isMockMode()) return post<M.VerifyItem[]>(`${BASE}/verify-pack/items`, {label, done});
    const item = db.checklist.find(c => c.label === label);
    if (item) item.done = done;
    save();
    return clone(db.checklist);
  },

  tasks: (): Promise<M.PickTask[]> => (isMockMode() ? mock(db.tasks) : get<M.PickTask[]>(`${BASE}/tasks`)),

  /** Start / resume a picking task: moves Assigned → In Progress. */
  startTask: async (id: string): Promise<M.PickTask> => {
    if (!isMockMode()) return post<M.PickTask>(`${BASE}/tasks/${encodeURIComponent(id)}/start`, {});
    await wait(250);
    const t = db.tasks.find(x => x.id === id);
    if (!t) throw new Error('Task not found.');
    if (t.status === 'Assigned') t.status = 'In Progress';
    save();
    return clone(t);
  },

  bins: (): Promise<BinLocator> =>
    isMockMode()
      ? mock({cols: M.BIN_COLS, rows: M.BIN_ROWS, zones: M.BIN_ZONES, grid: M.MOCK_BIN_GRID, assigned: M.MOCK_ASSIGNED_BIN, source: {r: 1, c: 0}})
      : get<BinLocator>(`${BASE}/bins`),

  scanExpected: (): Promise<ScanExpected> => (isMockMode() ? mock({...M.MOCK_SCAN_EXPECTED, scanned: db.scanned}) : get<ScanExpected>(`${BASE}/scan/expected`)),

  /** Validates a scanned / typed code against the expected pallet, SKU and batch. */
  scan: async (code: string): Promise<ScanResult> => {
    if (!isMockMode()) return post<ScanResult>(`${BASE}/scan`, {code});
    await wait(350);
    const e = M.MOCK_SCAN_EXPECTED;
    const c = norm(code);
    const map: Record<string, 'pallet' | 'sku' | 'batch'> = {[norm(e.pallet)]: 'pallet', [norm(e.sku)]: 'sku', [norm(e.batch)]: 'batch'};
    const kind = map[c];
    if (!kind) return {ok: false, scanned: clone(db.scanned), message: `${code.trim() || 'Empty code'} does not match the assigned pallet, SKU or batch.`};
    if (!db.scanned.includes(kind)) db.scanned.push(kind);
    save();
    const label = {pallet: `Pallet ${e.pallet}`, sku: `SKU ${e.sku}`, batch: `Batch ${e.batch}`}[kind];
    return {ok: true, kind, scanned: clone(db.scanned), message: `${label} matched.`};
  },
  resetScan: async (): Promise<void> => {
    if (!isMockMode()) return void (await post(`${BASE}/scan/reset`, {}));
    db.scanned = [];
    save();
  },
};
