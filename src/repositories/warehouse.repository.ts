/**
 * The only data access layer. Mock mode (no NEXT_PUBLIC_API_BASE_URL) returns the
 * data in `src/constants/mockData.ts`; api mode calls `ENDPOINTS`. Pages never
 * change when the backend is connected.
 */
import {ENDPOINTS, isMockMode} from '@/constants/api';
import * as M from '@/constants/mockData';
import {ALL_MODULES} from '@/mocks/modules.mock';
import {clone, get, mock, mockDb, pick, post, wait} from './http';
import {inventory} from './inventory.repository';
import {ledger} from './ledger.repository';
import {orders} from './orders.repository';
import {receiving} from './receiving.repository';
import type {GateDraft, GateShipment, GateStatus, GateVehicle, WeighPhase, Weighment} from '@/types';

// ── Gate mock "database" (in memory, lives until reload — mirrors the API) ──
const {db: gateDb, save: saveGate} = mockDb('gate', () => ({shipments: clone(M.MOCK_GATE_SHIPMENTS), weighments: [] as Weighment[], seq: M.MOCK_GATE_SHIPMENTS.length}));
/** "mh12ab1234" / "MH 12 AB 1234" → "MH-12-AB-1234" so lookups ignore spacing. */
export const normalizePlate = (v: string) => {
  const raw = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = raw.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/);
  return m ? [m[1], m[2], m[3], m[4]].filter(Boolean).join('-') : raw;
};
const nowLabel = () => new Date().toLocaleString('en-IN', {hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short', year: 'numeric'});

const gate = {
  /** Gate dashboard for a node ('all' = every node). Nodes without traffic return an empty queue. */
  dashboard: (node = 'all') => {
    type Gate = {kpis: typeof M.MOCK_GATE_KPIS; emptyKpis: typeof M.MOCK_GATE_EMPTY_KPIS; entry: typeof M.MOCK_GATE_ENTRY_STATUS; activity: typeof M.MOCK_GATE_ACTIVITY; shipments: GateShipment[]; bays: string[]; scaleSync: string; next: {id: string; po: string}};
    if (!isMockMode()) return get<Gate>(ENDPOINTS.GATE, {node});
    const live = M.MOCK_GATE_ACTIVE_NODES.includes(node);
    return mock<Gate>({
      kpis: M.MOCK_GATE_KPIS, emptyKpis: M.MOCK_GATE_EMPTY_KPIS, entry: M.MOCK_GATE_ENTRY_STATUS, activity: live ? M.MOCK_GATE_ACTIVITY : [],
      shipments: live ? gateDb.shipments : [], bays: M.MOCK_GATE_BAYS, scaleSync: M.MOCK_GATE_SCALE_SYNC,
      next: {id: `SHP-2026-${String(gateDb.seq + 1).padStart(3, '0')}`, po: `PO-2026-${1264 + gateDb.seq}`},
    });
  },
  shipment: async (id: string) => {
    type Detail = {shipment: GateShipment; tracking: typeof M.MOCK_GATE_TRACKING; summary: typeof M.MOCK_GATE_TRACK_SUMMARY; docSlots: typeof M.MOCK_GATE_DOC_SLOTS; intake: string};
    if (!isMockMode()) return get<Detail>(ENDPOINTS.GATE_SHIPMENT(id));
    await wait(300);
    const s = gateDb.shipments.find(x => x.id === id);
    if (!s) throw new Error(`Shipment ${id} was not found.`);
    return clone<Detail>({shipment: s, tracking: M.MOCK_GATE_TRACKING, summary: M.MOCK_GATE_TRACK_SUMMARY, docSlots: M.MOCK_GATE_DOC_SLOTS, intake: M.MOCK_GATE_INTAKE});
  },
  weighbridge: () => pick(M.MOCK_WEIGHBRIDGE, `${ENDPOINTS.GATE}/weighbridge`),
  /** Options for the Create Shipment wizard. */
  formOptions: () =>
    pick(
      {recipients: M.MOCK_GATE_RECIPIENTS, transport: M.MOCK_GATE_TRANSPORT_TYPES, sources: M.MOCK_GATE_SOURCES, purposes: M.MOCK_GATE_PURPOSES, catalogue: M.MOCK_GATE_CATALOGUE, docSlots: M.MOCK_GATE_DOC_SLOTS, bays: M.MOCK_GATE_BAYS, draft: M.MOCK_GATE_DRAFT, intake: M.MOCK_GATE_INTAKE},
      `${ENDPOINTS.GATE}/form-options`,
    ),
  anpr: async () => (isMockMode() ? (await wait(900), M.MOCK_GATE_ANPR) : (await get<{plate: string}>(`${ENDPOINTS.GATE}/anpr`)).plate),
  saveShipment: async (d: GateDraft): Promise<GateShipment> => {
    if (!isMockMode()) return d.id ? post(ENDPOINTS.GATE_SHIPMENT(d.id), d, 'PUT') : post(ENDPOINTS.GATE_SHIPMENTS, d);
    await wait(700);
    const existing = d.id ? gateDb.shipments.find(s => s.id === d.id) : undefined;
    if (existing) {
      Object.assign(existing, clone(d));
      saveGate();
      return clone(existing);
    }
    gateDb.seq += 1;
    const n = String(gateDb.seq).padStart(3, '0');
    const s: GateShipment = {...clone(d), id: `SHP-2026-${n}`, ref: `2026-${1263 + gateDb.seq}`, po: `PO-2026-${1263 + gateDb.seq}`, status: 'Arrived'};
    gateDb.shipments.unshift(s);
    saveGate();
    return clone(s);
  },
  deleteShipment: async (id: string) => {
    if (!isMockMode()) return post<{ok: true}>(ENDPOINTS.GATE_SHIPMENT(id), {}, 'DELETE');
    await wait(300);
    gateDb.shipments = gateDb.shipments.filter(s => s.id !== id);
    saveGate();
    return {ok: true as const};
  },
  setStatus: async (id: string, status: GateStatus) => {
    if (!isMockMode()) return post<GateShipment>(ENDPOINTS.GATE_IN(id), {status});
    await wait(500);
    const s = gateDb.shipments.find(x => x.id === id);
    if (!s) throw new Error('Shipment not found');
    if (s.status === 'Blocked' && status !== 'Blocked' && !s.docs.some(d => d.slot === 'eway')) throw new Error('Cannot gate-in: E-way bill is still missing.');
    s.status = status;
    saveGate();
    return clone(s);
  },
  /** Find a vehicle at the weighbridge by plate (any spacing). */
  vehicle: async (reg: string): Promise<GateVehicle | null> => {
    if (!isMockMode()) return get<GateVehicle | null>(ENDPOINTS.GATE_VEHICLE(normalizePlate(reg)));
    await wait(250);
    const plate = normalizePlate(reg);
    const known = M.MOCK_GATE_VEHICLES.find(v => v.vehicle === plate);
    // Newest open shipment for this plate wins (the list is newest-first).
    const s = gateDb.shipments.find(x => normalizePlate(x.vehicle) === plate && x.status !== 'Completed') ?? gateDb.shipments.find(x => normalizePlate(x.vehicle) === plate);
    if (!s) return known ? clone(known) : null;
    const tareKg = known?.tareKg ?? 8400;
    const net = s.items.reduce((t, i) => t + i.qty * i.unitKg, 0);
    return {vehicle: plate, driver: s.driver, licence: 'DL Valid', shipmentId: s.id, bay: s.bay, type: s.transport.split(' (')[0]!, tareKg, grossKg: tareKg + net};
  },
  weighments: () => (isMockMode() ? mock(gateDb.weighments, 150) : get<Weighment[]>(ENDPOINTS.GATE_WEIGHMENTS)),
  saveWeighment: async (v: GateVehicle, phase: WeighPhase, kg: number): Promise<Weighment> => {
    if (!isMockMode()) return post(ENDPOINTS.GATE_WEIGHMENTS, {vehicle: v.vehicle, phase, kg});
    await wait(600);
    const tare = gateDb.weighments.find(w => w.vehicle === v.vehicle && w.phase === 'tare');
    if (phase === 'gross' && kg <= (tare?.kg ?? 0)) throw new Error('Gross weight must be more than the tare weight.');
    const w: Weighment = {id: `WB-${Date.now().toString().slice(-6)}`, vehicle: v.vehicle, phase, kg, at: nowLabel(), driver: v.driver, netKg: phase === 'gross' && tare ? kg - tare.kg : undefined};
    gateDb.weighments.unshift(w);
    const s = v.shipmentId ? gateDb.shipments.find(x => x.id === v.shipmentId) : undefined;
    if (s) s.status = phase === 'gross' ? 'Completed' : 'In Progress';
    saveGate();
    return clone(w);
  },
};

export const warehouseRepository = {
  login: async (email: string, password: string): Promise<{user: typeof M.MOCK_USER}> => {
    if (!isMockMode()) return post(ENDPOINTS.LOGIN, {email, password});
    await wait(600);
    if (email.trim().toLowerCase() !== M.MOCK_DEMO_LOGIN.email || password !== M.MOCK_DEMO_LOGIN.password) {
      throw new Error('The email or password is incorrect.');
    }
    return {user: clone(M.MOCK_USER)};
  },
  signup: async (body: {name: string; email: string; password: string}): Promise<{user: typeof M.MOCK_USER}> => {
    if (!isMockMode()) return post(ENDPOINTS.SIGNUP, body);
    await wait(700);
    if (body.email.trim().toLowerCase() === M.MOCK_DEMO_LOGIN.email) throw new Error('An account with this email already exists.');
    const first = body.name.trim().split(/\s+/)[0] ?? 'User';
    return {user: {...M.MOCK_USER, id: 'u-new', name: first, email: body.email.trim(), initials: first[0]!.toUpperCase(), role: 'Warehouse Operator'}};
  },

  warehouses: () => pick(M.MOCK_WAREHOUSES, ENDPOINTS.WAREHOUSES),

  overview: () =>
    pick(
      {kpis: M.MOCK_OVERVIEW_KPIS, stockByWarehouse: M.MOCK_STOCK_BY_WAREHOUSE, flow: M.MOCK_INBOUND_OUTBOUND, orderStatus: M.MOCK_ORDER_STATUS, tiles: M.MOCK_OPS_TILES, liveAlerts: M.MOCK_LIVE_ALERTS, dispatch: M.MOCK_DISPATCH_READY, cold: M.MOCK_COLD_ITEMS},
      ENDPOINTS.OVERVIEW,
    ),
  stock: () => pick({kpis: M.MOCK_STOCK_KPIS, nodes: M.MOCK_WAREHOUSES.slice(0, 5), category: M.MOCK_STOCK_CATEGORY, trend: M.MOCK_STOCK_TREND}, ENDPOINTS.STOCK),
  fulfilment: () => pick({stages: M.MOCK_FULFIL_STAGES, kpis: M.MOCK_FULFIL_KPIS, trend: M.MOCK_FULFIL_TREND, rate: M.MOCK_FULFIL_RATE, statusMix: M.MOCK_ORDER_STATUS_MIX, performance: M.MOCK_WAREHOUSE_PERFORMANCE, orders: M.MOCK_ORDERS.slice(0, 3), note: M.MOCK_DOCK_NOTE}, ENDPOINTS.FULFILMENT),
  roleHome: (role: string) => pick({profile: {...M.MOCK_ROLE_PROFILE, role}, tasks: M.MOCK_ROLE_TASKS, ownership: M.MOCK_OWNERSHIP_CARDS, pickList: M.MOCK_PICK_LIST, scanner: M.MOCK_SCANNER}, ENDPOINTS.ROLE_HOME, {role}),
  ownership: () => pick({cards: M.MOCK_OWNERSHIP_CARDS, mix: M.MOCK_OWNERSHIP_MIX, ageing: M.MOCK_AGEING, vendors: M.MOCK_VENDORS, liability: M.MOCK_SOR_LIABILITY, vendorTotal: M.MOCK_VENDOR_TOTAL}, ENDPOINTS.OWNERSHIP),
  sla: () => pick({kpis: M.MOCK_SLA_KPIS, trend: M.MOCK_SLA_TREND, breaches: M.MOCK_SLA_BREACHES, table: M.MOCK_KPI_TABLE, hubs: M.MOCK_HUBS}, ENDPOINTS.SLA),
  orders: () => pick({orders: M.MOCK_ORDERS, tabs: M.MOCK_ORDER_ALERT_TABS, note: M.MOCK_DOCK_NOTE}, ENDPOINTS.ORDERS),
  alerts: () => pick({alerts: M.MOCK_ALERTS, tabs: M.MOCK_ALERT_TABS, gate: M.MOCK_GATE_BLOCK}, ENDPOINTS.ALERTS),
  notifications: () => pick({notifications: M.MOCK_NOTIFICATIONS, announcements: M.MOCK_ANNOUNCEMENTS, filters: M.MOCK_SEARCH_FILTERS}, ENDPOINTS.NOTIFICATIONS),
  search: async (q: string, scope?: string) => {
    if (!isMockMode()) return get<typeof M.MOCK_SEARCH_INDEX>(ENDPOINTS.SEARCH, {q, ...(scope ? {scope} : {})});
    await wait(150);
    const needle = q.trim().toLowerCase();
    return M.MOCK_SEARCH_INDEX.filter(r => (!scope || r.type.toLowerCase().replace(' ', '') === scope) && (!needle || `${r.code} ${r.title}`.toLowerCase().includes(needle)));
  },
  gate,
  receiving,
  inventory,
  ledger,
  sales: orders,
  module: (slug: string) => {
    const m = ALL_MODULES.find(x => x.slug === slug);
    if (isMockMode()) return m ? mock(m) : Promise.reject(new Error('Module not found'));
    return get<typeof m>(ENDPOINTS.MODULE(slug));
  },
};
