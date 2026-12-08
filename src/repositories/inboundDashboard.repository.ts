/** Receiving & Inbound Management dashboard data. */
import {isMockMode} from '@/constants/api';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import type {DayId} from '@/mocks/dashboards.mock';
import * as M from '@/mocks/inboundDashboard.mock';
import {clone, get, wait} from './http';

export const INBOUND_DASHBOARD_ENDPOINT = '/wms/inbound/dashboard';

export type InboundDashboard = {
  kpis: M.InboundKpi[];
  schedule: M.ScheduleItem[];
  docks: M.DockSlot[];
  progress: typeof M.MOCK_RECEIVING_PROGRESS;
  trend: typeof M.MOCK_INBOUND_TREND;
  shipments: M.IncomingShipment[];
  suppliers: M.TopSupplier[];
};

/** Share of the network's inbound volume handled by a node (Main Warehouse = 1). */
const share = (warehouse: string) => (warehouse === 'all' || warehouse === 'mother' ? 1 : Math.max(0.15, (MOCK_WAREHOUSES.find(w => w.id === warehouse)?.share ?? 38.3) / 38.3));
const dayFactor = (day: DayId) => (day === 'today' ? 1 : day === 'yesterday' ? 0.88 : 6.2);

export const inboundDashboardRepository = {
  get: async (warehouse: string, day: DayId): Promise<InboundDashboard> => {
    if (!isMockMode()) return get<InboundDashboard>(INBOUND_DASHBOARD_ENDPOINT, {warehouse, day});
    await wait(280);
    const f = share(warehouse) * dayFactor(day);
    const n = (v: number) => Math.max(0, Math.round(v * f));
    const keep = Math.max(4, Math.round(M.MOCK_INCOMING_SHIPMENTS.length * Math.min(1, share(warehouse))));
    return clone({
      kpis: M.MOCK_INBOUND_KPIS.map(k => ({...k, value: n(k.value)})),
      schedule: M.MOCK_RECEIVING_SCHEDULE,
      docks: M.MOCK_DOCK_APPOINTMENTS,
      progress: M.MOCK_RECEIVING_PROGRESS.map(p => ({...p, value: Math.max(1, n(p.value))})),
      trend: M.MOCK_INBOUND_TREND.map(t => ({...t, value: Math.max(1, Math.round(t.value * share(warehouse)))})),
      shipments: M.MOCK_INCOMING_SHIPMENTS.slice(0, keep),
      suppliers: M.MOCK_TOP_SUPPLIERS.map(s => ({...s, units: n(s.units)})),
    });
  },
};
