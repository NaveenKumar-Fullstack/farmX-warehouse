/** QR labelling module (W7). Mock mode keeps state in sessionStorage; otherwise calls the API. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/qr.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

export const QR_ENDPOINTS = {
  QUEUE: '/wms/qr/consignments',
  IMPORT: '/wms/qr/consignments/import',
  HIERARCHY: (cn: string) => `/wms/qr/consignments/${cn}/hierarchy`,
  LABELS: (cn: string) => `/wms/qr/consignments/${cn}/labels`,
  PRINTED: '/wms/qr/printed',
  VALIDATE: '/wms/qr/printed/validate',
  REPRINT: (id: string) => `/wms/qr/printed/${id}/reprint`,
  GS1: '/wms/qr/gs1',
  RELABEL: '/wms/qr/relabel',
};

const {db, save} = mockDb('qr', () => ({
  cns: clone(M.MOCK_QR_CONSIGNMENTS),
  importable: clone(M.MOCK_QR_IMPORTABLE),
  hierarchies: {} as Record<string, M.HierarchyLevel[]>,
  runs: clone(M.MOCK_GENERATED_RUNS),
  printed: clone(M.MOCK_PRINTED_LABELS),
  gs1: clone(M.MOCK_GS1_MAPPINGS),
  relabelSeq: 48300,
}));

const nowLabel = () => {
  const d = new Date();
  return `${d.toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'})}, ${d.toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit'})}`;
};
export const totalQty = (c: M.QrConsignment) => c.products.reduce((t, p) => t + p.qty, 0);

/** Default nesting so the last level equals the consignment quantity. */
export const defaultHierarchy = (qty: number): M.HierarchyLevel[] => (qty % 10 === 0 ? [{type: 'Pallet', perParent: 10}, {type: 'Carton', perParent: qty / 10}, {type: 'Unit (Bag)', perParent: 1}] : [{type: 'Carton', perParent: qty}, {type: 'Unit (Bag)', perParent: 1}]);
/** Running totals per level (10 pallets → 200 cartons → 200 units). */
export const levelTotals = (levels: M.HierarchyLevel[]) => {
  let run = 1;
  return levels.map(l => (run *= Math.max(0, l.perParent || 0)));
};

export type LabelRow = {id: string; code: string; type: M.LabelType; product: string; sku: string; batch: string; expiry: string; qty: string; status: 'Printed' | 'Pending Print'};
const labelRows = (run: M.GeneratedRun): LabelRow[] => {
  const rows: LabelRow[] = [];
  const types: M.LabelType[] = ['Pallet', 'Carton', 'Case', 'Unit'];
  const counts = run.counts;
  const per = (t: M.LabelType, i: number) => {
    const n = counts[t] ?? 0;
    if (t === 'Unit') return '1 Bag';
    // spread the units over the labels of this level as evenly as possible
    const base = Math.floor(run.units / n);
    const extra = run.units % n;
    return `${base + (i < extra ? 1 : 0)} Bags`;
  };
  let seq = run.start;
  for (const t of types) {
    const n = counts[t] ?? 0;
    for (let i = 0; i < n; i++) {
      const idx = rows.length;
      rows.push({
        id: `${run.prefix}${String(seq++).padStart(8, '0')}`,
        code: `FX${2498}${run.batch}${t[0]}${String(i + 1).padStart(2, '0')}`,
        type: t,
        product: run.product,
        sku: run.sku,
        batch: run.batch,
        expiry: run.expiry,
        qty: per(t, i),
        status: (idx + 1) % run.printedEvery === 0 ? 'Pending Print' : 'Printed',
      });
    }
  }
  return rows;
};

const findCn = (cn: string) => {
  const c = db.cns.find(x => x.cn === cn);
  if (!c) throw new Error(`Consignment ${cn} is not in the QR queue.`);
  return c;
};

