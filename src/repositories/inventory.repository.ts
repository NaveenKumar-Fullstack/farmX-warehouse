/** In Stock: SKU ledger, batches and reservations. In-memory mock db mirrors the API. */
import {ENDPOINTS, isMockMode} from '@/constants/api';
import * as M from '@/constants/mockData';
import type {Batch, Reservation, Sku, SkuStatus} from '@/types';
import {clone, get, mock, mockDb, pick, post, wait} from './http';

const {db, save} = mockDb('inventory', () => ({skus: clone(M.MOCK_SKUS), batches: clone(M.MOCK_BATCHES), reservations: clone(M.MOCK_RESERVATIONS)}));

/** Split a SKU total into 2–4 dated batches when the mock has none recorded. */
function batchesFor(s: Sku): Batch[] {
  const known = db.batches[s.sku];
  if (known) return known;
  const n = s.total ? 2 + (s.sku.length % 3) : 0;
  const out: Batch[] = [];
  let left = {total: s.total, available: s.available, reserved: s.reserved, hold: s.hold};
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const part = (k: keyof typeof left) => (last ? left[k] : Math.round(s[k] / n / 10) * 10);
    const b = {total: part('total'), available: part('available'), reserved: part('reserved'), hold: part('hold')};
    left = {total: left.total - b.total, available: left.available - b.available, reserved: left.reserved - b.reserved, hold: left.hold - b.hold};
    const m = String(1 + i * 3).padStart(2, '0');
    out.push({batch: `${s.sku[0]}2400${i + 1}`, mfg: `2025-${m}-05`, exp: `2027-${m}-05`, ...b});
  }
  db.batches[s.sku] = out;
  return out;
}

export const skuStatus = (s: Pick<Sku, 'available' | 'total'>): SkuStatus => (s.available <= 0 ? 'Out of stock' : s.available < Math.max(200, s.total * 0.1) ? 'Low stock' : 'In-stock');

export const inventory = {
  summary: () => pick({kpis: M.MOCK_STOCK_SUMMARY, categories: M.MOCK_STOCK_CATEGORIES, status: M.MOCK_STOCK_STATUS, insights: M.MOCK_STOCK_INSIGHTS}, ENDPOINTS.INVENTORY),
  skus: () => (isMockMode() ? mock({skus: db.skus, categories: M.MOCK_SKU_CATEGORIES, uoms: M.MOCK_SKU_UOMS}) : get<{skus: Sku[]; categories: string[]; uoms: string[]}>(ENDPOINTS.SKUS)),
  createSku: async (s: Sku) => {
    if (!isMockMode()) return post<Sku>(ENDPOINTS.SKUS, s);
    await wait(500);
    if (db.skus.some(x => x.sku.toUpperCase() === s.sku.toUpperCase())) throw new Error(`SKU ${s.sku} already exists.`);
    db.skus.unshift(clone(s));
    save();
    return clone(s);
  },
  batches: async (sku: string) => {
    if (!isMockMode()) return get<{sku: Sku; batches: Batch[]}>(ENDPOINTS.SKU_BATCHES(sku));
    await wait(300);
    const s = db.skus.find(x => x.sku === sku);
    if (!s) throw new Error(`SKU ${sku} was not found.`);
    return clone({sku: s, batches: batchesFor(s)});
  },
  deleteBatch: async (sku: string, batch: string) => {
    if (!isMockMode()) return post<{ok: true}>(`${ENDPOINTS.SKU_BATCHES(sku)}/${encodeURIComponent(batch)}`, {}, 'DELETE');
    await wait(300);
    const s = db.skus.find(x => x.sku === sku);
    const list = db.batches[sku] ?? [];
    const b = list.find(x => x.batch === batch);
    if (!s || !b) throw new Error('Batch not found');
    if (b.reserved > 0) throw new Error(`${batch} has ${b.reserved} reserved units. Release the reservation first.`);
    db.batches[sku] = list.filter(x => x.batch !== batch);
    Object.assign(s, {total: s.total - b.total, available: s.available - b.available, hold: s.hold - b.hold});
    save();
    return {ok: true as const};
  },
  reservations: () =>
    isMockMode()
      ? mock({rows: db.reservations, policy: M.MOCK_ALLOCATION_POLICY, categories: M.MOCK_SKU_CATEGORIES})
      : get<{rows: Reservation[]; policy: string; categories: string[]}>(ENDPOINTS.RESERVATIONS),
  release: async (id: string) => {
    if (!isMockMode()) return post<{ok: true}>(`${ENDPOINTS.RESERVATIONS}/${encodeURIComponent(id)}`, {}, 'DELETE');
    await wait(400);
    const r = db.reservations.find(x => x.id === id);
    if (!r) throw new Error('Reservation not found');
    db.reservations = db.reservations.filter(x => x.id !== id);
    const s = db.skus.find(x => x.sku === r.sku);
    if (s) Object.assign(s, {reserved: Math.max(s.reserved - r.qty, 0), available: s.available + r.qty});
    const b = db.batches[r.sku]?.find(x => x.batch === r.batch);
    if (b) Object.assign(b, {reserved: Math.max(b.reserved - r.qty, 0), available: b.available + r.qty});
    save();
    return {ok: true as const};
  },
};
