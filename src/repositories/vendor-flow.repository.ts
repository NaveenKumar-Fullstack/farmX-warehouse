/** Vendor & Settlement guided flow: vendor stock, ownership, payables, settlement, ageing, deductions, portal overview (read-only views). */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/vendor-flow.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/vendors/flow';
const {db, save} = mockDb('vendor-flow', () => ({
  deductions: clone(M.MOCK_DEDUCTIONS),
  ageingActions: {} as Record<string, string>,
  queries: [] as string[],
}));

export type VendorFlowData = {
  stock: M.VendorStockLine[];
  ageingSkus: string[];
  ladder: string[];
  ownership: typeof M.MOCK_OWNERSHIP;
  settlements: M.Settlement[];
  deductions: M.Deduction[];
  activity: typeof M.MOCK_VENDOR_ACTIVITY;
  ageingActions: Record<string, string>;
  queries: string[];
};

export const vendorFlowRepository = {
  data: (): Promise<VendorFlowData> =>
    isMockMode()
      ? mock({stock: M.MOCK_VENDOR_STOCK, ageingSkus: M.MOCK_AGEING_SKUS, ladder: M.MOCK_AGEING_LADDER, ownership: M.MOCK_OWNERSHIP, settlements: M.MOCK_SETTLEMENTS, deductions: db.deductions, activity: M.MOCK_VENDOR_ACTIVITY, ageingActions: db.ageingActions, queries: db.queries})
      : get<VendorFlowData>(BASE),
  /** Warehouse Manager can only raise a query to finance on a (read-only) settlement line. */
  raiseQuery: async (consignment: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/queries`, {consignment});
    await wait(400);
    if (!db.queries.includes(consignment)) db.queries.push(consignment);
    save();
  },
  /** Physically holds a near-expiry lot pending the vendor's portal decision. */
  holdLot: async (batch: string, action: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/ageing/${encodeURIComponent(batch)}`, {action});
    await wait(400);
    db.ageingActions[batch] = action;
    save();
  },
  /** Attaches GRN evidence to a deduction under review. */
  attachEvidence: async (reference: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/deductions/${encodeURIComponent(reference)}/evidence`, {});
    await wait(400);
    const d = db.deductions.find(x => x.reference === reference);
    if (!d) throw new Error('Deduction not found.');
    d.status = 'Accepted';
    save();
  },
};
