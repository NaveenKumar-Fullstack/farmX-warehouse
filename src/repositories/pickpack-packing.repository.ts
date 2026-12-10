/** Picking & Packing — packing flow: Packing List → Packing Station → Packing QC & Seal → Ready for Dispatch. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/pickpack-packing.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/wms/pick-pack/packing';

type QcState = typeof M.MOCK_QC_DEFAULTS;
const {db, save} = mockDb('pickpack-packing', () => ({
  orders: clone(M.MOCK_PACK_ORDERS),
  stations: clone(M.MOCK_PACK_STATIONS),
  station: {items: clone(M.MOCK_STATION_ITEMS), carton: M.MOCK_RECOMMENDED_CARTON, notes: [] as string[], status: 'Packing' as 'Packing' | 'Packed'},
  qc: clone(M.MOCK_QC_DEFAULTS) as QcState,
  qcStatus: 'Awaiting QC' as 'Awaiting QC' | 'Approved' | 'Rejected',
  dispatched: false,
}));

export type PackingListData = {
  orders: M.PackOrder[];
  groups: typeof M.MOCK_PACK_GROUPS;
  total: number;
  pages: number;
  summary: typeof M.MOCK_PACK_SUMMARY;
  stations: M.PackStation[];
  packers: string[];
};
export type StationData = {
  meta: typeof M.MOCK_STATION_META;
  order: typeof M.MOCK_STATION_ORDER;
  progress: typeof M.MOCK_STATION_PROGRESS;
  items: M.StationItem[];
  cartons: M.Carton[];
  recommended: string;
  carton: string;
  barcode: typeof M.MOCK_BARCODE;
  notes: string[];
};
export type QcData = {
  header: typeof M.MOCK_QC_HEADER;
  checklist: string[];
  integrity: string[];
  labels: string[];
  images: typeof M.MOCK_QC_IMAGES;
  state: QcState;
  summary: typeof M.MOCK_QC_SUMMARY;
  products: typeof M.MOCK_QC_PRODUCTS;
};
export type HandoverData = {
  info: typeof M.MOCK_HANDOVER;
  products: typeof M.MOCK_HANDOVER_PRODUCTS;
  checklist: string[];
  docs: typeof M.MOCK_HANDOVER_DOCS;
  dispatched: boolean;
};

export const pickpackPackingRepository = {
  list: (): Promise<PackingListData> =>
    isMockMode()
      ? mock({orders: db.orders, groups: M.MOCK_PACK_GROUPS, total: M.MOCK_PACK_TOTAL, pages: M.MOCK_PACK_PAGES, summary: M.MOCK_PACK_SUMMARY, stations: db.stations, packers: M.MOCK_PACKERS})
      : get<PackingListData>(BASE),

  /** Assign (or reassign) a packer to an order; an assigned order can then be opened at a station. */
  assignPacker: async (orderId: string, packer: string): Promise<M.PackOrder> => {
    if (!isMockMode()) return post<M.PackOrder>(`${BASE}/orders/${encodeURIComponent(orderId)}/packer`, {packer});
    await wait(400);
    const o = db.orders.find(x => x.id === orderId);
    if (!o) throw new Error('Order not found.');
    if (!packer) throw new Error('Select a packer.');
    o.packer = packer;
    o.action = 'open';
    save();
    return clone(o);
  },

  assignStation: async (stationId: string, packer: string): Promise<M.PackStation> => {
    if (!isMockMode()) return post<M.PackStation>(`${BASE}/stations/${encodeURIComponent(stationId)}`, {packer});
    await wait(400);
    const s = db.stations.find(x => x.id === stationId);
    if (!s) throw new Error('Station not found.');
    if (!packer) throw new Error('Select a packer.');
    s.packer = packer;
    s.status = 'Active';
    save();
    return clone(s);
  },

  station: (orderId?: string | null): Promise<StationData> => {
    if (!isMockMode()) return get<StationData>(`${BASE}/station`, orderId ? {order: orderId} : undefined);
    const row = db.orders.find(o => o.id === orderId);
    const order = row ? {...M.MOCK_STATION_ORDER, id: row.id, destination: row.id === M.MOCK_STATION_ORDER.id ? M.MOCK_STATION_ORDER.destination : `${row.destination}, AP`} : M.MOCK_STATION_ORDER;
    return mock({
      meta: M.MOCK_STATION_META,
      order,
      progress: M.MOCK_STATION_PROGRESS,
      items: db.station.items,
      cartons: M.MOCK_CARTONS,
      recommended: M.MOCK_RECOMMENDED_CARTON,
      carton: db.station.carton,
      barcode: M.MOCK_BARCODE,
      notes: db.station.notes,
    });
  },

  addNote: async (note: string): Promise<string[]> => {
    if (!isMockMode()) return post<string[]>(`${BASE}/station/notes`, {note});
    await wait(300);
    if (!note.trim()) throw new Error('Write a note first.');
    db.station.notes.push(note.trim());
    save();
    return clone(db.station.notes);
  },

  /** Packer finishes packing: every item packed in full, carton chosen. Moves the order to QC. */
  completePacking: async (items: M.StationItem[], carton: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/station/complete`, {items, carton});
    await wait(500);
    if (items.some(i => !i.checked || i.packQty !== i.pickQty)) throw new Error('Pack every item in full before completing.');
    if (M.MOCK_CARTONS.find(c => c.id === carton)?.tooSmall) throw new Error('Selected carton is too small.');
    db.station = {...db.station, items: clone(items), carton, status: 'Packed'};
    db.qcStatus = 'Awaiting QC';
    save();
  },

  /** Repack: reset item checks / quantities and carton to the recommendation. */
  resetPacking: async (): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/station/reset`, {});
    await wait(250);
    db.station.items = M.MOCK_STATION_ITEMS.map(i => ({...i, packQty: 0, checked: false}));
    db.station.carton = M.MOCK_RECOMMENDED_CARTON;
    db.station.status = 'Packing';
    save();
  },

  qc: (): Promise<QcData> =>
    isMockMode()
      ? mock({header: {...M.MOCK_QC_HEADER, status: db.qcStatus}, checklist: M.MOCK_QC_CHECKLIST, integrity: M.MOCK_QC_INTEGRITY, labels: M.MOCK_QC_LABELS, images: M.MOCK_QC_IMAGES, state: db.qc, summary: M.MOCK_QC_SUMMARY, products: M.MOCK_QC_PRODUCTS})
      : get<QcData>(`${BASE}/qc`),

  saveQc: async (state: QcState): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/qc`, state, 'PUT');
    await wait(350);
    if (state.notes.length > 500) throw new Error('Notes must be 500 characters or fewer.');
    db.qc = clone(state);
    save();
  },

  approveQc: async (state: QcState): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/qc/approve`, state);
    await wait(500);
    if (state.checks.some(c => !c)) throw new Error('Complete all 6 QC checks.');
    if (!state.seal.trim()) throw new Error('Enter the seal number.');
    if (state.status !== 'Pass') throw new Error('Set QC Status to Pass.');
    db.qc = clone(state);
    db.qcStatus = 'Approved';
    db.dispatched = false;
    save();
  },

  rejectQc: async (state: QcState): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/qc/reject`, state);
    await wait(400);
    db.qc = clone({...state, status: 'Fail' as const});
    db.qcStatus = 'Rejected';
    db.station.status = 'Packing';
    save();
  },

  handover: (): Promise<HandoverData> =>
    isMockMode()
      ? mock({info: M.MOCK_HANDOVER, products: M.MOCK_HANDOVER_PRODUCTS, checklist: M.MOCK_HANDOVER_CHECKLIST, docs: M.MOCK_HANDOVER_DOCS, dispatched: db.dispatched})
      : get<HandoverData>(`${BASE}/handover`),

  sendToDispatch: async (orderId: string): Promise<void> => {
    if (!isMockMode()) return post<void>(`${BASE}/handover/${encodeURIComponent(orderId)}/dispatch`, {});
    await wait(500);
    db.dispatched = true;
    save();
  },
};
