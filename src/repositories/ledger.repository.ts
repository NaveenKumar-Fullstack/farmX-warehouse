/**
 * In-stock Management ledger (W4.01–W4.05): stock records per batch × warehouse,
 * order reservations, movements, restock plans and stock exceptions.
 * Mock data persists in sessionStorage; api mode calls ENDPOINTS.
 */
import {ENDPOINTS, isMockMode} from '@/constants/api';
import * as M from '@/constants/mockData';
import type {RuleProposal, StatusTransition, ExceptionStatus, OrderReservation, RestockLine, RestockRequest, RestockStatus, StockException, StockMovement, StockRecord} from '@/types';
import {clone, get, mock, mockDb, post, wait} from './http';

type Plan = {id: string; recordId: string; qty: number; po: string; at: string};
// v2: Figma movement types + ownership models (older demo data in sessionStorage is ignored)
const {db, save} = mockDb('ledger-v3', () => ({
  proposals: [] as RuleProposal[],
  records: clone(M.MOCK_STOCK_RECORDS),
  reservations: clone(M.MOCK_ORDER_RESERVATIONS),
  movements: clone(M.MOCK_STOCK_MOVEMENTS),
  exceptions: clone(M.MOCK_STOCK_EXCEPTIONS),
  plans: [] as Plan[],
  requests: [] as RestockRequest[],
  seq: 0,
}));

