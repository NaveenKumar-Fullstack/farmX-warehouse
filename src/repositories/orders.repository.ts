/** Sales orders: New Order queue → warehouse allocation → fulfilment task. */
import {ENDPOINTS, isMockMode} from '@/constants/api';
import * as M from '@/constants/mockData';
import type {AllocationCandidate, FulfilmentTask, PickLine, SalesOrder} from '@/types';
import {clone, get, mock, mockDb, post, wait} from './http';

const {db, save} = mockDb('orders', () => ({orders: clone(M.MOCK_SALES_ORDERS)}));
const find = (id: string) => {
  const o = db.orders.find(x => x.id === id);
  if (!o) throw new Error(`Order ${id} was not found.`);
  return o;
};

/** Candidates ranked: full stock first, then distance. */
const ranked = (o: SalesOrder): AllocationCandidate[] =>
  M.MOCK_ALLOC_CANDIDATES[o.region].slice().sort((a, b) => Number(b.stock === 'All items available') - Number(a.stock === 'All items available') || a.distanceKm - b.distanceKm);
const labelOf = (c: AllocationCandidate) => `${c.name} (${c.code})`;

export const orders = {
  list: () =>
    isMockMode()
      ? mock({orders: db.orders, warehouses: [...new Set(db.orders.map(o => o.warehouse).filter(Boolean) as string[])]})
      : get<{orders: SalesOrder[]; warehouses: string[]}>(ENDPOINTS.SALES_ORDERS),

  allocation: async (id: string) => {
    type Alloc = {order: SalesOrder; candidates: AllocationCandidate[]; fallback: string[]; rules: typeof M.MOCK_ALLOCATION_RULES};
    if (!isMockMode()) return get<Alloc>(`${ENDPOINTS.SALES_ORDER(id)}/allocation`);
    await wait(300);
    const order = find(id);
    return clone<Alloc>({order, candidates: ranked(order), fallback: M.MOCK_FALLBACK_POLICY, rules: M.MOCK_ALLOCATION_RULES});
  },
  assignWarehouse: async (id: string, code: string) => {
    if (!isMockMode()) return post<SalesOrder>(`${ENDPOINTS.SALES_ORDER(id)}/allocation`, {warehouse: code});
    await wait(600);
    const o = find(id);
    const c = M.MOCK_ALLOC_CANDIDATES[o.region].find(x => x.code === code);
    if (!c) throw new Error('Warehouse is not eligible for this PIN.');
    if (c.stock !== 'All items available') throw new Error(`${c.name} cannot fulfil every item. Use partial allocation from the fallback policy.`);
    o.warehouse = labelOf(c);
    if (o.stage === 'Unassigned') o.stage = 'Paid';
    save();
    return clone(o);
  },

  pickList: async (id: string) => {
    type Pick = {order: SalesOrder; lines: PickLine[]; operators: string[]; checklist: string[]; slaHours: number};
    if (!isMockMode()) return get<Pick>(`${ENDPOINTS.SALES_ORDER(id)}/pick-list`);
    await wait(300);
    const order = find(id);
    const lines: PickLine[] = order.items.map(i => ({sku: i.sku, name: i.name, unit: i.unit === 'Bag' ? 'Bags' : 'Packs', pickQty: i.qty, ...(M.MOCK_PICK_BATCHES[i.sku] ?? {batch: 'BCH-0000', expiry: '2027-01-01', bin: 'C-01-01', available: i.qty, tone: '#64748b'})}));
    // FEFO: earliest expiry first.
    lines.sort((a, b) => a.expiry.localeCompare(b.expiry));
    return clone<Pick>({order, lines, operators: M.MOCK_OPERATORS, checklist: M.MOCK_TASK_CHECKLIST, slaHours: M.MOCK_ORDER_SLA_HOURS});
  },
  assignTask: async (id: string, task: Omit<FulfilmentTask, 'assignedAt'>) => {
    if (!isMockMode()) return post<SalesOrder>(`${ENDPOINTS.SALES_ORDER(id)}/task`, task);
    await wait(600);
    const o = find(id);
    if (!o.warehouse) throw new Error('Allocate a warehouse before assigning the task.');
    if (o.payment !== 'Paid') throw new Error('Payment is still pending for this order.');
    o.task = {...clone(task), assignedAt: new Date().toISOString()};
    save();
    return clone(o);
  },
  /** Checklist ticks are saved as the operator works. */
  updateChecklist: async (id: string, checklist: boolean[]) => {
    if (!isMockMode()) return post<SalesOrder>(`${ENDPOINTS.SALES_ORDER(id)}/task/checklist`, {checklist}, 'PUT');
    await wait(150);
    const o = find(id);
    if (o.task) o.task.checklist = [...checklist];
    save();
    return clone(o);
  },
};
