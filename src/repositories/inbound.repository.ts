/**
 * Receiving-side legacy data (verification / GRN, QC, blind count, debit note, scorecard). The gate
 * half (ASN, entries, weighbridge, passes, dock, security) moved to the gate-*.repository files (Prompt 02A);
 * the rest is replaced by its own module prompt.
 */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/inbound.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

export const INBOUND_ENDPOINTS = {
  RECEIVING_VERIFY: (id: string) => `/wms/receiving/${encodeURIComponent(id)}/verification`,
  GRN: (id: string) => `/wms/receiving/${encodeURIComponent(id)}/grn`,
  QC: (id: string) => `/wms/receiving/${encodeURIComponent(id)}/qc`,
  BLIND: (id: string) => `/wms/receiving/${encodeURIComponent(id)}/blind-count`,
  DEBIT_NOTE: (id: string) => `/wms/vendors/debit-notes/${encodeURIComponent(id)}`,
  SCORECARD: '/wms/vendors/scorecard',
};

export type Grn = {id: string; at: string; shipment: string; po: string; vendor: string; cn: string; expected: number; received: number; short: number; rejected: number; accepted: number; variance: string; quarantine: string; qc: string; approvedBy: string; unit: string};
export type QcState = {checklist: typeof M.MOCK_QC_INSPECTION.checklist; decision: 'open' | 'accepted' | 'rejected' | 'variance'; variance: string | null; at: string | null};
export type BlindState = {counted: Record<string, number>; lastScan: string; submitted: boolean};
export type DebitNote = Omit<typeof M.MOCK_DEBIT_NOTE, 'lines'> & {lines: {item: string; qty: number; rate: number}[]; status: 'Draft' | 'Pending finance approval'; savedAt: string | null};

const now = () => new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit', hour12: false});
const stamp = () => {
  const d = new Date();
  return `${d.getDate()} ${d.toLocaleString('en-US', {month: 'short'})} ${d.getFullYear()}, ${now()}`;
};

const {db, save} = mockDb('inbound', () => ({
  grn: null as Grn | null,
  grnSeq: M.MOCK_RECEIVING_VERIFICATION.grnSeq,
}));

const qcState = (): QcState => ((db as {qc?: QcState}).qc ??= {checklist: clone(M.MOCK_QC_INSPECTION.checklist), decision: 'open', variance: null, at: null});
const blindState = (): BlindState => ((db as {blind?: BlindState}).blind ??= {counted: clone(M.MOCK_BLIND_RECEIVING.counted), lastScan: M.MOCK_BLIND_RECEIVING.lastScan, submitted: false});
const debitState = (): DebitNote => ((db as {debit?: DebitNote}).debit ??= {...clone(M.MOCK_DEBIT_NOTE), status: 'Draft', savedAt: null});

