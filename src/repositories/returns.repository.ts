/** Returns & Reverse Logistics (Figma W8.01 – W8.07): requests, reverse pickup, receiving, QC, disposition, credit notes, RTV. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/returns.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

const BASE = '/returns';
const {db, save} = mockDb('returns', () => ({returns: clone(M.MOCK_RETURNS), cnSeq: 190, rtvSeq: 42}));

export type ReturnsData = {
  kpis: {label: string; icon: (typeof M.MOCK_RETURN_KPIS)[number]['icon']; hint: string; value: number}[];
  returns: M.ReturnCase[];
  timeline: string[];
  qcChecklist: string[];
  dispositions: typeof M.MOCK_DISPOSITIONS;
  pickupSlots: string[];
  refundModes: string[];
};

const find = (id: string) => {
  const r = db.returns.find(x => x.id === id);
  if (!r) throw new Error('Return request not found.');
  return r;
};
const kpiValues = (list: M.ReturnCase[]) => [
  list.filter(r => r.stage !== 'Closed').length,
  list.filter(r => r.stage === 'Requested' || r.stage === 'Pickup Scheduled' || r.stage === 'In Transit').length,
  list.filter(r => r.stage === 'Received' || r.stage === 'QC Passed').length,
  list.filter(r => r.credit?.status === 'Pending').length,
];
const act = async <T>(path: string, body: unknown, run: () => T): Promise<T> => {
  if (!isMockMode()) return post<T>(`${BASE}${path}`, body);
  await wait(450);
  const out = run();
  save();
  return clone(out);
};

export const returnsRepository = {
  data: (): Promise<ReturnsData> => {
    if (!isMockMode()) return get<ReturnsData>(BASE);
    const v = kpiValues(db.returns);
    return mock({
      kpis: M.MOCK_RETURN_KPIS.map((k, i) => ({...k, value: v[i]!})),
      returns: db.returns,
      timeline: M.MOCK_REVERSE_TIMELINE,
      qcChecklist: M.MOCK_QC_CHECKLIST,
      dispositions: M.MOCK_DISPOSITIONS,
      pickupSlots: M.MOCK_PICKUP_SLOTS,
      refundModes: M.MOCK_REFUND_MODES,
    });
  },
  /** Book the reverse pickup / RTO collection for a requested return. */
  schedulePickup: (id: string, slot: string) =>
    act(`/${encodeURIComponent(id)}/pickup`, {slot}, () => {
      const r = find(id);
      if (r.stage !== 'Requested' && r.stage !== 'Pickup Scheduled') throw new Error(`${r.id} is already ${r.stage.toLowerCase()}.`);
      r.stage = 'Pickup Scheduled';
      r.pickupSlot = slot;
      return r;
    }),
  /** Scan a return AWB or return QR at the inbound dock. */
  receive: (code: string) =>
    act('/receive', {code}, () => {
      const c = code.trim().toUpperCase();
      if (!c) throw new Error('Scan or type a return AWB / QR.');
      const r = db.returns.find(x => x.awb === c || x.qr === c || x.id === c);
      if (!r) throw new Error(`${c} does not match any open return.`);
      if (r.received >= r.qty) throw new Error(`${r.awb} was already received.`);
      if (r.stage === 'Requested') throw new Error(`${r.id} has no reverse pickup yet.`);
      r.received = r.qty;
      r.condition = r.reason.toLowerCase().includes('cold') ? 'Cold-chain breach' : r.reason.toLowerCase().includes('torn') ? 'Damaged' : 'Intact';
      r.stage = 'Received';
      return r;
    }),
  submitQc: (id: string, checks: string[]) =>
    act(`/${encodeURIComponent(id)}/qc`, {checks}, () => {
      const r = find(id);
      if (r.stage !== 'Received') throw new Error(`${r.id} is not waiting for QC (${r.stage}).`);
      if (checks.length < M.MOCK_QC_CHECKLIST.length) throw new Error('Complete every QC check before submitting.');
      r.qc = checks;
      r.stage = 'QC Passed';
      return r;
    }),
  setDisposition: (id: string, disposition: M.Disposition) =>
    act(`/${encodeURIComponent(id)}/disposition`, {disposition}, () => {
      const r = find(id);
      if (r.stage !== 'QC Passed') throw new Error(`${r.id} needs QC before disposition.`);
      r.disposition = disposition;
      r.stage = 'Dispositioned';
      if (disposition === 'Return to vendor') r.rtv = {status: 'Candidate'};
      if (!r.credit) r.credit = {note: `CN-2026-${String(++db.cnSeq).padStart(4, '0')}`, amount: r.value, mode: M.MOCK_REFUND_MODES[0]!, status: 'Pending'};
      return r;
    }),
  issueCreditNote: (id: string, mode: string) =>
    act(`/${encodeURIComponent(id)}/credit-note`, {mode}, () => {
      const r = find(id);
      if (!r.credit) throw new Error('No credit note for this return.');
      if (r.credit.status !== 'Pending') throw new Error(`${r.credit.note} is already ${r.credit.status.toLowerCase()}.`);
      r.credit.mode = mode;
      r.credit.status = 'Issued';
      if (!r.rtv || r.rtv.status !== 'Candidate') r.stage = 'Closed';
      return r;
    }),
  createRtv: (id: string) =>
    act(`/${encodeURIComponent(id)}/rtv`, {}, () => {
      const r = find(id);
      if (!r.rtv || r.rtv.status !== 'Candidate') throw new Error(`${r.id} is not an RTV candidate.`);
      r.rtv = {id: `RTV-2026-${String(++db.rtvSeq).padStart(3, '0')}`, status: 'RTV Created'};
      if (r.credit?.status !== 'Pending') r.stage = 'Closed';
      return r;
    }),
};
