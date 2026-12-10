/** Warehouse Transfers: dashboard (Figma 190) + guided flow (Figma W12.01 – W12.10). */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/transfer.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/wms/transfers';
const {db, save} = mockDb('transfer-flow', () => ({
  overview: clone(M.MOCK_TRF_OVERVIEW),
  approvals: clone(M.MOCK_TRF_APPROVALS),
  completed: clone(M.MOCK_TRF_COMPLETED),
  documents: clone(M.MOCK_TRF_DOCUMENTS),
  variances: [] as M.TrVariance[],
  created: [] as string[],
  seq: 7763,
  varSeq: 0,
}));

export type TransferDashboard = {
  kpis: typeof M.MOCK_TR_KPIS;
  trend: typeof M.MOCK_TR_TREND;
  byType: typeof M.MOCK_TR_BY_TYPE;
  topProducts: typeof M.MOCK_TR_TOP_PRODUCTS;
  byWarehouse: Record<M.WhCode, number>;
  warehouses: M.TransferWarehouse[];
  recent: M.RecentTransfer[];
};
export type TransferFlowData = {
  kpis: typeof M.MOCK_TRF_KPIS;
  overview: M.FlowTransfer[];
  approvals: M.FlowTransfer[];
  completed: M.FlowTransfer[];
  stock: M.TrStockLine[];
  documents: M.TrDocument[];
  replenishment: M.TrReplenishment[];
  variances: M.TrVariance[];
};
export type NewTransfer = {purpose: string; asn: string; vehicle: string; driver: string; weight: number; from: string; to: string; lines: M.TrLine[]};

const today = () => new Date().toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
const nodeLabel = (n: string) => (n === 'Mother WH' ? 'Mother WH – Eluru' : n);
const inTransit = () => db.overview.filter(t => t.status === 'In transit').length;
const seedInTransit = M.MOCK_TRF_OVERVIEW.filter(t => t.status === 'In transit').length;
const pendingCreated = () => db.approvals.filter(t => t.status === 'Pending' && db.created.includes(t.id)).length;
const received = () => db.completed.length - M.MOCK_TRF_COMPLETED.length;

/** Finds the stock line a scanned code refers to (SKU, batch, ASN or bin location). */
const lineFor = (code: string) => {
  const c = code.trim().toUpperCase();
  return M.MOCK_TRF_STOCK.find(l => [l.sku, l.batch, l.asn, l.loc].some(x => x.toUpperCase() === c));
};
const hasSku = (t: M.FlowTransfer, sku: string) => t.sku === sku || !!t.lines?.some(l => l.sku === sku);

