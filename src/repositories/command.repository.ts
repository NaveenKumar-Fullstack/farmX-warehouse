/**
 * Data for the Dashboard module screens (Figma: Overview, Real-time Stock,
 * Order Status, SLA & Performance, Alerts & My Tasks, My Team Dashboard).
 * Mock mode reads src/mocks/command.mock.ts; api mode calls the endpoints below,
 * which must return the same shapes. Local drafts (refill requests, reassignment
 * notes, team tasks) are prototype-only and stay in this browser.
 */
import {isMockMode} from '@/constants/api';
import * as C from '@/mocks/command.mock';
import {MOCK_OPS_TILES} from '@/constants/mockData';
import type {OpsTile} from '@/types';
import {get, mock, wait} from './http';

export const COMMAND_ENDPOINTS = {
  OVERVIEW: '/wms/dashboard/overview',
  REALTIME: '/wms/dashboard/realtime-stock',
  ORDER_STATUS: '/wms/dashboard/order-status',
  SLA: '/wms/dashboard/sla',
  ACTION_CENTER: '/wms/action-center',
  TEAM: '/wms/team/dashboard',
};

const LOCAL_KEY = 'farmx.wms.local-drafts';
export interface RefillDraft {
  id: string;
  product: string;
  qty: number;
  at: string;
}
export interface ReassignNote {
  staff: string;
  to: string;
  at: string;
}
export interface TeamTaskDraft {
  id: string;
  reference: string;
  warehouse: string;
  scanned: string;
  assignee?: string;
  at: string;
}
interface LocalDrafts {
  refills: RefillDraft[];
  notes: ReassignNote[];
  tasks: TeamTaskDraft[];
}
const readLocal = (): LocalDrafts => {
  const empty = {refills: [], notes: [], tasks: []};
  if (typeof window === 'undefined') return empty;
  try {
    return {...empty, ...(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}') as Partial<LocalDrafts>)};
  } catch {
    return empty;
  }
};
const writeLocal = (d: LocalDrafts) => {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(d));
  } catch {
    /* private mode / quota */
  }
};

