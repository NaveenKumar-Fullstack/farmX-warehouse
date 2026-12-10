/** Order Fulfilment guided flow (Figma W3.01 – W3.19) and the Fulfilment Operations dashboard. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/fulfilment-flow.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/fulfilment';
const {db, save} = mockDb('fulfilment-flow', () => ({
  orders: clone(M.MOCK_FLOW_ORDERS),
  exceptions: clone(M.MOCK_FLOW_EXCEPTIONS),
  holds: clone(M.MOCK_FLOW_EXCEPTIONS),
  checks: [] as number[],
}));

export type FlowData = {
  orders: M.FlowOrder[];
  kpis: typeof M.MOCK_FLOW_KPIS;
  journey: string[];
  allocSteps: string[];
  exceptions: M.FlowException[];
  holds: M.FlowException[];
  split: typeof M.MOCK_SPLIT;
  compliance: string[];
  checks: number[];
};

export const fulfilmentFlowRepository = {
  data: (): Promise<FlowData> =>
    isMockMode()
      ? mock({orders: db.orders, kpis: M.MOCK_FLOW_KPIS, journey: M.MOCK_JOURNEY, allocSteps: M.MOCK_ALLOC_STEPS, exceptions: db.exceptions, holds: db.holds, split: M.MOCK_SPLIT, compliance: M.MOCK_COMPLIANCE, checks: db.checks})
      : get<FlowData>(`${BASE}/flow`),
  ops: (): Promise<typeof M.MOCK_OPS> => (isMockMode() ? mock(M.MOCK_OPS) : get<typeof M.MOCK_OPS>(`${BASE}/operations`)),
  /** Confirms the FEFO pallet and hands the order to its picker. */
  assignPicker: async (id: string): Promise<M.FlowOrder> => {
    if (!isMockMode()) return post<M.FlowOrder>(`${BASE}/orders/${encodeURIComponent(id)}/assign`, {});
    await wait(450);
    const o = db.orders.find(x => x.id === id);
    if (!o) throw new Error('Order not found.');
    if (o.stage === 'Allocated') o.stage = 'Picking';
    save();
    return clone(o);
  },
  /** Routes an exception / hold to its reviewer (front-end demo: marks it resolved). */
  resolve: async (list: 'exceptions' | 'holds', order: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/${list}/${encodeURIComponent(order)}/resolve`, {});
    await wait(450);
    const e = db[list].find(x => x.order === order);
    if (!e) throw new Error('Exception not found.');
    e.status = 'Resolved';
    save();
  },
  setChecks: async (checks: number[]): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/compliance`, {checks});
    db.checks = checks.slice();
    save();
  },
};