const stamp = () => {
  const d = new Date();
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`;
};
const move = (r: StockRecord, type: StockMovement['type'], qty: number, ref: string) =>
  db.movements.unshift({id: `mv-${Date.now()}`, at: stamp(), type, recordId: r.id, sku: r.sku, batch: r.batch, product: r.product, warehouse: r.warehouse, qty, ref, by: 'Aisha'});

export type LedgerData = {records: StockRecord[]; reservations: OrderReservation[]; movements: StockMovement[]; plans: Plan[]; requests: RestockRequest[]; warehouses: string[]; target: number; notes: {restock: string; ownership: string; movement: string}};

export const ledger = {
  all: async (): Promise<LedgerData> => {
    if (!isMockMode()) return get<LedgerData>(ENDPOINTS.LEDGER);
    return mock({records: db.records, reservations: db.reservations, movements: db.movements, plans: db.plans, requests: db.requests, warehouses: [...new Set(db.records.map(r => r.warehouse))], target: M.MOCK_RESTOCK_TARGET, notes: {restock: M.MOCK_RESTOCK_NOTE, ownership: M.MOCK_OWNERSHIP_NOTE, movement: M.MOCK_MOVEMENT_NOTE}});
  },
  record: async (id: string) => {
    type Detail = {record: StockRecord; movements: StockMovement[]; reservations: OrderReservation[]; coa: (typeof M.MOCK_COA)[string] | null};
    if (!isMockMode()) return get<Detail>(`${ENDPOINTS.LEDGER}/${encodeURIComponent(id)}`);
    await wait(250);
    const record = db.records.find(r => r.id === id);
    if (!record) throw new Error(`Stock record ${id} was not found.`);
    return clone<Detail>({record, movements: db.movements.filter(m => m.recordId === id && m.batch === record.batch), reservations: db.reservations.filter(x => x.recordId === id), coa: M.MOCK_COA[record.sku] ?? null});
  },
  /** Pick (stock leaves the bin) or release (back to available) a reservation. */
  reservationAction: async (id: string, action: 'pick' | 'release') => {
    if (!isMockMode()) return post<OrderReservation>(`${ENDPOINTS.LEDGER_RESERVATIONS}/${encodeURIComponent(id)}/${action}`, {});
    await wait(500);
    const x = db.reservations.find(r => r.id === id);
    const r = x && db.records.find(y => y.id === x.recordId);
    if (!x || !r) throw new Error('Reservation not found');
    if (x.state !== 'Reserved') throw new Error(`${x.orderId} is already ${x.state.toLowerCase()}.`);
    r.reserved -= x.qty;
    if (action === 'pick') {
      r.onHand -= x.qty;
      move(r, 'Issue', -x.qty, x.orderId);
    } else {
      r.available += x.qty;
      move(r, 'Released', x.qty, `${x.orderId} released`);
    }
    Object.assign(x, {state: action === 'pick' ? 'Picked' : 'Released', closedOn: new Date().toISOString().slice(0, 10)});
    save();
    return clone(x);
  },
  planRestock: async (recordId: string, qty: number) => {
    if (!isMockMode()) return post<Plan>(`${ENDPOINTS.LEDGER}/restock`, {recordId, qty});
    await wait(500);
    if (!(qty > 0)) throw new Error('Enter a quantity above 0.');
    db.seq += 1;
    const plan: Plan = {id: `pl-${db.seq}`, recordId, qty, po: `PO-RS-${String(2600 + db.seq)}`, at: new Date().toISOString().slice(0, 10)};
    db.plans = [plan, ...db.plans.filter(p => p.recordId !== recordId)];
    save();
    return clone(plan);
  },

  /** All stock records of one SKU (Product Stock Details). */
  product: async (sku: string) => {
    type Detail = {sku: string; records: StockRecord[]; movements: StockMovement[]};
    if (!isMockMode()) return get<Detail>(`${ENDPOINTS.LEDGER}/products/${encodeURIComponent(sku)}`);
    await wait(250);
    const records = db.records.filter(r => r.sku === sku);
    if (!records.length) throw new Error(`Product ${sku} was not found.`);
    return clone<Detail>({sku, records, movements: db.movements.filter(m => m.sku === sku)});
  },
  submitRestock: async (body: Omit<RestockRequest, 'id' | 'status' | 'createdOn'>) => {
    if (!isMockMode()) return post<RestockRequest>(`${ENDPOINTS.LEDGER}/restock-requests`, body);
    await wait(700);
    if (!body.lines.length) throw new Error('Add at least one product.');
    if (body.lines.some(l => !(l.qty > 0))) throw new Error('Every product needs a requested quantity above 0.');
    db.seq += 1;
    const req: RestockRequest = {...clone(body), id: `RST-${String(db.requests.length + 1).padStart(4, '0')}`, status: 'Pending approval', createdOn: new Date().toISOString().slice(0, 10)};
    db.requests.unshift(req);
    save();
    return clone(req);
  },
  decideRestock: async (id: string, status: Extract<RestockStatus, 'Approved' | 'Rejected'>) => {
    if (!isMockMode()) return post<RestockRequest>(`${ENDPOINTS.LEDGER}/restock-requests/${encodeURIComponent(id)}`, {status}, 'PUT');
    await wait(400);
    const r = db.requests.find(x => x.id === id);
    if (!r) throw new Error('Request not found');
    r.status = status;
    save();
    return clone(r);
  },
  lifecycle: () =>
    isMockMode()
      ? mock({journey: M.MOCK_STOCK_JOURNEY, sideStates: M.MOCK_SIDE_STATES, transitions: M.MOCK_STATUS_TRANSITIONS, proposals: db.proposals, note: M.MOCK_LIFECYCLE_NOTE, proposalNote: M.MOCK_PROPOSAL_NOTE})
      : get<{journey: string[]; sideStates: string[]; transitions: StatusTransition[]; proposals: RuleProposal[]; note: string; proposalNote: string}>(`${ENDPOINTS.LEDGER}/lifecycle`),
  proposeRule: async (body: {from: string; to: string; reason: string}) => {
    if (!isMockMode()) return post<RuleProposal>(`${ENDPOINTS.LEDGER}/lifecycle/proposals`, body);
    await wait(500);
    if (body.from === body.to) throw new Error('From and To must be different statuses.');
    if (M.MOCK_STATUS_TRANSITIONS.some(t => t.from === body.from && t.to === body.to)) throw new Error(`${body.from} → ${body.to} is already an allowed transition.`);
    if (body.reason.trim().length < 10) throw new Error('Describe the reason and the required event (10+ characters).');
    const p: RuleProposal = {id: `PR-${String(db.proposals.length + 1).padStart(3, '0')}`, from: body.from, to: body.to, reason: body.reason.trim(), date: new Date().toISOString().slice(0, 10), status: 'Pending approval'};
    db.proposals.unshift(p);
    save();
    return clone(p);
  },
  exceptions: () =>
    isMockMode()
      ? mock({rows: db.exceptions, insights: M.MOCK_EXCEPTION_INSIGHTS, resolutions: M.MOCK_EXCEPTION_RESOLUTIONS, skus: M.MOCK_SKUS.map(s => ({sku: s.sku, name: s.name}))})
      : get<{rows: StockException[]; insights: typeof M.MOCK_EXCEPTION_INSIGHTS; resolutions: string[]; skus: {sku: string; name: string}[]}>(ENDPOINTS.EXCEPTIONS),
  raiseException: async (body: Omit<StockException, 'id' | 'raisedOn' | 'status'>) => {
    if (!isMockMode()) return post<StockException>(ENDPOINTS.EXCEPTIONS, body);
    await wait(500);
    db.seq += 1;
    const ex: StockException = {...body, id: `EX-${1300 + db.seq}`, raisedOn: new Date().toISOString().slice(0, 10), status: 'Open'};
    db.exceptions.unshift(ex);
    save();
    return clone(ex);
  },
  updateException: async (id: string, patch: {status: ExceptionStatus; resolution?: string; note?: string}) => {
    if (!isMockMode()) return post<StockException>(`${ENDPOINTS.EXCEPTIONS}/${encodeURIComponent(id)}`, patch, 'PUT');
    await wait(500);
    const ex = db.exceptions.find(e => e.id === id);
    if (!ex) throw new Error('Exception not found');
    Object.assign(ex, patch);
    save();
    return clone(ex);
  },
};

/** Totals across records (Overview KPIs / donut). */
export const ledgerTotals = (rs: StockRecord[]) =>
  rs.reduce((t, r) => ({onHand: t.onHand + r.onHand, available: t.available + r.available, reserved: t.reserved + r.reserved, qcHold: t.qcHold + r.qcHold, damaged: t.damaged + r.damaged, quarantined: t.quarantined + r.quarantined}), {onHand: 0, available: 0, reserved: 0, qcHold: 0, damaged: 0, quarantined: 0});

/** Restock line for a record: target stock minus available. */
export const restockLine = (r: StockRecord, target: number): RestockLine => {
  const suggested = Math.max(target - r.available, 0);
  return {recordId: r.id, product: r.product, sku: r.sku, warehouse: r.warehouse, available: r.available, suggested, qty: suggested};
};