export const commandRepository = {
  overview: () =>
    isMockMode()
      ? mock({kpis: C.MOCK_OV_KPIS, recon: C.MOCK_OV_RECON, ops: C.MOCK_OV_OPERATIONS, capacity: C.MOCK_OV_CAPACITY, stockBy: C.MOCK_OV_STOCK_BY, alerts: C.MOCK_OV_ALERTS, quick: C.MOCK_OV_QUICK, manifest: C.MOCK_OV_MANIFEST, tiles: MOCK_OPS_TILES}, 150)
      : get<{kpis: typeof C.MOCK_OV_KPIS; recon: typeof C.MOCK_OV_RECON; ops: typeof C.MOCK_OV_OPERATIONS; capacity: typeof C.MOCK_OV_CAPACITY; stockBy: typeof C.MOCK_OV_STOCK_BY; alerts: typeof C.MOCK_OV_ALERTS; quick: typeof C.MOCK_OV_QUICK; manifest: typeof C.MOCK_OV_MANIFEST; tiles: OpsTile[]}>(COMMAND_ENDPOINTS.OVERVIEW),

  realtime: () =>
    isMockMode()
      ? mock({movement: C.MOCK_RT_MOVEMENT, category: C.MOCK_RT_CATEGORY, inventory: C.MOCK_RT_INVENTORY}, 150)
      : get<{movement: typeof C.MOCK_RT_MOVEMENT; category: typeof C.MOCK_RT_CATEGORY; inventory: C.LiveStockRow[]}>(COMMAND_ENDPOINTS.REALTIME),

  orderStatus: () => (isMockMode() ? mock({kpis: C.MOCK_OS_KPIS, orders: C.MOCK_OS_ORDERS}, 150) : get<{kpis: typeof C.MOCK_OS_KPIS; orders: typeof C.MOCK_OS_ORDERS}>(COMMAND_ENDPOINTS.ORDER_STATUS)),

  sla: () =>
    isMockMode()
      ? mock({kpis: C.MOCK_SLA_KPIS, perf: C.MOCK_SLA_PERF, skus: C.MOCK_SLA_SKUS, forecast: C.MOCK_SLA_FORECAST, compare: C.MOCK_SLA_COMPARE}, 150)
      : get<{kpis: typeof C.MOCK_SLA_KPIS; perf: typeof C.MOCK_SLA_PERF; skus: typeof C.MOCK_SLA_SKUS; forecast: typeof C.MOCK_SLA_FORECAST; compare: typeof C.MOCK_SLA_COMPARE}>(COMMAND_ENDPOINTS.SLA),

  actionCenter: () =>
    isMockMode()
      ? mock({stats: C.MOCK_AC_STATS, actions: C.MOCK_AC_ACTIONS, notifications: C.MOCK_AC_NOTIFICATIONS, alerts: C.MOCK_AC_ALERTS, myTasks: C.MOCK_AC_MY_TASKS, staff: C.MOCK_AC_STAFF, approvals: C.MOCK_AC_APPROVALS, refillProducts: C.MOCK_AC_REFILL_PRODUCTS}, 150)
      : get<{stats: typeof C.MOCK_AC_STATS; actions: typeof C.MOCK_AC_ACTIONS; notifications: typeof C.MOCK_AC_NOTIFICATIONS; alerts: typeof C.MOCK_AC_ALERTS; myTasks: typeof C.MOCK_AC_MY_TASKS; staff: typeof C.MOCK_AC_STAFF; approvals: typeof C.MOCK_AC_APPROVALS; refillProducts: string[]}>(COMMAND_ENDPOINTS.ACTION_CENTER),

  team: () =>
    isMockMode()
      ? mock({kpis: C.MOCK_TEAM_KPIS, workload: C.MOCK_TEAM_WORKLOAD, lines: C.MOCK_TEAM_TASK_LINES, docs: C.MOCK_TEAM_TASK_DOCS, draft: C.MOCK_TEAM_TASK_DRAFT}, 150)
      : get<{kpis: typeof C.MOCK_TEAM_KPIS; workload: typeof C.MOCK_TEAM_WORKLOAD; lines: typeof C.MOCK_TEAM_TASK_LINES; docs: string[]; draft: typeof C.MOCK_TEAM_TASK_DRAFT}>(COMMAND_ENDPOINTS.TEAM),

  // ── Prototype-only local drafts (no backend record or approval is created) ──
  localDrafts: readLocal,
  saveRefill: async (product: string, qty: number): Promise<RefillDraft> => {
    await wait(250);
    const d = readLocal();
    const n = Math.max(0, ...d.refills.map(x => Number(x.id.replace('LOCAL-', '')) || 0)) + 1;
    const r = {id: `LOCAL-${n}`, product, qty, at: new Date().toLocaleString('en-US')};
    writeLocal({...d, refills: [...d.refills, r]});
    return r;
  },
  deleteRefill: async (id: string) => {
    await wait(150);
    const d = readLocal();
    writeLocal({...d, refills: d.refills.filter(r => r.id !== id)});
  },
  saveReassign: async (staff: string, to: string): Promise<ReassignNote> => {
    await wait(250);
    const d = readLocal();
    const n = {staff, to, at: new Date().toLocaleString('en-US')};
    writeLocal({...d, notes: [...d.notes.filter(x => x.staff !== staff), n]});
    return n;
  },
  saveTeamTask: async (t: Omit<TeamTaskDraft, 'id' | 'at'>): Promise<TeamTaskDraft> => {
    await wait(300);
    const d = readLocal();
    const task = {...t, id: `LOCAL-TASK-${d.tasks.length + 1}`, at: new Date().toLocaleString('en-US')};
    writeLocal({...d, tasks: [...d.tasks, task]});
    return task;
  },
};
