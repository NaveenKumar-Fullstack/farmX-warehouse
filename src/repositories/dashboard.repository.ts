/**
 * Data for the dashboard screens added from the Figma set (reconciliation,
 * shipment and smart-warehouse dashboards, today's activity check).
 * Mock mode reads src/mocks/dashboards.mock.ts; api mode calls the endpoints below,
 * which must return the same shapes.
 */
import {isMockMode} from '@/constants/api';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import * as D from '@/mocks/dashboards.mock';
import {clone, get, mock, post, wait} from './http';

export const DASHBOARD_ENDPOINTS = {
  RECONCILIATION: '/wms/dashboard/reconciliation',
  SHIPMENTS: '/wms/dashboard/shipments',
  CHANGE_DOCK: (truck: string) => `/wms/trucks/${encodeURIComponent(truck)}/dock`,
  SMART: '/wms/dashboard/smart',
  ACTIVITY: '/wms/dashboard/activity',
};

// The reconciliation Figma groups digits in thousands (248,320).
const nf = (n: number) => n.toLocaleString('en-US');
const nodeOf = (id: string) => MOCK_WAREHOUSES.find(w => w.id === id) ?? MOCK_WAREHOUSES[0]!;

/** Mock trucks live in memory so "Change Dock" sticks until reload. */
const trucks = clone(D.MOCK_TRUCKS);

export const dashboardRepository = {
  /** End-of-day reconciliation for one node ('all' → every node combined). */
  reconciliation: async (warehouse: string, day: D.DayId): Promise<D.ReconciliationData> => {
    if (!isMockMode()) return get(DASHBOARD_ENDPOINTS.RECONCILIATION, {warehouse, day});
    await wait(350);
    const B = D.MOCK_RECONCILIATION_BASE;
    const node = nodeOf(warehouse);
    // Mother WH carries the Figma figures; every other node is scaled by its stock share.
    const f = warehouse === 'all' ? 2.6 : warehouse === 'mother' ? 1 : node.share / 38.3;
    const dayF = day === 'today' ? 1 : day === 'yesterday' ? 0.97 : 1.02;
    const r = (n: number) => Math.round(n * f * dayF);
    const physical = r(B.physical);
    const accounting = r(B.accounting);
    const variance = physical - accounting;
    return {
      warehouse: warehouse === 'all' ? 'All warehouses' : `${node.kind === 'mother' ? 'Mother warehouse' : node.name} — ${node.location.split(' ')[0]}`,
      variance,
      kpis: [
        {id: 'physical', label: 'Physical stock', value: `${nf(physical)} units`, hint: 'Warehouse floor + QC + dispatch', icon: 'cube'},
        {id: 'accounting', label: 'Accounting stock', value: `${nf(accounting)} units`, hint: 'GRN and invoice records'},
        {id: 'variance', label: 'Variance to reconcile', value: `${nf(variance)} units`, hint: variance ? 'Action required before day close' : 'Balanced — nothing to review'},
        {id: 'value', label: 'Stock value', value: `₹${(B.valueCr * f * dayF).toFixed(2)} Cr`, hint: 'Gross merchandise value'},
      ],
      movement: B.movement.map(m => ({label: m.label, value: `${nf(r(m.inbound))} / ${nf(r(m.outbound))}`})),
      reconciliation: [
        {label: 'Physically counted', value: `${nf(physical)} units`},
        {label: 'Accounted in system', value: `${nf(accounting)} units`},
        {label: 'Difference', value: `${nf(variance)} units to review`},
      ],
      velocity: B.velocity,
      actions: B.actions,
    };
  },

  shipments: () =>
    isMockMode()
      ? mock({trucks, docks: D.MOCK_DOCKS, load: D.MOCK_LOAD_BALANCE, brands: D.MOCK_STOCK_BY_BRAND, brandTotal: D.MOCK_BRAND_TOTAL, route: D.MOCK_ROUTE, kpis: D.MOCK_SHIPMENT_KPIS}, 120)
      : get<{trucks: D.Truck[]; docks: string[]; load: typeof D.MOCK_LOAD_BALANCE; brands: typeof D.MOCK_STOCK_BY_BRAND; brandTotal: string; route: typeof D.MOCK_ROUTE; kpis: typeof D.MOCK_SHIPMENT_KPIS}>(DASHBOARD_ENDPOINTS.SHIPMENTS),

  changeDock: async (truckId: string, dock: string): Promise<D.Truck> => {
    if (!isMockMode()) return post(DASHBOARD_ENDPOINTS.CHANGE_DOCK(truckId), {dock});
    await wait(500);
    const t = trucks.find(x => x.id === truckId);
    if (!t) throw new Error(`Truck ${truckId} was not found.`);
    if (trucks.some(x => x.id !== truckId && x.dock === dock)) throw new Error(`Dock ${dock} is already assigned to another truck.`);
    t.dock = dock;
    return clone(t);
  },

  smart: () =>
    isMockMode()
      ? mock({kpis: D.MOCK_SMART_KPIS, capacity: D.MOCK_CAPACITY, inventory: D.MOCK_INVENTORY_OVERVIEW, activity: D.MOCK_FULFILMENT_ACTIVITY, movement: D.MOCK_TOP_MOVEMENT, footer: D.MOCK_SMART_FOOTER, refill: D.MOCK_REFILL_ALERT}, 120)
      : get<{kpis: typeof D.MOCK_SMART_KPIS; capacity: typeof D.MOCK_CAPACITY; inventory: typeof D.MOCK_INVENTORY_OVERVIEW; activity: typeof D.MOCK_FULFILMENT_ACTIVITY; movement: typeof D.MOCK_TOP_MOVEMENT; footer: typeof D.MOCK_SMART_FOOTER; refill: typeof D.MOCK_REFILL_ALERT}>(DASHBOARD_ENDPOINTS.SMART),

  /** Whether a node had any movement in the range (drives the empty state). */
  hasActivity: async (warehouse: string, range: D.RangeId): Promise<boolean> => {
    if (!isMockMode()) return (await get<{active: boolean}>(DASHBOARD_ENDPOINTS.ACTIVITY, {warehouse, range})).active;
    await wait(120);
    return !(range === 'today' && D.MOCK_IDLE_TODAY.includes(warehouse));
  },
};
