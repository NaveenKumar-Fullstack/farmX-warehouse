/**
 * Inbound Operations data (ASN → gate → documents → gate pass → receiving/GRN →
 * QR labels → put-away). Mock mode keeps a small session db so the flow carries
 * from one screen to the next; api mode calls INBOUND_ENDPOINTS with the same shapes.
 */
import {isMockMode} from '@/constants/api';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import * as M from '@/mocks/inbound.mock';
import type {DayId} from '@/mocks/dashboards.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

export const INBOUND_ENDPOINTS = {
  OVERVIEW: '/wms/inbound/overview',
  ASNS: '/wms/inbound/asns',
  ASN: (id: string) => `/wms/inbound/asns/${encodeURIComponent(id)}`,
  GATE_ENTRY: '/wms/gate/entry',
  GATE_DOCS: '/wms/gate/entry/documents',
  GATE_PASS: '/wms/gate/entry/pass',
  SECURITY_LOG: '/wms/gate/security-log',
  RECEIVING_VERIFY: (id: string) => `/wms/receiving/${encodeURIComponent(id)}/verification`,
  GRN: (id: string) => `/wms/receiving/${encodeURIComponent(id)}/grn`,
  QR_HISTORY: '/wms/qr-labels/history',
  QR_SESSION: '/wms/qr-labels/session',
  QR_PRINT: '/wms/qr-labels/print',
  GATE_FLOW: '/wms/gate/flow',
  DOCK: '/wms/gate/dock-appointments',
  QC: (id: string) => `/wms/receiving/${encodeURIComponent(id)}/qc`,
  BLIND: (id: string) => `/wms/receiving/${encodeURIComponent(id)}/blind-count`,
  DEBIT_NOTE: (id: string) => `/wms/vendors/debit-notes/${encodeURIComponent(id)}`,
  SCORECARD: '/wms/vendors/scorecard',
  WEIGHBRIDGE: '/wms/gate/weighbridge',
  PUTAWAY: '/wms/putaway',
  PUTAWAY_TASK: (id: string) => `/wms/putaway/${encodeURIComponent(id)}`,
};

export type Grn = {id: string; at: string; shipment: string; po: string; vendor: string; cn: string; expected: number; received: number; short: number; rejected: number; accepted: number; variance: string; quarantine: string; qc: string; approvedBy: string; unit: string};
export type GateEntry = {form: M.GateEntryForm; saved: boolean; netKg: number | null};
export type PrintSettings = {printer: string; size: string; quality: string; copies: number; range: string; qr: boolean; barcode: boolean; batchOnly: boolean; logo: boolean};
export type GeneratedRun = {cn: string; total: number; byLevel: Record<M.PackLevel, number>; products: number; units: number; prefix: string; start: string};
export type FlowStatus = 'pending' | 'approved' | 'blocked' | 'inside' | 'handedOver' | 'outwardIssued' | 'exited';
export type GateFlowState = {status: FlowStatus; shipment: string | null; reason: string; hold: string; remarks: string; at: string | null};
export type WeighbridgeState = {grossKg: number; tareKg: number; tolerance: string; manual: string | null; savedAt: string | null; tareSaved: boolean; hold?: boolean};
export type QcState = {checklist: typeof M.MOCK_QC_INSPECTION.checklist; decision: 'open' | 'accepted' | 'rejected' | 'variance'; variance: string | null; at: string | null};
export type BlindState = {counted: Record<string, number>; lastScan: string; submitted: boolean};
export type DebitNote = Omit<typeof M.MOCK_DEBIT_NOTE, 'lines'> & {lines: {item: string; qty: number; rate: number}[]; status: 'Draft' | 'Pending finance approval'; savedAt: string | null};
/** `released` = quantity released by this action (defaults to the task quantity when absent). */
export type PutawayResult = {task: M.PutawayTask; bin: M.Bin; audit: string; availableInBin: number; released?: number};

const now = () => new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit', hour12: false});
const stamp = () => {
  const d = new Date();
  return `${d.getDate()} ${d.toLocaleString('en-US', {month: 'short'})} ${d.getFullYear()}, ${now()}`;
};

const {db, save} = mockDb('inbound', () => ({
  asns: clone(M.MOCK_ASNS),
  reviews: clone(M.MOCK_ASN_REVIEWS),
  entry: {form: clone(M.MOCK_GATE_ENTRY.form), saved: false, netKg: null} as GateEntry,
  docs: clone(M.MOCK_GATE_DOCS),
  remarks: 'Checked originals against shipment manifest',
  blocked: false,
  approved: false,
  passIssued: false,
  grn: null as Grn | null,
  grnSeq: M.MOCK_RECEIVING_VERIFICATION.grnSeq,
  qrHistory: clone(M.MOCK_QR_GENERATED),
  lastRun: null as GeneratedRun | null,
  printSettings: {printer: 'zd421', size: M.MOCK_PRINT_OPTIONS.sizes[0]!, quality: '300 DPI', copies: 10, range: 'All Labels', qr: true, barcode: true, batchOnly: false, logo: false} as PrintSettings,
  printerErrorShown: false,
  printed: 0,
  tasks: clone(M.MOCK_PUTAWAY_TASKS),
  bins: clone(M.MOCK_BINS),
}));

