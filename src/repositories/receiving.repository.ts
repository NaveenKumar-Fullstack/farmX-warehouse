/** Receiving + QR label queue. In-memory mock db mirrors the API (see ENDPOINTS). */
import {ENDPOINTS, isMockMode} from '@/constants/api';
import * as M from '@/constants/mockData';
import type {QrLabelItem, Receipt, RecvItem, RecvPhoto, Variance} from '@/types';
import {clone, get, mock, mockDb, post, wait} from './http';

const {db, save} = mockDb('receiving', () => ({receipts: clone(M.MOCK_RECEIPTS), variances: clone(M.MOCK_VARIANCES), qr: clone(M.MOCK_QR_QUEUE), cn: 876}));

export const varianceOf = (items: RecvItem[], damaged = 0) => ({
  shortage: items.reduce((t, i) => t + Math.max(i.expected - i.received, 0), 0),
  excess: items.reduce((t, i) => t + Math.max(i.received - i.expected, 0), 0),
  damaged,
});

export type ConfirmBody = {items: RecvItem[]; damaged: number; remarks: string; photos: RecvPhoto[]};
export type ConfirmResult = {receipt: Receipt; accepted: number; shortage: number; excess: number; damaged: number};

export const receiving = {
  /** Bay that damaged units are routed to. API: part of the confirm response. */
  quarantineBay: () => M.MOCK_QUARANTINE_BAY,
  queue: () =>
    isMockMode()
      ? mock({pending: db.receipts.filter(r => r.status === 'Approved'), received: db.receipts.filter(r => r.status === 'Received'), variances: db.variances, steps: M.MOCK_RECEIVING_STEPS})
      : get<{pending: Receipt[]; received: Receipt[]; variances: Variance[]; steps: string[]}>(ENDPOINTS.RECEIVING),
  receipt: async (id: string) => {
    if (!isMockMode()) return get<Receipt>(ENDPOINTS.RECEIPT(id));
    await wait(250);
    const r = db.receipts.find(x => x.id === id);
    if (!r) throw new Error(`Receipt ${id} was not found.`);
    return clone(r);
  },
  /** Challan QR / upload is matched against the PO (mock: matches the shipment's own PO). */
  matchChallan: async (id: string, source: string) => {
    if (!isMockMode()) return post<{matched: boolean; po: string}>(`${ENDPOINTS.RECEIPT(id)}/challan`, {source});
    await wait(900);
    const r = db.receipts.find(x => x.id === id);
    return {matched: !!r, po: r?.po ?? ''};
  },
  confirm: async (id: string, body: ConfirmBody): Promise<ConfirmResult> => {
    if (!isMockMode()) return post(`${ENDPOINTS.RECEIPT(id)}/confirm`, body);
    await wait(900);
    const r = db.receipts.find(x => x.id === id);
    if (!r) throw new Error('Shipment not found');
    const v = varianceOf(body.items, body.damaged);
    db.cn += 1;
    Object.assign(r, {
      status: 'Received', items: clone(body.items), damaged: body.damaged, remarks: body.remarks, photos: body.photos,
      cn: `CN-25010${String(db.cn).padStart(5, '0')}`, receiptDate: new Date().toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'}),
    });
    const accepted = body.items.reduce((t, i) => t + i.received, 0) - body.damaged;
    if (v.shortage || v.excess || v.damaged) {
      const first = body.items.find(i => i.received !== i.expected) ?? body.items[0]!;
      db.variances.unshift({
        id: `VAR-${300 + db.variances.length}`, shipmentId: r.id, vendor: r.vendor, product: r.product, po: r.po, sku: first.sku, skuName: first.name,
        expected: body.items.reduce((t, i) => t + i.expected, 0), received: body.items.reduce((t, i) => t + i.received, 0), ...v,
        kind: v.damaged ? 'damaged' : v.shortage ? 'short' : 'excess', remarks: body.remarks, photos: body.photos,
      });
    }
    // Damaged units are not labelled into stock (taken off the first line).
    db.qr = {cn: r.cn!, items: body.items.map((i, k) => ({sku: i.sku, name: i.name, batch: i.batch, qty: Math.max(i.received - (k === 0 ? body.damaged : 0), 0), exp: i.exp}))};
    save();
    return clone({receipt: r, accepted, ...v});
  },
  remove: async (id: string) => {
    if (!isMockMode()) return post<{ok: true}>(ENDPOINTS.RECEIPT(id), {}, 'DELETE');
    await wait(300);
    db.receipts = db.receipts.filter(r => r.id !== id);
    save();
    return {ok: true as const};
  },
  variance: async (id: string) => {
    if (!isMockMode()) return get<Variance>(ENDPOINTS.VARIANCE(id));
    await wait(250);
    const v = db.variances.find(x => x.id === id);
    if (!v) throw new Error(`Variance ${id} was not found.`);
    return clone(v);
  },
  updateVariance: async (id: string, patch: Partial<Pick<Variance, 'remarks' | 'photos'>>) => {
    if (!isMockMode()) return post<Variance>(ENDPOINTS.VARIANCE(id), patch, 'PUT');
    await wait(400);
    const v = db.variances.find(x => x.id === id);
    if (!v) throw new Error('Variance not found');
    Object.assign(v, clone(patch));
    save();
    return clone(v);
  },
  qrQueue: () => (isMockMode() ? mock(db.qr, 250) : get<{cn: string; items: QrLabelItem[]}>(ENDPOINTS.QR_QUEUE)),
  markLabelled: async (sku: string) => {
    if (!isMockMode()) return post<{ok: true}>(`${ENDPOINTS.QR_QUEUE}/${encodeURIComponent(sku)}/printed`, {});
    await wait(200);
    const it = db.qr.items.find(i => i.sku === sku);
    if (it) it.generated = true;
    save();
    return {ok: true as const};
  },
};