export const inboundRepository = {
  // ── 02 · Inbound Receiving & GRN ──
  verification: async (id: string) => {
    if (!isMockMode()) return get<typeof M.MOCK_RECEIVING_VERIFICATION & {grn: Grn | null}>(INBOUND_ENDPOINTS.RECEIVING_VERIFY(id));
    await wait(300);
    if (id !== M.MOCK_RECEIVING_VERIFICATION.id) throw new Error(`No receiving verification is open for ${id}.`);
    return clone({...M.MOCK_RECEIVING_VERIFICATION, grn: db.grn});
  },
  generateGrn: async (id: string): Promise<Grn> => {
    if (!isMockMode()) return post(INBOUND_ENDPOINTS.GRN(id), {});
    await wait(700);
    if (db.grn) return clone(db.grn);
    const v = M.MOCK_RECEIVING_VERIFICATION;
    const expected = v.items.reduce((t, i) => t + i.expected, 0);
    const received = v.items.reduce((t, i) => t + i.received, 0);
    const rejected = v.items.reduce((t, i) => t + i.rejected, 0);
    db.grn = {
      id: `GRN-261126-${String(db.grnSeq).padStart(4, '0')}`, at: stamp(), shipment: v.id, po: v.po, vendor: v.vendor, cn: v.cn, unit: v.unit,
      expected, received, short: expected - received, rejected, accepted: received - rejected, variance: v.qc.variance, quarantine: v.qc.quarantine, qc: v.qc.id, approvedBy: v.approvedBy,
    };
    db.grnSeq += 1;
    save();
    return clone(db.grn);
  },

  // ── Gate document / pass / exit flow ──
  qc: () => (isMockMode() ? mock({...M.MOCK_QC_INSPECTION, state: clone(qcState())}, 150) : get<typeof M.MOCK_QC_INSPECTION & {state: QcState}>(INBOUND_ENDPOINTS.QC(M.MOCK_QC_INSPECTION.shipment))),
  setQcResult: async (id: string, result: M.QcResult): Promise<QcState> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.QC(M.MOCK_QC_INSPECTION.shipment)}/checks/${id}`, {result});
    await wait(200);
    const st = qcState();
    if (st.decision !== 'open') throw new Error('This inspection is already closed.');
    const c = st.checklist.find(x => x.id === id);
    if (!c) throw new Error('Check not found.');
    c.result = result;
    save();
    return clone(st);
  },
  /** Accept releases the undamaged units and is refused while any check has failed; reject holds the whole receipt. */
  qcDecision: async (decision: 'accepted' | 'rejected' | 'variance'): Promise<QcState> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.QC(M.MOCK_QC_INSPECTION.shipment)}/${decision}`, {});
    await wait(500);
    const st = qcState();
    if (decision === 'accepted' && st.checklist.some(c => c.result === 'Fail')) throw new Error('A check has failed. Reject & hold, or record a variance.');
    if (decision === 'variance') st.variance = `VAR-2026-${String(4 + Number(!!st.variance)).padStart(3, '0')}`;
    else st.decision = decision;
    st.at = stamp();
    save();
    return clone(st);
  },

  // ── Blind Receiving & Staging (W6.11) ──
  blind: () => (isMockMode() ? mock({...M.MOCK_BLIND_RECEIVING, state: clone(blindState())}, 150) : get<typeof M.MOCK_BLIND_RECEIVING & {state: BlindState}>(INBOUND_ENDPOINTS.BLIND(M.MOCK_BLIND_RECEIVING.shipment))),
  /** One scanned unit. Accepts a batch code, optionally with a unit number (B2408-021). */
  scanUnit: async (code: string): Promise<BlindState> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.BLIND(M.MOCK_BLIND_RECEIVING.shipment)}/scan`, {code});
    await wait(250);
    const st = blindState();
    if (st.submitted) throw new Error('The count is already submitted.');
    const c = code.trim().toUpperCase();
    const b = M.MOCK_BLIND_RECEIVING.batches.find(x => c.startsWith(x.batch));
    if (!b) throw new Error(`${c || 'Empty code'} is not a batch on this receipt.`);
    st.counted[b.batch] = (st.counted[b.batch] ?? 0) + 1;
    st.lastScan = `${b.batch} · Unit ${String(st.counted[b.batch]).padStart(3, '0')}`;
    save();
    return clone(st);
  },
  manualCount: async (batch: string, qty: number): Promise<BlindState> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.BLIND(M.MOCK_BLIND_RECEIVING.shipment)}/manual`, {batch, qty});
    await wait(300);
    const st = blindState();
    if (st.submitted) throw new Error('The count is already submitted.');
    if (!Number.isInteger(qty) || qty < 0) throw new Error('Enter a whole-number count.');
    if (!M.MOCK_BLIND_RECEIVING.batches.some(b => b.batch === batch)) throw new Error('Unknown batch.');
    st.counted[batch] = qty;
    st.lastScan = `${batch} · manual count ${qty}`;
    save();
    return clone(st);
  },
  submitBlind: async (): Promise<BlindState> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.BLIND(M.MOCK_BLIND_RECEIVING.shipment)}/submit`, {});
    await wait(500);
    const st = blindState();
    if (!Object.values(st.counted).some(n => n > 0)) throw new Error('Count at least one unit before submitting.');
    st.submitted = true;
    save();
    return clone(st);
  },

  // ── Vendor Debit Note (W6.12) ──
  debitNote: () => (isMockMode() ? mock(clone(debitState()), 150) : get<DebitNote>(INBOUND_ENDPOINTS.DEBIT_NOTE(M.MOCK_DEBIT_NOTE.id))),
  saveDebitNote: async (patch: Pick<DebitNote, 'lines' | 'remarks'>, submit: boolean): Promise<DebitNote> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.DEBIT_NOTE(M.MOCK_DEBIT_NOTE.id)}${submit ? '/submit' : ''}`, patch);
    await wait(500);
    const st = debitState();
    if (st.status !== 'Draft') throw new Error('Already submitted for finance approval.');
    if (patch.lines.some(l => !Number.isFinite(l.qty) || !Number.isFinite(l.rate) || l.qty < 0 || l.rate < 0)) throw new Error('Quantities and rates must be positive numbers.');
    if (submit && !patch.remarks.trim()) throw new Error('Add remarks before submitting.');
    if (submit && patch.lines.reduce((t, l) => t + l.qty * l.rate, 0) <= 0) throw new Error('The debit note total must be more than zero.');
    Object.assign(st, {lines: patch.lines, remarks: patch.remarks.trim(), savedAt: stamp()}, submit ? {status: 'Pending finance approval'} : {});
    save();
    return clone(st);
  },

  // ── Vendor Scorecard (W6.13) ──
  scorecard: async (vendor: string, period: string) => {
    if (!isMockMode()) return get<{warehouse: string; vendors: string[]; periods: string[]; targets: typeof M.MOCK_SCORECARD.targets; data: (typeof M.MOCK_SCORECARD.vendors)[string][string]}>(INBOUND_ENDPOINTS.SCORECARD, {vendor, period});
    await wait(200);
    const data = M.MOCK_SCORECARD.vendors[vendor]?.[period];
    if (!data) throw new Error(`No scorecard for ${vendor} in ${period}.`);
    return clone({warehouse: M.MOCK_SCORECARD.warehouse, vendors: Object.keys(M.MOCK_SCORECARD.vendors), periods: M.MOCK_SCORECARD.periods, targets: M.MOCK_SCORECARD.targets, data});
  },
};
