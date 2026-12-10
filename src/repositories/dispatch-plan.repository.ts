/** Dispatch planning (Figma 07.08 Logistics Assignment, 07.09 Scheduling, 07.10 Route Optimization, W11.10 Failed Delivery). */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/dispatch-plan.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/dispatch/plan';
const {db, save} = mockDb('dispatch-plan', () => ({
  logistics: clone(M.MOCK_LOGISTICS_STATE),
  schedule: clone(M.MOCK_SCHEDULE_STATE),
  route: clone(M.MOCK_ROUTE_STATE),
  failed: clone(M.MOCK_FAILED_STATE),
}));

const stamp = () => new Date().toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'});

export type LogisticsData = {partners: M.LogisticsPartner[]; lines: M.LoadLine[]; state: M.LogisticsState};
export type ScheduleData = {state: M.ScheduleState; partner: string};
export type RouteData = {stops: M.RouteStop[]; state: M.RouteState};
export type FailedData = {state: M.FailedState};
export type FailedDecision = {kind: 'reschedule'; slot: string; note: string} | {kind: 'return'; reason: string; note: string};

export const dispatchPlanRepository = {
  logistics: (): Promise<LogisticsData> => (isMockMode() ? mock({partners: M.MOCK_PARTNERS, lines: M.MOCK_LOAD_LINES, state: db.logistics}) : get<LogisticsData>(`${BASE}/logistics`)),
  /** Save the partner choice as a draft, or confirm it (Continue to Scheduling). */
  saveLogistics: async (partnerId: string, confirm: boolean): Promise<M.LogisticsState> => {
    if (!isMockMode()) return post<M.LogisticsState>(`${BASE}/logistics`, {partnerId, confirm});
    await wait(400);
    const p = M.MOCK_PARTNERS.find(x => x.id === partnerId);
    if (!p) throw new Error('Select a logistics partner.');
    db.logistics = {partnerId, status: confirm ? 'Assigned' : 'Draft', savedAt: stamp()};
    if (confirm) db.schedule.partner = p.name;
    save();
    return clone(db.logistics);
  },

  schedule: (): Promise<ScheduleData> => (isMockMode() ? mock({state: db.schedule, partner: db.schedule.partner ?? M.SCHEDULE_PARTNER_DEFAULT}) : get<ScheduleData>(`${BASE}/schedule`)),
  saveSchedule: async (s: M.ScheduleState, confirm: boolean): Promise<M.ScheduleState> => {
    if (!isMockMode()) return post<M.ScheduleState>(`${BASE}/schedule`, {...s, confirm});
    await wait(400);
    const clash = M.DOCK_RESERVATIONS.find(r => r.dock === s.dock && s.slot < r.to && s.slot + 2 > r.from);
    if (clash) throw new Error(`Dock ${s.dock} is reserved for ${clash.ref} in that window.`);
    const truck = M.TRUCK_TYPES.find(t => t.type === s.truckType);
    if (confirm && truck && truck.capacity < M.BATCH_WEIGHT_MT) throw new Error(`${truck.type} capacity (${truck.capacity} MT) is below the dispatch weight.`);
    db.schedule = {...s, status: confirm ? 'Scheduled' : 'Draft'};
    save();
    return clone(db.schedule);
  },

  route: (): Promise<RouteData> => (isMockMode() ? mock({stops: M.MOCK_ROUTE_STOPS, state: db.route}) : get<RouteData>(`${BASE}/route`)),
  saveRouteOrder: async (order: string[]): Promise<M.RouteState> => {
    if (!isMockMode()) return post<M.RouteState>(`${BASE}/route/order`, {order});
    await wait(250);
    db.route.order = [...order];
    save();
    return clone(db.route);
  },
  /** Re-run the optimizer: restores the optimal order, and on an already-optimal route trims the traffic delay a little. */
  recalculateRoute: async (): Promise<M.RouteState> => {
    if (!isMockMode()) return post<M.RouteState>(`${BASE}/route/recalculate`, {});
    await wait(700);
    const optimal = M.MOCK_ROUTE_STOPS.map(s => s.id);
    const wasOptimal = db.route.order.join() === optimal.join();
    db.route = {order: optimal, recalculated: wasOptimal ? Math.min(db.route.recalculated + 1, 3) : db.route.recalculated};
    save();
    return clone(db.route);
  },

  failed: (): Promise<FailedData> => (isMockMode() ? mock({state: db.failed}) : get<FailedData>(`${BASE}/failed`)),
  resolveFailed: async (d: FailedDecision): Promise<M.FailedState> => {
    if (!isMockMode()) return post<M.FailedState>(`${BASE}/failed/decision`, d);
    await wait(500);
    const f = db.failed;
    if (f.status !== 'Failed') throw new Error('A decision has already been recorded for this delivery.');
    f.steps = f.steps.map(s => ({...s, state: s.state === 'Review required' ? 'Approved' : s.state}));
    f.approval = 'Approved';
    f.decidedAt = stamp();
    const last = f.history[f.history.length - 1];
    if (d.kind === 'reschedule') {
      const [date] = d.slot.split(' · ');
      f.status = 'Rescheduled';
      f.nextSlot = date.replace(/ 2026$/, '');
      last.reason = 'Customer unavailable';
      last.decision = `Redelivery confirmed – ${d.slot}`;
      last.date = date;
    } else {
      f.status = 'Return to Origin';
      f.nextSlot = '—';
      last.reason = d.reason;
      last.decision = 'Return to origin approved';
    }
    save();
    return clone(f);
  },
};
