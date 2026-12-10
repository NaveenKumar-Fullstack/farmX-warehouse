/** Dispatch & Delivery operations (Figma 07 dashboard, 07.02 Ready for Dispatch, Order Details, W11.03 Assign Delivery Partner). */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/dispatch-ops.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/dispatch';
export type Assignment = {order: string; batch: string; deliveryType: string; partner: string; driverId: string; driver: string; vehicle: string; pickupDate: string; handover: string; at: string};
const {db, save} = mockDb('dispatch-ops', () => ({
  queue: clone(M.MOCK_QUEUE),
  assignments: [] as Assignment[],
}));

export type DispatchDashboard = {
  hero: typeof M.MOCK_DISPATCH_HERO;
  kpis: M.DashKpi[];
  planning: typeof M.MOCK_PLANNING;
  routes: typeof M.MOCK_ROUTE_STATS;
  queue: M.QueueItem[];
  queueTotal: number;
  performance: typeof M.MOCK_PERFORMANCE;
  status: typeof M.MOCK_DELIVERY_STATUS;
  pod: typeof M.MOCK_POD;
  alerts: M.DeliveryAlert[];
  deliveries: M.DeliveryRow[];
};
export type ReadyData = {
  kpis: M.ReadyKpi[];
  counts: typeof M.MOCK_READY_TABS;
  channels: typeof M.MOCK_CHANNEL_MIX;
  zones: typeof M.MOCK_ZONE_MIX;
  orders: M.ReadyOrder[];
  filters: typeof M.MOCK_READY_FILTERS;
  assigned: string[];
};
export type AssignData = {
  options: typeof M.MOCK_ASSIGN_OPTIONS;
  defaults: typeof M.MOCK_ASSIGN_DEFAULTS;
  vehicles: M.Vehicle[];
  eligible: M.EligiblePartner[];
  capacity: typeof M.MOCK_CAPACITY;
  review: typeof M.MOCK_REVIEW;
  assignments: Assignment[];
};
export type NewAssignment = Omit<Assignment, 'driver' | 'at' | 'batch'>;

export const dispatchOpsRepository = {
  dashboard: (): Promise<DispatchDashboard> =>
    isMockMode()
      ? mock({
          hero: M.MOCK_DISPATCH_HERO,
          kpis: M.MOCK_DISPATCH_KPIS,
          planning: M.MOCK_PLANNING,
          routes: M.MOCK_ROUTE_STATS,
          queue: db.queue,
          queueTotal: M.MOCK_QUEUE_TOTAL,
          performance: M.MOCK_PERFORMANCE,
          status: M.MOCK_DELIVERY_STATUS,
          pod: M.MOCK_POD,
          alerts: M.MOCK_DELIVERY_ALERTS,
          deliveries: M.MOCK_DELIVERIES,
        })
      : get<DispatchDashboard>(`${BASE}/dashboard`),
  ready: (): Promise<ReadyData> =>
    isMockMode()
      ? mock({kpis: M.MOCK_READY_KPIS, counts: M.MOCK_READY_TABS, channels: M.MOCK_CHANNEL_MIX, zones: M.MOCK_ZONE_MIX, orders: M.MOCK_READY_ORDERS, filters: M.MOCK_READY_FILTERS, assigned: db.assignments.map(a => a.order)})
      : get<ReadyData>(`${BASE}/ready`),
  order: (id: string): Promise<M.ReadyOrder> => {
    if (!isMockMode()) return get<M.ReadyOrder>(`${BASE}/orders/${encodeURIComponent(id)}`);
    const o = M.MOCK_READY_ORDERS.find(x => x.id === id);
    return o ? mock(o, 200) : wait(200).then(() => Promise.reject(new Error(`Order ${id} not found.`)));
  },
  assign: (): Promise<AssignData> =>
    isMockMode()
      ? mock({options: M.MOCK_ASSIGN_OPTIONS, defaults: M.MOCK_ASSIGN_DEFAULTS, vehicles: M.MOCK_VEHICLES, eligible: M.MOCK_ELIGIBLE, capacity: M.MOCK_CAPACITY, review: M.MOCK_REVIEW, assignments: db.assignments})
      : get<AssignData>(`${BASE}/assign`),
  /** Readiness-queue "…" menu: move a load between Ready / Staging / On Hold. */
  setQueueStatus: async (id: string, status: M.QueueStatus): Promise<M.QueueItem> => {
    if (!isMockMode()) return post<M.QueueItem>(`${BASE}/queue/${encodeURIComponent(id)}`, {status});
    await wait(300);
    const q = db.queue.find(x => x.id === id);
    if (!q) throw new Error('Load not found.');
    q.status = status;
    save();
    return clone(q);
  },
  /** Confirm the delivery partner / vehicle / driver for a dispatch batch (Review → confirm). */
  confirmAssignment: async (a: NewAssignment): Promise<Assignment> => {
    if (!isMockMode()) return post<Assignment>(`${BASE}/assignments`, a);
    await wait(500);
    const p = M.MOCK_ELIGIBLE.find(x => x.id === a.driverId);
    if (!p) throw new Error('Select an eligible driver.');
    if (p.status === 'Unavailable') throw new Error(`${p.name} is unavailable.`);
    const v = M.MOCK_VEHICLES.find(x => x.reg === a.vehicle);
    if (!v) throw new Error('Select a vehicle.');
    if (M.MOCK_CAPACITY.loadKg > v.capacityKg) throw new Error(`${v.reg} cannot carry ${M.MOCK_CAPACITY.loadKg} kg.`);
    if (!a.pickupDate) throw new Error('Choose the planned pickup date.');
    const rec: Assignment = {...a, batch: M.MOCK_REVIEW.batch, driver: `${p.short} (${p.id})`, at: new Date().toISOString()};
    db.assignments = [rec, ...db.assignments.filter(x => x.order !== a.order)];
    save();
    return clone(rec);
  },
};
