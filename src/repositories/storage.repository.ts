/** Warehouse Storage Grid (W8.06–W8.10): bins, exceptions, transfers, capacity, strategy rules and replenishment. */
import {isMockMode} from '@/constants/api';
import * as M from '@/mocks/storage.mock';
import {clone, get, mock, mockDb, post, wait} from './http';

export const STORAGE_ENDPOINTS = {
  GRID: '/wms/storage/grid',
  BIN: (code: string) => `/wms/storage/bins/${encodeURIComponent(code)}`,
  TRANSFER: '/wms/storage/transfers',
  RULES: '/wms/storage/rules',
  REPLENISH: '/wms/storage/replenishment',
  REPLENISH_TASK: (id: string) => `/wms/storage/replenishment/${encodeURIComponent(id)}`,
};

export type BinState = M.BinState;
type GridBin = M.GridBin;
export type StorageGrid = {racks: M.GridRack[]; bins: GridBin[]; zones: readonly M.StorageZone[]; exceptionTypes: string[]};
export type BinView = {bin: GridBin; compat: {allowed: string; blocked: string}};
export type ExceptionTicket = {id: string; bin: string; type: string; status: string; at: string};
export type ReplenishView = {task: M.ReplenishTask; source: GridBin; face: M.PickFace; batchAvailable: number};

/** Display state of a bin: reserved wins, then full, then occupied. */
export const binState = (b: GridBin): M.BinState => (b.reserved ? 'Reserved' : b.used >= b.capacity ? 'Full' : b.used > 0 ? 'Occupied' : 'Available');
export const binFree = (b: GridBin) => (b.reserved ? 0 : Math.max(0, b.capacity - b.used));
export const binProduct = (b: GridBin) => b.batches[0]?.product;
export const binLoad = (b: GridBin) => ({kg: +(b.used * b.unitKg).toFixed(1), m3: +(b.used * b.unitM3).toFixed(3)});

const {db, save} = mockDb('storage.v2', () => ({
  bins: clone(M.MOCK_STORAGE_BINS),
  rules: clone(M.MOCK_STRATEGY_RULES),
  faces: clone(M.MOCK_PICK_FACES),
  tasks: clone(M.MOCK_REPLENISH_TASKS),
  verified: {} as Record<string, {source?: boolean; destination?: boolean}>,
  excSeq: 47,
  trfSeq: 87,
  ruleSeq: 47,
}));
const now = () => new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit', hour12: false});
const findBin = (code: string) => {
  const b = db.bins.find(x => x.code === code.trim().toUpperCase());
  if (!b) throw new Error(`Bin ${code} not found.`);
  return b;
};
const findTask = (id: string) => {
  const t = db.tasks.find(x => x.id === id);
  if (!t) throw new Error(`Replenishment task ${id} not found.`);
  return t;
};
/** Takes `qty` units out of a bin, oldest expiry first; returns the batches removed. */
const takeUnits = (b: GridBin, qty: number, batch?: string): M.BinBatch[] => {
  const out: M.BinBatch[] = [];
  let left = qty;
  for (const x of b.batches.filter(y => !batch || y.batch === batch)) {
    const n = Math.min(left, x.units);
    if (!n) continue;
    x.units -= n;
    left -= n;
    out.push({...x, units: n});
    if (!left) break;
  }
  b.batches = b.batches.filter(x => x.units > 0);
  b.used -= qty;
  return out;
};
const putUnits = (b: GridBin, add: M.BinBatch[]) => {
  add.forEach(a => {
    const same = b.batches.find(x => x.batch === a.batch && x.product === a.product);
    if (same) same.units += a.units;
    else b.batches.push({...a});
    b.used += a.units;
  });
};
const replenishView = (t: M.ReplenishTask): ReplenishView => {
  const source = findBin(t.source);
  const face = db.faces.find(f => f.code === t.destination);
  if (!face) throw new Error(`Pick face ${t.destination} not found.`);
  return clone({task: t, source, face, batchAvailable: source.batches.filter(b => b.batch === t.batch && b.quality === 'Released').reduce((s, b) => s + b.units, 0)});
};