export const qrRepository = {
  // ── W7.01 queue ──
  queue: () => (isMockMode() ? mock({items: db.cns}, 150) : get<{items: M.QrConsignment[]}>(QR_ENDPOINTS.QUEUE)),
  importCn: async (cn: string): Promise<M.QrConsignment> => {
    if (!isMockMode()) return post(QR_ENDPOINTS.IMPORT, {cn});
    await wait(300);
    const code = cn.trim().toUpperCase();
    if (!/^CN-\d{4}-\d{4}$/.test(code)) throw new Error('Use the format CN-2026-0049.');
    if (db.cns.some(c => c.cn === code)) throw new Error(`${code} is already in the queue.`);
    const i = db.importable.findIndex(c => c.cn === code);
    if (i < 0) throw new Error(`${code} was not found among received consignments.`);
    const [c] = db.importable.splice(i, 1);
    db.cns.unshift(c!);
    save();
    return clone(c!);
  },
  importable: () => (isMockMode() ? mock(db.importable.map(c => c.cn), 0) : Promise.resolve([] as string[])),

  // ── W7.02 hierarchy ──
  hierarchy: async (cn: string) => {
    if (!isMockMode()) return get<{cn: M.QrConsignment; levels: M.HierarchyLevel[]}>(QR_ENDPOINTS.HIERARCHY(cn));
    await wait(150);
    const c = findCn(cn);
    return clone({cn: c, levels: db.hierarchies[cn] ?? defaultHierarchy(totalQty(c))});
  },
  saveHierarchy: async (cn: string, levels: M.HierarchyLevel[]) => {
    if (!isMockMode()) return post(QR_ENDPOINTS.HIERARCHY(cn), {levels}, 'PUT');
    await wait(300);
    const c = findCn(cn);
    if (!levels.length) throw new Error('Add at least one packaging level.');
    if (levels.some(l => !Number.isInteger(l.perParent) || l.perParent < 1)) throw new Error('Every level needs a whole quantity of at least 1.');
    if (new Set(levels.map(l => l.type)).size !== levels.length) throw new Error('Each packaging type can be used once.');
    const last = levelTotals(levels).at(-1);
    if (last !== totalQty(c)) throw new Error(`Hierarchy gives ${last} units but the consignment has ${totalQty(c)}.`);
    db.hierarchies[cn] = clone(levels);
    if (c.status === 'Pending') c.status = 'In Progress';
    save();
    return clone(c);
  },

  // ── W7.05 generated labels ──
  labels: async (cn: string) => {
    if (!isMockMode()) return get<{run: M.GeneratedRun; rows: LabelRow[]}>(QR_ENDPOINTS.LABELS(cn));
    await wait(200);
    let run = db.runs.find(r => r.cn === cn);
    if (!run) {
      const c = findCn(cn);
      if (c.status === 'Pending') throw new Error(`No labels have been generated for ${cn} yet. Configure its hierarchy first.`);
      const levels = db.hierarchies[cn] ?? defaultHierarchy(totalQty(c));
      const totals = levelTotals(levels);
      const counts: M.GeneratedRun['counts'] = {};
      levels.forEach((l, i) => (counts[l.type === 'Unit (Bag)' ? 'Unit' : l.type] = totals[i]));
      run = {cn, po: c.po, vendor: c.vendor, products: c.products.length, generatedAt: new Date(c.receivedOn).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}), product: c.product, sku: c.products[0]!.sku, batch: c.batch, expiry: '30 Nov 2027', prefix: 'FX-QR-', start: 30001 + db.runs.length * 1000, counts, units: totalQty(c), printedEvery: c.printed ? 1e9 : 3};
    }
    return clone({run, rows: labelRows(run)});
  },

  // ── W7.06 printed labels ──
  printed: () => (isMockMode() ? mock({items: db.printed}, 150) : get<{items: M.PrintedLabel[]}>(QR_ENDPOINTS.PRINTED)),
  /** Scanning marks a known, active label Verified; anything else is reported invalid (nothing is changed). */
  validate: async (code: string): Promise<{ok: boolean; label?: M.PrintedLabel; reason: string}> => {
    if (!isMockMode()) return post(QR_ENDPOINTS.VALIDATE, {code});
    await wait(400);
    const id = code.trim().toUpperCase();
    if (!id) throw new Error('Scan or type a QR ID first.');
    const l = db.printed.find(x => x.id === id);
    if (!l) return {ok: false, reason: 'QR not found'};
    if (l.status === 'Invalid') return {ok: false, label: clone(l), reason: l.reason ?? 'Label deactivated'};
    l.status = 'Verified';
    save();
    return {ok: true, label: clone(l), reason: 'Verified'};
  },
  reprint: async (id: string): Promise<M.PrintedLabel> => {
    if (!isMockMode()) return post(QR_ENDPOINTS.REPRINT(id), {});
    await wait(500);
    const l = db.printed.find(x => x.id === id);
    if (!l) throw new Error(`${id} was not found.`);
    l.reprints += 1;
    l.status = 'Printed';
    l.reason = undefined;
    l.history.push({label: `Reprint ${l.reprints}`, at: nowLabel(), status: 'Printed'});
    save();
    return clone(l);
  },

  // ── W7.08 GS1 ──
  gs1: () => (isMockMode() ? mock({items: db.gs1, skus: M.MOCK_GS1_SKUS}, 150) : get<{items: M.Gs1Mapping[]; skus: typeof M.MOCK_GS1_SKUS}>(QR_ENDPOINTS.GS1)),
  addGs1: async (m: {barcode: string; gs1: string; sku: string; batch: string; validFrom: string}): Promise<M.Gs1Mapping> => {
    if (!isMockMode()) return post(QR_ENDPOINTS.GS1, m);
    await wait(350);
    if (!/^\d{8,14}$/.test(m.barcode)) throw new Error('Vendor barcode must be 8 to 14 digits.');
    if (!/^\d{14}$/.test(m.gs1)) throw new Error('GS1 code (GTIN-14) must be 14 digits.');
    if (!m.batch.trim()) throw new Error('Batch is required.');
    if (db.gs1.some(x => x.status === 'Active' && (x.barcode === m.barcode || x.gs1 === m.gs1))) throw new Error('This barcode or GS1 code is already mapped.');
    const sku = M.MOCK_GS1_SKUS.find(s => s.sku === m.sku);
    if (!sku) throw new Error('Pick a FarmX SKU.');
    const row: M.Gs1Mapping = {id: `MAP-${String(db.gs1.length + 1).padStart(3, '0')}`, barcode: m.barcode, gs1: m.gs1, sku: sku.sku, product: sku.product, batch: m.batch.trim().toUpperCase(), validFrom: m.validFrom, status: 'Active'};
    db.gs1.unshift(row);
    save();
    return clone(row);
  },
  deactivateGs1: async (id: string) => {
    if (!isMockMode()) return post(`${QR_ENDPOINTS.GS1}/${id}`, {}, 'DELETE');
    await wait(300);
    const m = db.gs1.find(x => x.id === id);
    if (!m) throw new Error('Mapping not found.');
    m.status = 'Inactive';
    m.endedOn = new Date().toISOString().slice(0, 10);
    save();
    return clone(m);
  },

  // ── W7.09 relabel / repack ──
  relabelOptions: () => ({reasons: M.MOCK_RELABEL_REASONS, sizes: M.MOCK_REPACK_SIZES}),
  lookupLabel: async (code: string): Promise<M.RelabelSource> => {
    if (!isMockMode()) return get(`${QR_ENDPOINTS.RELABEL}/${encodeURIComponent(code)}`);
    await wait(300);
    const s = M.MOCK_RELABEL_SOURCES.find(x => x.code === code.trim().toUpperCase());
    if (!s) throw new Error(`${code.trim() || 'That code'} is not an active FarmX label.`);
    return clone(s);
  },
  relabel: async (b: {mode: 'relabel' | 'repack'; code: string; count: number; reason: string; remarks: string; packKg?: number}) => {
    if (!isMockMode()) return post<{first: string; last: string; count: number}>(QR_ENDPOINTS.RELABEL, b);
    await wait(500);
    const s = M.MOCK_RELABEL_SOURCES.find(x => x.code === b.code);
    if (!s) throw new Error('Scan an existing label first.');
    if (!Number.isInteger(b.count) || b.count < 1) throw new Error('New label count must be at least 1.');
    if (b.mode === 'relabel' && b.count > s.qty) throw new Error(`Relabel count cannot exceed the ${s.qty} ${s.uom.toLowerCase()} on this label.`);
    if (!b.reason) throw new Error('Pick a reason.');
    const first = db.relabelSeq + 1;
    db.relabelSeq += b.count;
    save();
    const id = (n: number) => `FX-QR-${String(n).padStart(8, '0')}`;
    return {first: id(first), last: id(db.relabelSeq), count: b.count};
  },
};