export const transferRepository = {
  /** /transfer dashboard (Figma numbers + whatever changed in the guided flow this session). */
  dashboard: (): Promise<TransferDashboard> => {
    if (!isMockMode()) return get<TransferDashboard>(`${BASE}/dashboard`);
    const k = M.MOCK_TR_KPIS;
    const mine: M.RecentTransfer[] = db.created
      .map(id => db.overview.find(t => t.id === id))
      .filter((t): t is M.FlowTransfer => !!t)
      .map(t => ({id: t.id, from: nodeLabel(t.from), to: nodeLabel(t.to), items: t.lines?.length ?? 1, qty: (t.lines ?? [t]).reduce((s, l) => s + l.qty, 0), mine: t.to === 'Mother WH'}));
    return mock({
      kpis: {
        total: k.total + db.created.length,
        inTransit: k.inTransit + inTransit() - seedInTransit,
        completed: k.completed + received(),
        pending: k.pending + pendingCreated(),
        exceptions: k.exceptions + db.variances.length,
      },
      trend: M.MOCK_TR_TREND,
      byType: M.MOCK_TR_BY_TYPE,
      topProducts: M.MOCK_TR_TOP_PRODUCTS,
      byWarehouse: M.MOCK_TR_BY_WAREHOUSE,
      warehouses: M.MOCK_TR_WAREHOUSES,
      recent: [...mine, ...M.MOCK_TR_RECENT].slice(0, 5),
    });
  },

  /** Every guided-flow screen reads from this. */
  flow: (): Promise<TransferFlowData> => {
    if (!isMockMode()) return get<TransferFlowData>(BASE);
    const k = M.MOCK_TRF_KPIS;
    return mock({
      kpis: {requests: k.requests + db.created.length, inTransit: k.inTransit + inTransit() - seedInTransit, received: k.received + received(), variance: k.variance + db.variances.length},
      overview: db.overview,
      approvals: db.approvals,
      completed: db.completed,
      stock: M.MOCK_TRF_STOCK,
      documents: db.documents,
      replenishment: M.MOCK_TRF_REPLENISHMENT,
      variances: db.variances,
    });
  },

  /** W12.02 — raise a transfer; it lands in the approval queue as Pending. */
  create: async (r: NewTransfer): Promise<M.FlowTransfer> => {
    if (!isMockMode()) return post<M.FlowTransfer>(BASE, r);
    await wait(500);
    const from = M.TR_NODES.find(n => n === r.from);
    const to = M.TR_NODES.find(n => n === r.to);
    if (!from || !to) throw new Error('Choose the source and receiving warehouse.');
    if (from === to) throw new Error('Source and receiving warehouse must be different.');
    if (!r.vehicle.trim()) throw new Error('Enter the vehicle number.');
    if (!/^\d{10}$/.test(r.driver)) throw new Error('Driver mobile must be 10 digits.');
    const lines = r.lines.filter(l => l.qty > 0);
    if (!lines.length) throw new Error('Add a quantity for at least one item.');
    for (const l of lines) {
      const s = M.MOCK_TRF_STOCK.find(x => x.sku === l.sku);
      if (!s) throw new Error(`Unknown SKU ${l.sku}.`);
      if (!Number.isInteger(l.qty) || l.qty > s.stock) throw new Error(`${s.name}: quantity must be a whole number up to ${s.stock}.`);
    }
    const first = M.MOCK_TRF_STOCK.find(x => x.sku === lines[0]!.sku)!;
    const t: M.FlowTransfer = {
      id: `TRF-${++db.seq}`,
      from,
      to,
      sku: first.sku,
      qty: lines[0]!.qty,
      unit: first.unit,
      status: 'Pending',
      reason: r.purpose,
      event: today(),
      lines,
      asn: r.asn,
      vehicle: r.vehicle.trim(),
      driver: r.driver,
      weight: r.weight,
    };
    db.overview.unshift(clone(t));
    db.approvals.unshift(clone(t));
    db.created.unshift(t.id);
    save();
    return clone(t);
  },

  /** W12.03 — approve / reject a Pending request. */
  decide: async (id: string, decision: 'Approved' | 'Rejected'): Promise<M.FlowTransfer> => {
    if (!isMockMode()) return post<M.FlowTransfer>(`${BASE}/${encodeURIComponent(id)}/decision`, {decision});
    await wait(400);
    const a = db.approvals.find(t => t.id === id);
    if (!a) throw new Error(`Transfer ${id} not found.`);
    if (a.status !== 'Pending') throw new Error(`${id} is already ${a.status.toLowerCase()}.`);
    a.status = decision;
    const o = db.overview.find(t => t.id === id && t.status === 'Pending');
    if (o) o.status = decision;
    save();
    return clone(a);
  },

  /** W12.04 — scan-out: the code must match a product / batch / ASN / location; an approved transfer for that SKU departs. */
  scanPick: async (code: string): Promise<{line: M.TrStockLine; transfer?: M.FlowTransfer}> => {
    if (!isMockMode()) return post(`${BASE}/scan-out`, {code});
    await wait(300);
    if (!code.trim()) throw new Error('Scan or type a QR / barcode.');
    const line = lineFor(code);
    if (!line) throw new Error(`“${code.trim()}” does not match any product, ASN or location.`);
    const t = db.overview.find(x => x.status === 'Approved' && hasSku(x, line.sku));
    if (t) {
      t.status = 'In transit';
      t.event = today();
      save();
    }
    return clone({line, transfer: t});
  },

  /** W12.06 — destination scan: matching in-transit transfer is received and closed. */
  scanReceive: async (code: string): Promise<{line?: M.TrStockLine; transfer?: M.FlowTransfer}> => {
    if (!isMockMode()) return post(`${BASE}/receive`, {code});
    await wait(300);
    if (!code.trim()) throw new Error('Scan or type a QR / barcode.');
    const c = code.trim().toUpperCase();
    const byId = db.overview.find(x => x.id === c && x.status === 'In transit');
    const line = lineFor(code) ?? (byId ? M.MOCK_TRF_STOCK.find(l => l.sku === byId.sku) : undefined);
    if (!line && !byId) throw new Error(`“${code.trim()}” does not match any product, ASN, location or transfer.`);
    const t = byId ?? db.overview.find(x => x.status === 'In transit' && hasSku(x, line!.sku));
    if (t) {
      t.status = 'Received';
      t.event = today();
      db.completed.unshift({...clone(t), status: 'Completed'});
      save();
    }
    return clone({line, transfer: t});
  },

  /** W12.08 — ask the vendor to upload a missing document. */
  requestDocument: async (id: string): Promise<M.TrDocument> => {
    if (!isMockMode()) return post<M.TrDocument>(`${BASE}/documents/${encodeURIComponent(id)}/request`, {});
    await wait(350);
    const d = db.documents.find(x => x.id === id);
    if (!d) throw new Error('Document not found.');
    d.status = 'Requested';
    save();
    return clone(d);
  },

  /** W12.10 — record a stock count exception. */
  recordVariance: async (v: Omit<M.TrVariance, 'id' | 'date'>): Promise<M.TrVariance> => {
    if (!isMockMode()) return post<M.TrVariance>(`${BASE}/variances`, v);
    await wait(400);
    if (!v.tr) throw new Error('Choose the transfer.');
    if (!M.MOCK_TRF_STOCK.some(s => s.sku === v.sku)) throw new Error('Scan or choose the product.');
    if (!Number.isInteger(v.counted) || v.counted < 0) throw new Error('Counted quantity must be a whole number.');
    if (v.counted === v.expected) throw new Error('Counted quantity matches expected — no variance to report.');
    const rec: M.TrVariance = {...v, id: `VAR-${String(++db.varSeq).padStart(4, '0')}`, date: today()};
    db.variances.unshift(rec);
    save();
    return clone(rec);
  },
};