export const storageRepository = {
  grid: (): Promise<StorageGrid> =>
    isMockMode()
      ? mock({racks: M.MOCK_STORAGE_RACKS, bins: db.bins.filter(b => M.MOCK_STORAGE_RACKS.some(r => r.id === b.rack)), zones: M.MOCK_STORAGE_ZONES, exceptionTypes: M.MOCK_BIN_EXCEPTION_TYPES}, 300)
      : get<StorageGrid>(STORAGE_ENDPOINTS.GRID),

  bin: async (code: string): Promise<BinView> => {
    if (!isMockMode()) return get<BinView>(STORAGE_ENDPOINTS.BIN(code));
    await wait(250);
    const b = findBin(code);
    return clone({bin: b, compat: M.MOCK_ZONE_COMPAT[b.zone]});
  },

  /** Logs an exception on a bin. Type must come from the list; a note of at least 5 characters is required. */
  raiseException: async (code: string, type: string, note: string): Promise<ExceptionTicket> => {
    if (!isMockMode()) return post<ExceptionTicket>(`${STORAGE_ENDPOINTS.BIN(code)}/exceptions`, {type, note});
    await wait(450);
    const b = findBin(code);
    if (!M.MOCK_BIN_EXCEPTION_TYPES.includes(type)) throw new Error('Select an exception type.');
    if (note.trim().length < 5) throw new Error('Add a short note (at least 5 characters) describing the issue.');
    const e = {id: `EX-${String(++db.excSeq).padStart(4, '0')}`, type, note: note.trim(), at: now()};
    b.exceptions.unshift(e);
    b.audit.push({at: e.at, text: `${e.id} · ${type} raised`, operator: 'Warehouse Manager'});
    save();
    return {id: e.id, bin: b.code, type, status: 'Open · review required', at: e.at};
  },

  /** Moves stock between two bins of the same storage class. */
  transfer: async (from: string, to: string, qty: number) => {
    if (!isMockMode()) return post<{id: string}>(STORAGE_ENDPOINTS.TRANSFER, {from, to, qty});
    await wait(500);
    const a = findBin(from);
    const b = findBin(to);
    if (a.code === b.code) throw new Error('Choose a different destination bin.');
    if (a.storageClass !== b.storageClass) throw new Error(`${b.code} is ${b.storageClass}; ${a.code} holds ${a.storageClass}.`);
    if (!Number.isInteger(qty) || qty < 1) throw new Error('Enter a whole quantity of at least 1.');
    if (qty > a.used) throw new Error(`${a.code} holds only ${a.used} units.`);
    if (qty > binFree(b)) throw new Error(`${b.code} has room for ${binFree(b)} units.`);
    if (b.used && binProduct(b) !== binProduct(a)) throw new Error(`${b.code} already holds ${binProduct(b)}. Pick an empty bin or one with ${binProduct(a)}.`);
    const id = `TRF-${String(++db.trfSeq).padStart(4, '0')}`;
    putUnits(b, takeUnits(a, qty));
    const at = now();
    a.audit.push({at, text: `${id} · ${qty} units out to ${b.code}`, operator: 'Warehouse Manager'});
    b.audit.push({at, text: `${id} · ${qty} units in from ${a.code}`, operator: 'Warehouse Manager'});
    save();
    return {id, from: clone(a), to: clone(b)};
  },

  /** New physical limits for a bin; none may drop below what is already stored. */
  updateCapacity: async (code: string, units: number, kg: number, m3: number) => {
    if (!isMockMode()) return post<GridBin>(`${STORAGE_ENDPOINTS.BIN(code)}/capacity`, {units, kg, m3}, 'PUT');
    await wait(450);
    const b = findBin(code);
    const load = binLoad(b);
    if (!Number.isInteger(units) || units < 1) throw new Error('Maximum units must be a whole number above 0.');
    if (!(kg > 0) || !(m3 > 0)) throw new Error('Maximum weight and volume must be above 0.');
    if (units < b.used) throw new Error(`${b.code} already holds ${b.used} units; the maximum cannot be lower.`);
    if (kg < load.kg) throw new Error(`Stored stock weighs ${load.kg} kg; the maximum weight cannot be lower.`);
    if (m3 < load.m3) throw new Error(`Stored stock takes ${load.m3} m³; the maximum volume cannot be lower.`);
    b.capacity = units;
    b.weightCap = kg;
    b.volumeCap = m3;
    b.audit.push({at: now(), text: `Capacity set to ${units} units · ${kg} kg · ${m3} m³`, operator: 'Warehouse Manager'});
    save();
    return clone(b);
  },

  rules: () => (isMockMode() ? mock(db.rules, 200) : get<M.StrategyRule[]>(STORAGE_ENDPOINTS.RULES)),
  /** Saves the whole rule set. Priorities must be unique and the mandatory zone rule stays enabled. */
  saveRules: async (rules: M.StrategyRule[], by: string) => {
    if (!isMockMode()) return post<{rules: M.StrategyRule[]; audit: string; updatedBy: string}>(STORAGE_ENDPOINTS.RULES, {rules}, 'PUT');
    await wait(450);
    if (rules.some(r => !r.name.trim() || !r.condition.trim())) throw new Error('Every rule needs a name and a condition.');
    const prios = rules.map(r => r.priority);
    if (new Set(prios).size !== prios.length) throw new Error('Two rules share a priority. Give each rule its own number.');
    const zone = rules.find(r => r.mandatory);
    if (!zone || !zone.enabled) throw new Error('Storage compatibility (zone rules) cannot be disabled or removed.');
    db.rules = clone([...rules].sort((a, b) => a.priority - b.priority));
    const audit = `RULE-${String(++db.ruleSeq).padStart(4, '0')}`;
    save();
    return {rules: clone(db.rules), audit, updatedBy: by};
  },
  /** Audit id the next save will get (shown in the confirm dialog). */
  nextRuleAudit: () => `RULE-${String(db.ruleSeq + 1).padStart(4, '0')}`,

  /** A replenishment task with its reserve bin and pick face; the first open task when no id is given. */
  replenishment: async (id?: string): Promise<ReplenishView | null> => {
    if (!isMockMode()) return get<ReplenishView | null>(id ? STORAGE_ENDPOINTS.REPLENISH_TASK(id) : STORAGE_ENDPOINTS.REPLENISH);
    await wait(300);
    const t = id ? findTask(id) : db.tasks.find(x => x.status === 'Open');
    return t ? replenishView(t) : null;
  },
  openReplenishments: () => (isMockMode() ? mock(db.tasks.filter(t => t.status === 'Open'), 150) : get<M.ReplenishTask[]>(STORAGE_ENDPOINTS.REPLENISH, {status: 'Open'})),
  verifyReplenishSource: async (id: string, scanned: string) => {
    if (!isMockMode()) return post<ReplenishView>(`${STORAGE_ENDPOINTS.REPLENISH_TASK(id)}/source`, {scanned});
    await wait(400);
    const t = findTask(id);
    const code = scanned.trim().toUpperCase();
    if (!code) throw new Error('Scan or enter the source bin.');
    if (code !== t.source) throw new Error(`Scanned ${code}, but the task reserves stock in ${t.source}.`);
    const v = replenishView(t);
    if (v.batchAvailable < t.qty) throw new Error(`${t.source} has ${v.batchAvailable} released units of ${t.batch}; ${t.qty} are needed.`);
    (db.verified[id] ??= {}).source = true;
    save();
    return v;
  },
  verifyReplenishDestination: async (id: string, scanned: string) => {
    if (!isMockMode()) return post<ReplenishView>(`${STORAGE_ENDPOINTS.REPLENISH_TASK(id)}/destination`, {scanned});
    await wait(400);
    const t = findTask(id);
    const code = scanned.trim().toUpperCase();
    if (!code) throw new Error('Scan or enter the pick-face bin.');
    if (code !== t.destination) throw new Error(`Scanned ${code}, but the pick face for ${t.product} is ${t.destination}.`);
    const v = replenishView(t);
    if (v.face.product !== t.product) throw new Error(`${t.destination} is the pick face for ${v.face.product}.`);
    if (v.face.used + t.qty > v.face.max) throw new Error(`${t.destination} has room for ${v.face.max - v.face.used} units.`);
    (db.verified[id] ??= {}).destination = true;
    save();
    return v;
  },
  completeReplenishment: async (id: string) => {
    if (!isMockMode()) return post<{movement: string; pickStock: number; reserveRemaining: number}>(`${STORAGE_ENDPOINTS.REPLENISH_TASK(id)}/complete`, {});
    await wait(550);
    const t = findTask(id);
    if (t.status !== 'Open') throw new Error(`${t.id} is already completed.`);
    const v = db.verified[id];
    if (!v?.source || !v.destination) throw new Error('Scan both the source and destination bins first.');
    const src = findBin(t.source);
    const face = db.faces.find(f => f.code === t.destination)!;
    takeUnits(src, t.qty, t.batch);
    face.used += t.qty;
    t.status = 'Completed';
    src.audit.push({at: now(), text: `${t.id} · ${t.qty} units to pick face ${face.code}`, operator: 'Warehouse Manager'});
    save();
    return {movement: t.id, pickStock: face.used, reserveRemaining: src.batches.filter(b => b.batch === t.batch).reduce((s, b) => s + b.units, 0)};
  },
};

