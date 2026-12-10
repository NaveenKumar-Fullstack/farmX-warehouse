/** Stock Refill & Procurement (Figma W4.06 – W4.12): alerts, restock list, requests, PO tracking. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/refill.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/refill';
const {db, save} = mockDb('refill', () => ({
  requests: clone(M.MOCK_REFILL_REQUESTS),
  recommendations: clone(M.MOCK_RECOMMENDATIONS),
  seq: 20,
}));

export type RefillDashboard = {
  kpis: typeof M.MOCK_REFILL_KPIS;
  recommendations: M.Recommendation[];
  spend: typeof M.MOCK_SPEND;
  suppliers: typeof M.MOCK_SUPPLIERS;
  poStatus: typeof M.MOCK_PO_STATUS;
};
export type RefillData = {
  items: M.RefillItem[];
  alertKpis: typeof M.MOCK_ALERT_KPIS;
  requests: M.RefillRequest[];
  poSteps: string[];
  pos: typeof M.MOCK_POS;
  expected: typeof M.MOCK_EXPECTED;
  demand: Record<string, number[]>;
  reorderOrder: string[];
  options: typeof M.MOCK_REFILL_OPTIONS;
};
export type NewRefill = {sku: string; qty: number; vendor: string; location: string; priority: string; note: string};

export const refillRepository = {
  dashboard: (): Promise<RefillDashboard> =>
    isMockMode()
      ? mock({kpis: M.MOCK_REFILL_KPIS, recommendations: db.recommendations, spend: M.MOCK_SPEND, suppliers: M.MOCK_SUPPLIERS, poStatus: M.MOCK_PO_STATUS})
      : get<RefillDashboard>(`${BASE}/dashboard`),
  data: (): Promise<RefillData> =>
    isMockMode()
      ? mock({
          items: M.MOCK_REFILL_ITEMS,
          alertKpis: M.MOCK_ALERT_KPIS,
          requests: db.requests,
          poSteps: M.MOCK_PO_STEPS,
          pos: M.MOCK_POS,
          expected: M.MOCK_EXPECTED,
          demand: M.MOCK_DEMAND,
          reorderOrder: M.MOCK_REORDER_ORDER,
          options: M.MOCK_REFILL_OPTIONS,
        })
      : get<RefillData>(BASE),
  /** Warehouse Manager raises a refill request; Super Admin approves it into a PO. */
  createRequest: async (r: NewRefill): Promise<M.RefillRequest> => {
    if (!isMockMode()) return post<M.RefillRequest>(`${BASE}/requests`, r);
    await wait(500);
    const item = M.MOCK_REFILL_ITEMS.find(i => i.sku === r.sku);
    if (!item) throw new Error('Select a product.');
    if (!Number.isInteger(r.qty) || r.qty < 1) throw new Error('Suggested refill quantity must be a whole number above 0.');
    if (!r.vendor) throw new Error('Select the preferred vendor.');
    const req: M.RefillRequest = {id: `RF-2026-${String(++db.seq).padStart(3, '0')}`, product: item.name, qty: r.qty, unit: item.unit, by: 'Aisha', approval: 'Pending'};
    db.requests.unshift(req);
    save();
    return clone(req);
  },
  /** Dashboard actions: send a recommendation for approval, or raise its PO once approved. */
  updateRecommendation: async (code: string, status: M.ApprovalStatus): Promise<M.Recommendation> => {
    if (!isMockMode()) return post<M.Recommendation>(`${BASE}/recommendations/${encodeURIComponent(code)}`, {status});
    await wait(400);
    const r = db.recommendations.find(x => x.code === code);
    if (!r) throw new Error('Recommendation not found.');
    r.status = status;
    save();
    return clone(r);
  },
};