const flowState = (): GateFlowState => ((db as {flow?: GateFlowState}).flow ??= {status: 'pending', shipment: null, reason: '', hold: '', remarks: '', at: null});
const wbState = (): WeighbridgeState =>
  ((db as {wb?: WeighbridgeState}).wb ??= {grossKg: M.MOCK_WEIGHBRIDGE.grossKg, tareKg: M.MOCK_WEIGHBRIDGE.tareKg, tolerance: M.MOCK_WEIGHBRIDGE.tolerances[0]!.id, manual: null, savedAt: null, tareSaved: false});
const dockState = (): M.DockAppointment[] => ((db as {dock?: M.DockAppointment[]}).dock ??= clone(M.MOCK_DOCK.appointments));
const qcState = (): QcState => ((db as {qc?: QcState}).qc ??= {checklist: clone(M.MOCK_QC_INSPECTION.checklist), decision: 'open', variance: null, at: null});
const blindState = (): BlindState => ((db as {blind?: BlindState}).blind ??= {counted: clone(M.MOCK_BLIND_RECEIVING.counted), lastScan: M.MOCK_BLIND_RECEIVING.lastScan, submitted: false});
const debitState = (): DebitNote => ((db as {debit?: DebitNote}).debit ??= {...clone(M.MOCK_DEBIT_NOTE), status: 'Draft', savedAt: null});
const toleranceKg = (id: string) => M.MOCK_WEIGHBRIDGE.tolerances.find(t => t.id === id)?.kg ?? 0;

const share = (warehouse: string) => (warehouse === 'all' ? 2.4 : warehouse === 'mother' ? 1 : (MOCK_WAREHOUSES.find(w => w.id === warehouse)?.share ?? 38.3) / 38.3);