// ── Bin-to-bin transfer tasks (W8.11) ───────────────────────────────────────
export type TransferView = {task: M.TransferTask; source: GridBin; destination: GridBin; batchAvailable: number; verified: {source: boolean; destination: boolean}};
export type TransferCheck = {ok: true; view: TransferView} | {ok: false; scanned: string; reason: string; status: string};

type TransferState = {tasks: M.TransferTask[]; verified: Record<string, {source?: boolean; destination?: boolean}>; seq: number};
/** Lazily adds transfer tasks and reserve bins to an existing session db. */
const transferState = (): TransferState => {
  M.MOCK_RESERVE_BINS.forEach(r => {
    if (!db.bins.some(b => b.code === r.code)) db.bins.push(clone(r));
  });
  return ((db as {transfer?: TransferState}).transfer ??= {tasks: clone(M.MOCK_TRANSFER_TASKS), verified: {}, seq: 48});
};
const findTransfer = (id: string) => {
  const t = transferState().tasks.find(x => x.id === id);
  if (!t) throw new Error(`Transfer task ${id} not found.`);
  return t;
};
const releasedUnits = (b: GridBin, batch: string) => b.batches.filter(x => x.batch === batch && x.quality === 'Released').reduce((s, x) => s + x.units, 0);
const transferView = (t: M.TransferTask): TransferView => {
  const v = transferState().verified[t.id] ?? {};
  const source = findBin(t.source);
  return clone({task: t, source, destination: findBin(t.destination), batchAvailable: releasedUnits(source, t.batch), verified: {source: !!v.source, destination: !!v.destination}});
};
/** Why stock from `src` cannot go to `dest`, or null when the move is allowed. */
const blockReason = (src: GridBin, dest: GridBin, t: M.TransferTask): string | null => {
  if (dest.code === src.code) return 'Destination is the source bin';
  if (dest.storageClass !== src.storageClass) return `${dest.zone === 'Ambient' ? 'Ambient' : dest.zone} storage not permitted`;
  if (dest.reserved) return 'Bin is reserved for another task';
  if (binFree(dest) < t.qty) return `Insufficient space · ${binFree(dest)} units free`;
  if (dest.used && binProduct(dest) !== t.product) return `Bin holds ${binProduct(dest)}`;
  return null;
};

