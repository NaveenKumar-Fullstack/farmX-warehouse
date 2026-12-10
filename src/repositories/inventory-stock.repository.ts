/** Inventory Management (03.xx / W4.0x): overview, all-stock register, physical and accounting stock. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/inventory-stock.mock';
import {clone, mock, mockDb, pick, post} from './http';

export const INVENTORY_STOCK_ENDPOINTS = {
  OVERVIEW: '/wms/inventory/overview',
  ALL: '/wms/inventory/all-stock',
  PHYSICAL: '/wms/inventory/physical',
  PHYSICAL_ITEM: (sku: string) => `/wms/inventory/physical/${encodeURIComponent(sku)}`,
  ACCOUNTING: '/wms/inventory/accounting',
  GRN: (grn: string) => `/wms/inventory/accounting/${encodeURIComponent(grn)}`,
  GRN_DECISION: (grn: string) => `/wms/inventory/accounting/${encodeURIComponent(grn)}/decision`,
};

export type Overview = typeof M.MOCK_OVERVIEW;
export type AllStock = typeof M.MOCK_ALL_STOCK;
export type PhysicalStock = typeof M.MOCK_PHYSICAL;
export type PhysicalDetail = typeof M.MOCK_PHYSICAL_DETAIL;
export type AccountingStock = typeof M.MOCK_ACCOUNTING;
export type GrnDetail = typeof M.MOCK_GRN_DETAIL;
export type {ProductRow, RegisterRow, RegisterTab, PhysicalRow, LedgerRow, DocType, DocStatus, Ownership, InvStatus, QcStatus, StockStatus, TimelineStep} from '@/mocks/inventory-stock.mock';

/** Approve / reject decisions survive reloads in this tab. */
const {db, save} = mockDb('inventory-stock.v1', () => ({decisions: {} as Record<string, 'Posted' | 'Rejected'>}));

/** Detail for a list SKU: the Figma record re-scaled to the row's quantity; unknown SKUs fall back to the Figma item. */
function physicalDetail(sku: string): PhysicalDetail {
  const base = clone(M.MOCK_PHYSICAL_DETAIL);
  const row = M.MOCK_PHYSICAL.rows.find(r => r.sku === decodeURIComponent(sku));
  if (!row) return base;
  const k = row.qty / base.physical;
  const scale = (n: number) => Math.round(n * k);
  return {
    ...base,
    sku: row.sku,
    name: row.name,
    uom: row.uom,
    physical: row.qty,
    accounting: scale(base.accounting),
    reorder: scale(base.reorder),
    maxCapacity: scale(base.maxCapacity),
    status: row.status === 'Available' ? 'In Stock' : row.status,
    breakdown: base.breakdown.map(b => ({...b, value: scale(b.value)})),
    location: {...base.location, warehouse: row.warehouse, zone: row.zone, aisle: row.rack, rack: row.rack, bin: row.bin},
    qc: {...base.qc, status: row.qc === 'Passed' ? 'Approved' : row.qc === 'Failed' ? 'Rejected' : 'In Progress'},
    batches: base.batches.map((b, i) => ({...b, batch: i === 0 ? row.batch : `${row.batch}-${i}`, qty: scale(b.qty)})),
    counts: base.counts.map(c => ({...c, qty: scale(c.qty), variance: scale(c.variance)})),
  };
}

function grnDetail(grn: string): GrnDetail {
  const base = clone(M.MOCK_GRN_DETAIL);
  const id = decodeURIComponent(grn);
  const doc = M.MOCK_ACCOUNTING.ledger.find(l => l.no === id);
  const out = doc ? {...base, grn: doc.no, supplier: {...base.supplier, name: doc.supplier}} : base;
  const decision = db.decisions[out.grn];
  if (decision) {
    out.status = decision;
    out.timeline = out.timeline.map(t => ({...t, state: decision === 'Posted' ? 'done' : t.state}));
  }
  return out;
}

export const inventoryStockRepository = {
  overview: () => pick(M.MOCK_OVERVIEW, INVENTORY_STOCK_ENDPOINTS.OVERVIEW),
  allStock: () => pick(M.MOCK_ALL_STOCK, INVENTORY_STOCK_ENDPOINTS.ALL),
  physical: () => pick(M.MOCK_PHYSICAL, INVENTORY_STOCK_ENDPOINTS.PHYSICAL),
  physicalItem: (sku: string) => pick(physicalDetail(sku), INVENTORY_STOCK_ENDPOINTS.PHYSICAL_ITEM(sku)),
  accounting: () => pick({...M.MOCK_ACCOUNTING, ledger: M.MOCK_ACCOUNTING.ledger.map(l => ({...l, status: (db.decisions[l.no] as M.DocStatus | undefined) ?? l.status}))}, INVENTORY_STOCK_ENDPOINTS.ACCOUNTING),
  grn: (grn: string) => pick(grnDetail(grn), INVENTORY_STOCK_ENDPOINTS.GRN(grn)),
  /** Approve & Post or Reject a GRN accounting record. */
  decide: async (grn: string, decision: 'Posted' | 'Rejected') => {
    if (!isMockMode()) return post<{status: string}>(INVENTORY_STOCK_ENDPOINTS.GRN_DECISION(grn), {decision});
    db.decisions[grn] = decision;
    save();
    return mock({status: decision});
  },
};

/** CSV download (Export buttons). */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