export const inboundRepository = {
  // ── 02 · Inbound Receiving & GRN ──
  overview: async (warehouse: string, day: DayId) => {
    if (!isMockMode()) return get<typeof M.MOCK_INBOUND_OVERVIEW>(INBOUND_ENDPOINTS.OVERVIEW, {warehouse, day});
    await wait(300);
    const f = share(warehouse) * (day === 'today' ? 1 : day === 'yesterday' ? 0.9 : 6.4);
    const o = clone(M.MOCK_INBOUND_OVERVIEW);
    return {...o, kpis: o.kpis.map(k => ({...k, value: Math.max(0, Math.round(k.value * f))}))};
  },
  asnReview: async (id: string): Promise<M.AsnReview> => {
    if (!isMockMode()) return get(INBOUND_ENDPOINTS.ASN(id));
    await wait(300);
    const r = db.reviews[id];
    if (!r) throw new Error(`ASN ${id} was not found.`);
    return clone(r);
  },
  /** Asks the vendor / carrier to upload a missing document (vendor portal notification). */
  requestDocument: async (id: string, doc: string): Promise<M.AsnReview> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.ASN(id)}/request-document`, {doc});
    await wait(500);
    const r = db.reviews[id];
    const d = r?.documents.find(x => x.name === doc);
    if (!r || !d) throw new Error('Document not found on this ASN.');
    d.status = 'Requested';
    d.ref = `Requested ${now()}`;
    save();
    return clone(r);
  },

  // ── Vendor ASN (W5.12) ──
  asns: () => (isMockMode() ? mock({asns: db.asns, openPos: M.MOCK_OPEN_POS}) : get<{asns: M.AsnRow[]; openPos: string[]}>(INBOUND_ENDPOINTS.ASNS)),
  matchPo: async (id: string, po: string): Promise<M.AsnRow> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.ASN(id)}/match`, {po});
    await wait(500);
    const a = db.asns.find(x => x.id === id);
    if (!a) throw new Error('ASN not found.');
    if (a.status === 'Converted') throw new Error('This ASN already has a shipment.');
    Object.assign(a, {po, status: 'Matched'});
    save();
    return clone(a);
  },
  convert: async (id: string): Promise<M.AsnRow> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.ASN(id)}/shipment`, {});
    await wait(600);
    const a = db.asns.find(x => x.id === id);
    if (!a) throw new Error('ASN not found.');
    if (a.status !== 'Matched') throw new Error('Match the ASN to a purchase order first.');
    a.status = 'Converted';
    a.shipment = `SHP-2026-${String(180 + db.asns.indexOf(a)).padStart(3, '0')}`;
    a.arrived = false;
    save();
    return clone(a);
  },
  /** Marks the ASN's shipment as arrived at the gate (continues in gate entry). */
  recordArrival: async (id: string): Promise<M.AsnRow> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.ASN(id)}/arrival`, {});
    await wait(400);
    const a = db.asns.find(x => x.id === id);
    if (!a?.shipment) throw new Error('Create the shipment before recording arrival.');
    a.arrived = true;
    save();
    return clone(a);
  },

  // ── Gate entry (W5.05) ──
  gateEntry: () =>
    isMockMode()
      ? mock({entry: db.entry, shipments: M.MOCK_GATE_ENTRY.shipments, vehicleTypes: M.MOCK_GATE_ENTRY.vehicleTypes, bays: M.MOCK_GATE_ENTRY.bays, scale: M.MOCK_GATE_ENTRY.scale, arrivalQueue: M.MOCK_GATE_ENTRY.arrivalQueue, docs: db.docs})
      : get<{entry: GateEntry; shipments: typeof M.MOCK_GATE_ENTRY.shipments; vehicleTypes: typeof M.MOCK_GATE_ENTRY.vehicleTypes; bays: string[]; scale: typeof M.MOCK_GATE_ENTRY.scale; arrivalQueue: number; docs: M.GateDoc[]}>(INBOUND_ENDPOINTS.GATE_ENTRY),
  /** Provisional net = live gross − typical tare of the vehicle type (final net comes from exit tare). */
  calculateNet: async (vehicleType: string) => {
    if (!isMockMode()) return post<{netKg: number; tareKg: number}>(`${INBOUND_ENDPOINTS.GATE_ENTRY}/net`, {vehicleType});
    await wait(400);
    const tareKg = M.MOCK_GATE_ENTRY.vehicleTypes.find(v => v.id === vehicleType)?.tareKg ?? 0;
    const netKg = M.MOCK_GATE_ENTRY.scale.grossKg - tareKg;
    db.entry.netKg = netKg;
    save();
    return {netKg, tareKg};
  },
  saveEntry: async (form: M.GateEntryForm): Promise<GateEntry> => {
    if (!isMockMode()) return post(INBOUND_ENDPOINTS.GATE_ENTRY, form);
    await wait(600);
    db.entry = {...db.entry, form: clone(form), saved: true};
    save();
    return clone(db.entry);
  },

  // ── Document verification (W5.06) ──
  documents: () =>
    isMockMode()
      ? mock({docs: db.docs, entry: db.entry, gross: M.MOCK_GATE_ENTRY.scale.grossKg, entryId: M.MOCK_GATE_ENTRY.scale.entryId, remarks: db.remarks, blocked: db.blocked, approved: db.approved})
      : get<{docs: M.GateDoc[]; entry: GateEntry; gross: number; entryId: string; remarks: string; blocked: boolean; approved: boolean}>(INBOUND_ENDPOINTS.GATE_DOCS),
  verifyDocument: async (id: string): Promise<M.GateDoc> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.GATE_DOCS}/${encodeURIComponent(id)}/verify`, {});
    await wait(500);
    const d = db.docs.find(x => x.id === id);
    if (!d) throw new Error('Document not found.');
    d.status = 'Verified';
    save();
    return clone(d);
  },
  decide: async (decision: 'approve' | 'block', remarks: string) => {
    if (!isMockMode()) return post<{ok: true}>(`${INBOUND_ENDPOINTS.GATE_DOCS}/decision`, {decision, remarks});
    await wait(600);
    if (!remarks.trim()) throw new Error('Add verification remarks first.');
    db.remarks = remarks;
    if (decision === 'approve') {
      const open = db.docs.filter(d => d.required && d.status !== 'Verified');
      if (open.length) throw new Error(`Verify ${open.map(d => d.name.toLowerCase()).join(', ')} before approving.`);
      Object.assign(db, {approved: true, blocked: false});
    } else Object.assign(db, {blocked: true, approved: false});
    save();
    return {ok: true as const};
  },

  // ── Gate pass (W5.07) ──
  gatePass: async () => {
    if (!isMockMode()) return get<{pass: typeof M.MOCK_GATE_PASS; entry: GateEntry; gross: number; cargoKg: number; approved: boolean; issued: boolean}>(INBOUND_ENDPOINTS.GATE_PASS);
    await wait(300);
    const s = M.MOCK_GATE_ENTRY.shipments.find(x => x.id === db.entry.form.shipment);
    return clone({pass: M.MOCK_GATE_PASS, entry: db.entry, gross: M.MOCK_GATE_ENTRY.scale.grossKg, cargoKg: s?.cargoKg ?? 0, approved: db.approved, issued: db.passIssued});
  },
  issuePass: async () => {
    if (!isMockMode()) return post<{ok: true}>(`${INBOUND_ENDPOINTS.GATE_PASS}/issue`, {});
    await wait(300);
    if (!db.approved) throw new Error('Gate entry is not approved yet.');
    db.passIssued = true;
    save();
    return {ok: true as const};
  },
  securityLog: () => (isMockMode() ? mock(M.MOCK_SECURITY_LOG) : get<typeof M.MOCK_SECURITY_LOG>(INBOUND_ENDPOINTS.SECURITY_LOG)),

  // ── Receiving verification + GRN ──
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

  // ── QR labels ──
  qrHistory: () => (isMockMode() ? mock(db.qrHistory, 200) : get<typeof M.MOCK_QR_GENERATED>(INBOUND_ENDPOINTS.QR_HISTORY)),
  qrSession: () =>
    isMockMode() ? mock({...M.MOCK_QR_SESSION, existing: db.qrHistory.map(h => h.sku)}) : get<typeof M.MOCK_QR_SESSION & {existing: string[]}>(INBOUND_ENDPOINTS.QR_SESSION),
  generateLabels: async (run: Omit<GeneratedRun, 'cn'>, products: M.QrProduct[]): Promise<GeneratedRun> => {
    if (!isMockMode()) return post(INBOUND_ENDPOINTS.QR_SESSION, {run, products});
    await wait(800);
    if (!products.length || !run.total) throw new Error('Select at least one product and packaging level.');
    const out = {...run, cn: M.MOCK_QR_SESSION.cn};
    db.lastRun = out;
    db.printed = 0;
    db.printerErrorShown = false;
    db.qrHistory.unshift(...products.map(p => ({sku: p.sku, name: p.name, cn: out.cn, labels: Math.round(run.total / products.length), at: stamp().split(',')[0]!, printed: false})));
    save();
    return clone(out);
  },
  printSetup: () =>
    isMockMode()
      ? mock({settings: db.printSettings, printers: M.MOCK_PRINTERS, options: M.MOCK_PRINT_OPTIONS, preview: M.MOCK_LABEL_PREVIEW, run: db.lastRun, cn: M.MOCK_QR_SESSION.cn})
      : get<{settings: PrintSettings; printers: typeof M.MOCK_PRINTERS; options: typeof M.MOCK_PRINT_OPTIONS; preview: typeof M.MOCK_LABEL_PREVIEW; run: GeneratedRun | null; cn: string}>(INBOUND_ENDPOINTS.QR_PRINT),
  saveSettings: async (s: PrintSettings) => {
    if (!isMockMode()) return post<PrintSettings>(`${INBOUND_ENDPOINTS.QR_PRINT}/settings`, s, 'PUT');
    await wait(400);
    db.printSettings = clone(s);
    save();
    return clone(s);
  },
  /**
   * Sends one label to the printer. The mock Zebra runs out of paper once at
   * label 7 so the error / retry state can be exercised.
   */
  printLabel: async (printer: string, n: number) => {
    if (!isMockMode()) return post<{ok: true}>(`${INBOUND_ENDPOINTS.QR_PRINT}/label`, {printer, n});
    await wait(350);
    const p = M.MOCK_PRINTERS.find(x => x.id === printer);
    if (p && 'paperOutAt' in p && n === p.paperOutAt && !db.printerErrorShown) {
      db.printerErrorShown = true;
      save();
      throw new Error('Paper out');
    }
    db.printed = Math.max(db.printed, n);
    save();
    return {ok: true as const};
  },
  completion: async () => {
    if (!isMockMode()) return get<{cn: string; products: number; units: number; labels: number; verified: number}>(`${INBOUND_ENDPOINTS.QR_PRINT}/completion`);
    await wait(250);
    // Without a run in this session, show the Figma reference run (3 products · 300 bags).
    const r = db.lastRun;
    const labels = r?.total ?? 300;
    return {cn: M.MOCK_QR_SESSION.cn, products: r?.products ?? 3, units: r?.units ?? 300, labels, verified: labels};
  },

  // ── Put-away ──
  putaway: () =>
    isMockMode()
      ? mock({tasks: db.tasks, kpis: {...M.MOCK_PUTAWAY_KPIS, ready: M.MOCK_PUTAWAY_KPIS.ready - db.tasks.filter(t => t.status !== 'Ready' && t.status !== 'Assigned').length}, steps: M.MOCK_PUTAWAY_STEPS})
      : get<{tasks: M.PutawayTask[]; kpis: typeof M.MOCK_PUTAWAY_KPIS; steps: typeof M.MOCK_PUTAWAY_STEPS}>(INBOUND_ENDPOINTS.PUTAWAY),
  /** Compatible bins for a task, best first: FEFO consolidation into a bin already holding stock, then lowest occupancy that fits. */
  bins: async (taskId: string) => {
    if (!isMockMode()) return get<M.Bin[]>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/bins`);
    await wait(400);
    const t = db.tasks.find(x => x.id === taskId);
    if (!t) throw new Error('Task not found.');
    return clone(db.bins.filter(b => b.storageClass === t.storageClass && b.capacity - b.occupied >= t.qty).sort((a, b) => Number(b.occupied > 0) - Number(a.occupied > 0) || a.occupied / a.capacity - b.occupied / b.capacity));
  },
  scanProduct: async (taskId: string, qr: string) => {
    if (!isMockMode()) return post<{ok: true}>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/scan`, {qr});
    await wait(400);
    const t = db.tasks.find(x => x.id === taskId);
    if (!t) throw new Error('Task not found.');
    if (!qr.trim().toUpperCase().includes(t.batch)) throw new Error(`This label is not from batch ${t.batch}.`);
    return {ok: true as const};
  },
  /**
   * One-step store + full quality release (kept for API compatibility). The wizard uses
   * putawayQueueRepository.verifyBin → storePutaway → releasePutaway / holdPutaway instead.
   */
  confirmPutaway: async (taskId: string, binCode: string): Promise<PutawayResult> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/confirm`, {bin: binCode});
    await wait(700);
    paVerified()[taskId] = binCode;
    const m = storeMove(taskId, binCode, null);
    return releaseMove(taskId, M.MOCK_PUTAWAY_INSPECTION_RESULTS[0]!, m.qty);
  },
  // ── Gate document / pass / exit flow ──
  gateFlow: () => (isMockMode() ? mock({...M.MOCK_GATE_FLOW, state: clone(flowState())}, 150) : get<typeof M.MOCK_GATE_FLOW & {state: GateFlowState}>(INBOUND_ENDPOINTS.GATE_FLOW)),
  /** One step of the gate flow. Blocking needs a reason and remarks; the outward pass needs a reconciled net weight. */
  gateFlowAction: async (action: 'approve' | 'block' | 'inwardDone' | 'handover' | 'issueOutward' | 'exit', body: {shipment?: string; reason?: string; hold?: string; remarks?: string} = {}): Promise<GateFlowState> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.GATE_FLOW}/${action}`, body);
    await wait(450);
    const st = flowState();
    if (action === 'block') {
      if (!body.reason?.trim()) throw new Error('Select a reason for blocking.');
      if (!body.remarks?.trim()) throw new Error('Remarks are required to block an entry.');
      Object.assign(st, {status: 'blocked', reason: body.reason, hold: body.hold ?? '', remarks: body.remarks.trim()});
    } else if (action === 'approve') Object.assign(st, {status: 'approved', reason: '', remarks: ''});
    else if (action === 'inwardDone') st.status = 'inside';
    else if (action === 'handover') st.status = 'handedOver';
    else if (action === 'issueOutward') {
      const w = wbState();
      const variance = w.grossKg - w.tareKg - M.MOCK_WEIGHBRIDGE.declaredKg;
      if (Math.abs(variance) > toleranceKg(w.tolerance)) throw new Error(`Net weight is ${variance > 0 ? '+' : ''}${variance} kg off the invoice. Resolve the tolerance breach first.`);
      st.status = 'outwardIssued';
    } else if (action === 'exit') {
      if (st.status !== 'outwardIssued') throw new Error('Issue the outward gate pass before confirming exit.');
      st.status = 'exited';
    }
    if (body.shipment) st.shipment = body.shipment;
    st.at = stamp();
    save();
    return clone(st);
  },

  // ── Weighbridge Integration (W5.10) ──
  weighbridge: () =>
    isMockMode() ? mock({...M.MOCK_WEIGHBRIDGE, state: clone(wbState()), flow: flowState().status}, 150) : get<typeof M.MOCK_WEIGHBRIDGE & {state: WeighbridgeState; flow: FlowStatus}>(INBOUND_ENDPOINTS.WEIGHBRIDGE),
  /** Saves scale readings. A manual reading must carry an authorization note. */
  saveWeighbridge: async (patch: Partial<WeighbridgeState>): Promise<WeighbridgeState> => {
    if (!isMockMode()) return post(INBOUND_ENDPOINTS.WEIGHBRIDGE, patch);
    await wait(400);
    if (patch.grossKg !== undefined && (!Number.isFinite(patch.grossKg) || patch.grossKg <= 0)) throw new Error('Enter a valid gross weight.');
    if (patch.manual !== undefined && patch.manual !== null && !patch.manual.trim()) throw new Error('A manual capture needs an authorization note.');
    const w = wbState();
    const next = {...w, ...patch};
    if (next.grossKg <= next.tareKg) throw new Error('Gross weight must be more than the tare weight.');
    Object.assign(w, next);
    w.savedAt = now();
    save();
    return clone(w);
  },
  toleranceKg,

  // ── Dock Appointment Scheduling (W5.11) ──
  dock: () =>
    isMockMode()
      ? mock({date: M.MOCK_DOCK.date, day: M.MOCK_DOCK.day, times: M.MOCK_DOCK.times, docks: M.MOCK_DOCK.docks, bookable: M.MOCK_DOCK.bookable, appointments: clone(dockState())}, 150)
      : get<Omit<typeof M.MOCK_DOCK, 'appointments'> & {appointments: M.DockAppointment[]}>(INBOUND_ENDPOINTS.DOCK),
  /** Books a vendor into a free dock slot. A dock holds one appointment per slot. */
  bookDock: async (b: {vendor: string; ref: string; time: string; dock: string}): Promise<M.DockAppointment> => {
    if (!isMockMode()) return post(INBOUND_ENDPOINTS.DOCK, b);
    await wait(500);
    if (!b.vendor || !b.ref || !b.time || !b.dock) throw new Error('Vendor, PO / ASN, slot and dock are all required.');
    const list = dockState();
    if (list.some(a => a.time === b.time && a.dock === b.dock)) throw new Error(`${b.dock} is already booked at ${b.time}.`);
    const [po = '', asn = ''] = b.ref.split(' / ');
    const apt: M.DockAppointment = {id: `APT-${String(267 + list.length - 6).padStart(4, '0')}`, time: b.time, vendor: b.vendor, po, asn, dock: b.dock, status: 'Confirmed'};
    list.push(apt);
    list.sort((x, y) => x.time.localeCompare(y.time));
    save();
    return clone(apt);
  },
  rescheduleDock: async (id: string, time: string, dock: string): Promise<M.DockAppointment> => {
    if (!isMockMode()) return post(`${INBOUND_ENDPOINTS.DOCK}/${encodeURIComponent(id)}/reschedule`, {time, dock});
    await wait(500);
    const list = dockState();
    const a = list.find(x => x.id === id);
    if (!a) throw new Error('Appointment not found.');
    if (list.some(x => x.id !== id && x.time === time && x.dock === dock)) throw new Error(`${dock} is already booked at ${time}.`);
    Object.assign(a, {time, dock, status: 'Confirmed'});
    list.sort((x, y) => x.time.localeCompare(y.time));
    save();
    return clone(a);
  },

  // ── Inbound Quality Inspection (W6.10) ──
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

// ── Put-away queue extras (W8.01 filter / assign, W8.02 manual QR) ──
export type PutawayOptions = {
  operators: string[];
  priorities: string[];
  reasons: string[];
  info: typeof M.MOCK_PUTAWAY_TASK_INFO;
  storageLabels: typeof M.MOCK_PUTAWAY_STORAGE_LABELS;
  statusLabels: typeof M.MOCK_PUTAWAY_STATUS_LABELS;
  overrideReasons: string[];
  approvers: string[];
  deviationReasons: string[];
  holdReasons: string[];
  inspectionResults: string[];
};
export type PutawayQrCheck =
  | {ok: true; scanned: string; receipt: string; product: string; batch: string; expiry: string; quantity: string}
  | {ok: false; scanned: string; expectedBatch: string; result: string};
const paPriority = (): Record<string, string> => ((db as {paPriority?: Record<string, string>}).paPriority ??= {});

// ── Allocation override / deviation, bin verification, storage and quality release (W8.03 – W8.05) ──
/** An approved alternative to the allocated bin: a manager override (W8.03) or a permitted deviation (W8.04). */
export type PutawayApproval = {id: string; kind: 'override' | 'deviation'; bin: string; reason: string; approvedBy: string; time: string; compatibility: string};
export type PutawayBinCheck = {ok: true; expected: string; scanned: string; result: string} | {ok: false; expected: string; scanned: string; reason: string};
export type PutawayMovementStatus = 'QC hold' | 'On hold' | 'Released';
/** Stock physically placed in a bin; it stays unavailable until quality release. */
export type PutawayMovement = {
  taskId: string;
  bin: M.Bin;
  qty: number;
  unit: string;
  batch: string;
  movement: string;
  time: string;
  alternative: {kind: 'override' | 'deviation'; ref: string} | null;
  status: PutawayMovementStatus;
  released: number;
  inspection: string;
  holdReason: string;
  audit: string;
};
type StoredMove = Omit<PutawayMovement, 'bin'> & {bin: string};
const paApprovals = (): Record<string, PutawayApproval> => ((db as {paApprovals?: Record<string, PutawayApproval>}).paApprovals ??= {});
const paVerified = (): Record<string, string> => ((db as {paVerified?: Record<string, string>}).paVerified ??= {});
const paMoves = (): Record<string, StoredMove> => ((db as {paMoves?: Record<string, StoredMove>}).paMoves ??= {});
const taskOf = (taskId: string) => {
  const t = db.tasks.find(x => x.id === taskId);
  if (!t) throw new Error(`Put-away task ${taskId} was not found.`);
  return t;
};
const binOf = (code: string) => db.bins.find(b => b.code === code.trim().toUpperCase());
const free = (b: M.Bin) => b.capacity - b.occupied;
const classWord = (b: M.Bin) => b.storageClass.split(' · ')[1] ?? b.storageClass;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const compatibility = (b: M.Bin) => `Compatible · ${b.tempRange} · ${free(b)} free`;
/** Same storage class and enough room for the whole task quantity; returns the problem or null. */
const binProblem = (t: M.PutawayTask, b: M.Bin | undefined) =>
  !b ? 'Unknown bin · not in the location master' : b.storageClass !== t.storageClass ? `${cap(classWord(b))} class incompatible with ${t.storageClass.split(' · ')[1] ?? t.storageClass} stock` : free(b) < t.qty ? `Insufficient capacity · ${free(b)} ${t.unit} free` : null;
const notStoredYet = (t: M.PutawayTask) => {
  if (t.status === 'Stored' || t.status === 'QC hold' || t.status === 'On hold' || paMoves()[t.id]) throw new Error(`${t.id} is already stored in a bin.`);
};
const short = (taskId: string) => taskId.replace(/^PA-/, '');
/** Released (available) units in a bin = physical occupancy minus anything still on quality hold there. */
const availableIn = (code: string) => {
  const b = binOf(code);
  if (!b) return 0;
  const held = Object.values(paMoves()).filter(m => m.bin === b.code && m.status !== 'Released').reduce((n, m) => n + m.qty - m.released, 0);
  return b.occupied - held;
};
const moveOut = (m: StoredMove): PutawayMovement => clone({...m, bin: binOf(m.bin)!});
const moveOf = (taskId: string) => {
  const m = paMoves()[taskId];
  if (!m) throw new Error(`${taskId} has not been stored yet. Confirm the put-away first.`);
  return m;
};
/** Places the stock in the bin with status QC hold (occupancy grows, availability does not). */
function storeMove(taskId: string, binCode: string, ref: string | null): StoredMove {
  const t = taskOf(taskId);
  notStoredYet(t);
  const b = binOf(binCode);
  const problem = binProblem(t, b);
  if (problem || !b) throw new Error(`Cannot store in ${binCode || 'this bin'}: ${problem}.`);
  let alternative: StoredMove['alternative'] = null;
  if (ref) {
    const a = paApprovals()[taskId];
    if (!a || a.id !== ref) throw new Error(`Approval ${ref} was not found for ${taskId}.`);
    if (a.bin !== b.code) throw new Error(`Approval ${ref} is for ${a.bin}, not ${b.code}.`);
    alternative = {kind: a.kind, ref: a.id};
  }
  // Override bins are verified by scan like any allocation; a permitted deviation is its own verification.
  if (alternative?.kind !== 'deviation' && paVerified()[taskId] !== b.code) throw new Error(`Scan and verify ${b.code} before confirming the put-away.`);
  const load = M.MOCK_UNIT_LOAD[t.unit] ?? {kg: 0, m3: 0};
  b.occupied += t.qty;
  b.weightKg = +(b.weightKg + t.qty * load.kg).toFixed(1);
  b.volume = +(b.volume + t.qty * load.m3).toFixed(3);
  t.status = 'QC hold';
  const time = now();
  const m: StoredMove = {taskId, bin: b.code, qty: t.qty, unit: t.unit, batch: t.batch, movement: `${t.id} · ${time}`, time, alternative, status: 'QC hold', released: 0, inspection: '', holdReason: '', audit: alternative ? `${alternative.ref} · ${time}` : `${t.id} · ${time}`};
  paMoves()[taskId] = m;
  save();
  return m;
}
/** Quality release of `qty` units; the task becomes Stored once everything is released. */
function releaseMove(taskId: string, inspection: string, qty: number): PutawayResult {
  const t = taskOf(taskId);
  const m = moveOf(taskId);
  if (m.status === 'Released') throw new Error(`${taskId} is already released.`);
  if (!M.MOCK_PUTAWAY_INSPECTION_RESULTS.includes(inspection)) throw new Error('Select the inspection result.');
  if (!inspection.startsWith('Passed')) throw new Error(`Inspection result is "${inspection}". Only passed stock can be released; keep it on hold instead.`);
  const open = m.qty - m.released;
  if (!Number.isInteger(qty) || qty < 1 || qty > open) throw new Error(`Release quantity must be a whole number from 1 to ${open}.`);
  m.released += qty;
  m.inspection = inspection;
  const time = now();
  if (m.released === m.qty) {
    m.status = 'Released';
    m.holdReason = '';
    t.status = 'Stored';
  }
  m.audit = m.alternative ? `${t.id} · Released` : `QC-${short(t.id)} · ${time}`;
  save();
  return clone({task: t, bin: binOf(m.bin)!, audit: m.audit, availableInBin: availableIn(m.bin), released: qty});
}

export const putawayQueueRepository = {
  /** Operators, priorities, manual-scan reasons and per-task receipt info for the queue modals. */
  options: (): Promise<PutawayOptions> =>
    isMockMode()
      ? mock(
          {
            operators: M.MOCK_PUTAWAY_OPERATORS,
            priorities: M.MOCK_PUTAWAY_PRIORITIES,
            reasons: M.MOCK_PUTAWAY_SCAN_REASONS,
            info: M.MOCK_PUTAWAY_TASK_INFO,
            storageLabels: M.MOCK_PUTAWAY_STORAGE_LABELS,
            statusLabels: M.MOCK_PUTAWAY_STATUS_LABELS,
            overrideReasons: M.MOCK_PUTAWAY_OVERRIDE_REASONS,
            approvers: M.MOCK_PUTAWAY_APPROVERS,
            deviationReasons: M.MOCK_PUTAWAY_DEVIATION_REASONS,
            holdReasons: M.MOCK_PUTAWAY_HOLD_REASONS,
            inspectionResults: M.MOCK_PUTAWAY_INSPECTION_RESULTS,
          },
          150,
        )
      : get<PutawayOptions>(`${INBOUND_ENDPOINTS.PUTAWAY}/options`),
  /** Assigns a queued task to an operator; stored tasks cannot be reassigned. */
  assign: async (taskId: string, assignee: string, priority: string) => {
    if (!isMockMode()) return post<M.PutawayTask>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/assign`, {assignee, priority});
    await wait(450);
    const t = db.tasks.find(x => x.id === taskId);
    if (!t) throw new Error('Task not found.');
    if (t.status !== 'Ready' && t.status !== 'Assigned') throw new Error(`${t.id} is already stored and cannot be reassigned.`);
    if (!M.MOCK_PUTAWAY_OPERATORS.includes(assignee)) throw new Error('Select an operator from the list.');
    if (!M.MOCK_PUTAWAY_PRIORITIES.includes(priority)) throw new Error('Select a priority.');
    t.operator = assignee;
    t.status = 'Assigned';
    paPriority()[t.id] = priority;
    save();
    return clone(t);
  },
  /**
   * Checks a unit QR (FX-U-<batch>-<serial>) against the task's receipt batch.
   * `reason` is required for manual entry and null for a scanner read.
   * Malformed input throws; a well-formed code from another batch returns `ok: false`.
   */
  validateQr: async (taskId: string, qr: string, reason: string | null): Promise<PutawayQrCheck> => {
    if (!isMockMode()) return post<PutawayQrCheck>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/validate-qr`, {qr, reason});
    await wait(450);
    const t = db.tasks.find(x => x.id === taskId);
    if (!t) throw new Error('Task not found.');
    const code = qr.trim().toUpperCase();
    if (!code) throw new Error('Enter the unit QR.');
    if (reason !== null && !M.MOCK_PUTAWAY_SCAN_REASONS.includes(reason)) throw new Error('Select a reason for manual entry.');
    const m = /^FX-U-([A-Z0-9]+)-(\d{4})$/.exec(code);
    if (!m) throw new Error(`"${qr.trim()}" is not a FarmX unit QR. Expected a code like FX-U-${t.batch}-0001.`);
    if (m[1] !== t.batch) return {ok: false, scanned: code, expectedBatch: t.batch, result: 'Blocked · scan again'};
    if (Number(m[2]) < 1 || Number(m[2]) > t.qty) return {ok: false, scanned: code, expectedBatch: t.batch, result: `Blocked · serial outside 0001–${String(t.qty).padStart(4, '0')}`};
    const info = M.MOCK_PUTAWAY_TASK_INFO[t.id];
    return {ok: true, scanned: code, receipt: t.cn, product: info?.productName ?? t.product, batch: t.batch, expiry: info?.expiry ?? '—', quantity: `${t.qty} ${t.unit}`};
  },

  /** W8.03 "Request allocation override": a manager approves a different compatible bin. */
  requestOverride: async (taskId: string, binCode: string, reason: string, approver: string): Promise<PutawayApproval> => {
    if (!isMockMode()) return post<PutawayApproval>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/override`, {bin: binCode, reason, approver});
    await wait(600);
    const t = taskOf(taskId);
    notStoredYet(t);
    if (!binCode) throw new Error('Select the requested bin.');
    if (!M.MOCK_PUTAWAY_OVERRIDE_REASONS.includes(reason)) throw new Error('Select a reason for the override.');
    if (!M.MOCK_PUTAWAY_APPROVERS.includes(approver)) throw new Error('Select the approver.');
    const b = binOf(binCode);
    const problem = binProblem(t, b);
    if (problem || !b) throw new Error(`${binCode} cannot be approved: ${problem}.`);
    const a: PutawayApproval = {id: `OVR-${short(t.id)}`, kind: 'override', bin: b.code, reason, approvedBy: M.MOCK_PUTAWAY_APPROVER_NAMES[approver] ?? approver.split(' · ')[0]!, time: now(), compatibility: compatibility(b)};
    paApprovals()[taskId] = a;
    delete paVerified()[taskId];
    save();
    return clone(a);
  },
  /** W8.04 bin verification: the scanned bin must be the expected one, of the task's class and with room for the quantity. */
  verifyBin: async (taskId: string, expected: string, scanned: string): Promise<PutawayBinCheck> => {
    if (!isMockMode()) return post<PutawayBinCheck>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/verify-bin`, {expected, scanned});
    await wait(450);
    const t = taskOf(taskId);
    notStoredYet(t);
    const code = scanned.trim().toUpperCase();
    if (!code) throw new Error('Scan or enter the bin QR.');
    const exp = binOf(expected);
    if (!exp) throw new Error(`Expected bin ${expected} was not found.`);
    const b = binOf(code);
    const problem = binProblem(t, b);
    if (problem) return {ok: false, expected: exp.code, scanned: code, reason: problem};
    if (code !== exp.code) return {ok: false, expected: exp.code, scanned: code, reason: 'Bin is not the allocated location'};
    paVerified()[taskId] = exp.code;
    save();
    return {ok: true, expected: exp.code, scanned: code, result: `Verified · ${t.qty} ${t.unit} fit`};
  },
  /** W8.04 "Request permitted deviation": store in another compatible bin than the allocated one. */
  requestDeviation: async (taskId: string, expected: string, binCode: string, reason: string): Promise<PutawayApproval> => {
    if (!isMockMode()) return post<PutawayApproval>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/deviation`, {expected, bin: binCode, reason});
    await wait(600);
    const t = taskOf(taskId);
    notStoredYet(t);
    if (!binCode) throw new Error('Select the proposed location.');
    if (!M.MOCK_PUTAWAY_DEVIATION_REASONS.includes(reason)) throw new Error('Select a reason for the deviation.');
    if (binCode.trim().toUpperCase() === expected.trim().toUpperCase()) throw new Error('The proposed location is the allocated bin. Pick a different bin.');
    const b = binOf(binCode);
    const problem = binProblem(t, b);
    if (problem || !b) throw new Error(`${binCode} cannot be used: ${problem}.`);
    const a: PutawayApproval = {id: `DEV-${short(t.id)}`, kind: 'deviation', bin: b.code, reason, approvedBy: 'Permitted deviation', time: now(), compatibility: compatibility(b)};
    paApprovals()[taskId] = a;
    save();
    return clone(a);
  },
  /** W8.05 "Confirm storage": stock is placed in the bin with status QC hold (not yet available). */
  storePutaway: async (taskId: string, binCode: string, approvalRef: string | null): Promise<PutawayMovement> => {
    if (!isMockMode()) return post<PutawayMovement>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/store`, {bin: binCode, approval: approvalRef});
    await wait(650);
    return moveOut(storeMove(taskId, binCode, approvalRef));
  },
  /** The stored movement of a task (null before storage) so a QC-hold task can resume at quality release. */
  movement: async (taskId: string): Promise<PutawayMovement | null> => {
    if (!isMockMode()) return get<PutawayMovement | null>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/movement`);
    await wait(250);
    taskOf(taskId);
    const m = paMoves()[taskId];
    return m ? moveOut(m) : null;
  },
  /** W8.05 "Approve release" / "Release stock": passed stock becomes available in the bin. */
  releasePutaway: async (taskId: string, inspection: string, qty: number): Promise<PutawayResult> => {
    if (!isMockMode()) return post<PutawayResult>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/release`, {inspection, qty});
    await wait(650);
    return releaseMove(taskId, inspection, qty);
  },
  /** W8.05 "Quality hold / rejection": the unreleased stock stays in the bin, blocked, with a reason. */
  holdPutaway: async (taskId: string, reason: string): Promise<PutawayMovement> => {
    if (!isMockMode()) return post<PutawayMovement>(`${INBOUND_ENDPOINTS.PUTAWAY_TASK(taskId)}/hold`, {reason});
    await wait(550);
    const t = taskOf(taskId);
    const m = moveOf(taskId);
    if (m.status === 'Released') throw new Error(`${taskId} is already released.`);
    if (!M.MOCK_PUTAWAY_HOLD_REASONS.includes(reason)) throw new Error('Select a reason for the hold.');
    m.status = 'On hold';
    m.holdReason = reason;
    m.audit = `HOLD-${short(t.id)} · ${now()}`;
    t.status = 'On hold';
    save();
    return moveOut(m);
  },
};