export const transferTaskRepository = {
  /** A transfer task with both bins; the first open task when no id is given, null when none is open. */
  get: async (id?: string): Promise<TransferView | null> => {
    if (!isMockMode()) return get<TransferView | null>(id ? `${STORAGE_ENDPOINTS.TRANSFER}/${encodeURIComponent(id)}` : STORAGE_ENDPOINTS.TRANSFER, {status: 'Open'});
    await wait(300);
    const t = id ? findTransfer(id) : transferState().tasks.find(x => x.status === 'Open');
    return t ? transferView(t) : null;
  },
  /** Source scan: must be the task's bin and hold enough released units of the batch. */
  verifySource: async (id: string, scanned: string): Promise<TransferView> => {
    if (!isMockMode()) return post<TransferView>(`${STORAGE_ENDPOINTS.TRANSFER}/${encodeURIComponent(id)}/source`, {scanned});
    await wait(400);
    const t = findTransfer(id);
    const code = scanned.trim().toUpperCase();
    if (!code) throw new Error('Scan or enter the source bin.');
    if (code !== t.source) throw new Error(`Scanned ${code}, but ${t.batch} is picked from ${t.source}.`);
    const avail = releasedUnits(findBin(t.source), t.batch);
    if (avail < t.qty) throw new Error(`${t.source} has ${avail} released units of ${t.batch}; ${t.qty} are needed.`);
    (transferState().verified[id] ??= {}).source = true;
    save();
    return transferView(t);
  },
  /**
   * Destination scan. A known, compatible bin with room passes; anything else returns
   * `ok: false` with the reason (the "Transfer validation failed" dialog). Scanning a
   * compatible bin other than the planned one re-targets the task.
   */
  verifyDestination: async (id: string, scanned: string): Promise<TransferCheck> => {
    if (!isMockMode()) return post<TransferCheck>(`${STORAGE_ENDPOINTS.TRANSFER}/${encodeURIComponent(id)}/destination`, {scanned});
    await wait(400);
    const t = findTransfer(id);
    const code = scanned.trim().toUpperCase();
    if (!code) throw new Error('Scan or enter the destination bin.');
    const src = findBin(t.source);
    const dest = db.bins.find(b => b.code === code);
    const fail = (reason: string): TransferCheck => {
      src.audit.push({at: now(), text: `${t.id} · destination ${code} blocked: ${reason}`, operator: 'Warehouse Manager'});
      save();
      return {ok: false, scanned: code, reason, status: 'Transfer blocked'};
    };
    if (!dest) return fail(/^A\d?-/.test(code) ? 'Ambient storage not permitted' : 'Unknown bin location');
    const why = blockReason(src, dest, t);
    if (why) return fail(why);
    t.destination = dest.code;
    (transferState().verified[id] ??= {}).destination = true;
    save();
    return {ok: true, view: transferView(t)};
  },
  /** Operator reports that the label at the planned destination does not match. */
  reportMismatch: async (id: string, scanned: string): Promise<TransferCheck> => {
    if (!isMockMode()) return post<TransferCheck>(`${STORAGE_ENDPOINTS.TRANSFER}/${encodeURIComponent(id)}/mismatch`, {scanned});
    await wait(350);
    const t = findTransfer(id);
    const code = scanned.trim().toUpperCase() || t.destination;
    const v = transferState().verified[id];
    if (v) v.destination = false;
    findBin(t.source).audit.push({at: now(), text: `${t.id} · scan mismatch reported at ${code}`, operator: 'Warehouse Manager'});
    save();
    return {ok: false, scanned: code, reason: code === t.destination ? 'Bin label does not match the planned location' : `Scanned ${code}, planned ${t.destination}`, status: 'Transfer blocked'};
  },
  complete: async (id: string) => {
    if (!isMockMode()) return post<{transfer: string; destinationStock: number; sourceRemaining: number}>(`${STORAGE_ENDPOINTS.TRANSFER}/${encodeURIComponent(id)}/complete`, {});
    await wait(550);
    const t = findTransfer(id);
    if (t.status !== 'Open') throw new Error(`${t.id} is already completed.`);
    const v = transferState().verified[id];
    if (!v?.source || !v.destination) throw new Error('Scan both the source and destination bins first.');
    const src = findBin(t.source);
    const dest = findBin(t.destination);
    const why = blockReason(src, dest, t);
    if (why) throw new Error(why);
    if (releasedUnits(src, t.batch) < t.qty) throw new Error(`${src.code} no longer has ${t.qty} released units of ${t.batch}.`);
    putUnits(dest, takeUnits(src, t.qty, t.batch));
    t.status = 'Completed';
    const at = now();
    src.audit.push({at, text: `${t.id} · ${t.qty} units out to ${dest.code}`, operator: 'Warehouse Manager'});
    dest.audit.push({at, text: `${t.id} · ${t.qty} units in from ${src.code}`, operator: 'Warehouse Manager'});
    save();
    return {transfer: t.id, destinationStock: dest.used, sourceRemaining: releasedUnits(src, t.batch)};
  },
};
