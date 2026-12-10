'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowRight, Keyboard, Loader2, X} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {StatTile, inputCls} from '@/components/inbound/InboundParts';
import {RelatedActions} from '@/components/inbound/RecvKit';
import {Modal} from '@/components/ui/Modal';
import {Stepper} from '@/components/ui/Stepper';
import {Badge, Button, EmptyState, ErrorState, PageSkeleton, Skeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {MOCK_PUTAWAY_STEPS, MOCK_UNIT_LOAD, type Bin, type PutawayTask} from '@/mocks/inbound.mock';
import {inboundRepository, putawayQueueRepository, type PutawayApproval, type PutawayBinCheck, type PutawayMovement, type PutawayOptions, type PutawayQrCheck, type PutawayResult} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const STATUS_TEXT: Record<PutawayTask["status"], string> = {Ready: 'text-green', Assigned: 'text-green', 'QC hold': 'text-amber', 'On hold': 'text-red', Stored: 'text-ink-3'};
const DETAIL_SUB = {Ready: 'ready to scan', Assigned: 'assigned', 'QC hold': 'stored · awaiting quality release', 'On hold': 'on quality hold', Stored: 'stored'} as const;
/** Sample wrong-location scan (ambient bin) used by the W8.04 "Wrong bin" path. */
const WRONG_BIN = 'A-R07-S2-B08';
const inBin = (t: PutawayTask) => t.status === 'QC hold' || t.status === 'On hold';
const ro = cn(inputCls, 'flex items-center');
const close = (fn: () => void) => (
  <button onClick={fn} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-ink hover:border-brand">
    <X size={16} />
  </button>
);
type QueueFilters = {storage: string; status: string; date: string};
const NO_FILTERS: QueueFilters = {storage: '', status: '', date: ''};
/**
 * The shared Modal refocuses its panel whenever it re-renders, which would pull focus out of a field
 * on every keystroke. When focus jumps from a field to its own dialog panel, put it back.
 */
const keepFocus = (e: React.FocusEvent<HTMLElement>) => {
  const to = e.relatedTarget;
  const el = e.currentTarget;
  if (to instanceof HTMLElement && to.tabIndex === -1 && to !== el && to.contains(el)) setTimeout(() => el.isConnected && el.focus(), 0);
};
const uniq =(xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))];

const Info =({k, v}: {k: string; v: React.ReactNode}) => (
  <div>
    <p className="text-[0.76rem] text-ink-2">{k}</p>
    <p className="mt-0.5 text-[0.98rem] font-semibold">{v}</p>
  </div>
);

type Alt = {kind: 'override' | 'deviation'; ref: string; time: string} | null;
type BinOk = Extract<PutawayBinCheck, {ok: true}>;
type BinBad = Extract<PutawayBinCheck, {ok: false}>;
/** Nested Figma field modals of the wizard (W8.03 allocate, W8.04 verify, W8.05 confirm / quality release). */
type Dlg =
  | {k: 'other'; code: string}
  | {k: 'override'; code: string; reason: string; approver: string}
  | {k: 'overrideOk'; a: PutawayApproval}
  | {k: 'binOk'; c: BinOk}
  | {k: 'binBad'; c: BinBad}
  | {k: 'deviation'; code: string; reason: string}
  | {k: 'confirm'}
  | {k: 'stored'; m: PutawayMovement}
  | {k: 'release'; m: PutawayMovement; inspection: string; qty: string}
  | {k: 'hold'; m: PutawayMovement; reason: string}
  | {k: 'altReview'}
  | {k: 'altSaved'; m: PutawayMovement}
  | {k: 'altRelease'; m: PutawayMovement; qc: string}
  | {k: 'altDone'; r: PutawayResult};
type DlgOf<K extends Dlg['k']> = Extract<Dlg, {k: K}>;
const openQty = (m: PutawayMovement) => m.qty - m.released;
const tempCheck = (b: Bin, ok = 'passed') => (/\d/.test(b.tempRange) ? `${b.temp} · ${ok}` :`${b.temp} · ${b.tempRange.toLowerCase()} storage`);
/** One decimal for small loads (4.0 kg), grouped digits for pallet-scale bins. */
const kg = (n: number) => (n < 1000 ? n.toFixed(1) : fmt(Math.round(n)));
const compat = (b: Bin) => `Compatible · ${b.tempRange} · ${b.capacity - b.occupied} free`;

/** FieldModal look with a third action ("Keep on hold") between Cancel and the primary button (W8.05 Quality release). */
function QualityReleaseModal({open, onClose, onHold, onApprove, busy, error, children}: {open: boolean; onClose: () => void; onHold: () => void; onApprove: () => void; busy?: boolean; error?: string; children: React.ReactNode}) {
  const shut = () => !busy && onClose();
  return (
    <Modal open={open} onClose={shut} label="Quality release" className="max-w-[710px]" dismissable={!busy}>
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[clamp(1.35rem,2.4vw,1.65rem)] leading-tight font-semibold tracking-tight">Quality release</h2>
            <p className="mt-3 text-[0.98rem] text-ink-2">Inspect the stored batch before it becomes available.</p>
          </div>
          <button onClick={shut} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
            <X size={15} strokeWidth={3} />
          </button>
        </div>
        <div className="mt-5 space-y-5">{children}</div>
        {error ? (
          <p role="alert" className="mt-4 rounded-lg bg-red-soft px-3 py-2 text-[0.88rem] font-medium text-red">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button onClick={shut} disabled={busy} className="h-11 min-w-[120px] flex-1 rounded-lg bg-surface-2 px-5 font-semibold hover:bg-muted disabled:opacity-50 sm:flex-none">
            Cancel
          </button>
          <button onClick={onHold} disabled={busy} className="h-11 min-w-[150px] flex-1 rounded-lg border border-red px-5 font-semibold text-red hover:bg-red-soft disabled:opacity-50 sm:flex-none">
            Keep on hold
          </button>
          <button
            onClick={onApprove}
            disabled={busy}
            className="inline-flex h-11 min-w-[200px] flex-[2] items-center justify-center gap-2 rounded-lg bg-brand px-5 font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] transition hover:brightness-105 disabled:opacity-60 sm:flex-none">
            {busy ? <Loader2 size={16} className="animate-spin" /> : null}
            Approve release
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Five-step put-away flow (Figma W8.02 – W8.05) in one dialog. */
function PutawayWizard({task, options, onClose, onDone, onLock}: {task: PutawayTask; options: PutawayOptions | null; onClose: () => void; onDone: (r: PutawayResult) => void; onLock: (locked: boolean) => void}) {
  // A task already in the bin (QC hold / quality hold) resumes at quality release.
  const resume = task.status === 'QC hold' || task.status === 'On hold';
  const [step, setStep] = useState(resume ? 4 : 1);
  const [qr, setQr] = useState(`FX-U-${task.batch}-0001`);
  const [bins, setBins] = useState<Bin[] | null>(null);
  const [bin, setBin] = useState<Bin | null>(null);
  const [scanned, setScanned] = useState('');
  const [alt, setAlt] = useState<Alt>(null);
  const [move, setMove] = useState<PutawayMovement | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [mode, setMode] = useState<'scan' | 'wrong' | 'deviation'>('scan');
  const load = MOCK_UNIT_LOAD[task.unit] ?? {kg: 0, m3: 0};
  // Manual QR entry (W8.02 "Enter QR manually") and its result (scan successful / invalid QR).
  const [manual, setManual] = useState<{qr: string; reason: string; err: string; busy: boolean; n: number} | null>(null);
  const [check, setCheck] = useState<PutawayQrCheck | null>(null);
  const [checkErr, setCheckErr] = useState('');
  // Nested allocation / verification / release modals share one busy + error state.
  const [dlg, setDlg] = useState<Dlg | null>(null);
  const [dBusy, setDBusy] = useState(false);
  const [dErr, setDErr] = useState('');
  const manualRef = useRef<HTMLInputElement>(null);
  const binRef = useRef<HTMLInputElement>(null);
  const manualOpen = !!manual;
  const manualN = manual?.n ?? 0;
  useEffect(() => {
    // Deferred so it runs after the dialogs' own open-focus (and the parent's lock re-render).
    if (!manualOpen) return;
    const id = setTimeout(() => manualRef.current?.focus(), 60);
    return () => clearTimeout(id);
  }, [manualOpen, manualN]);
  useEffect(() => onLock(manualOpen || !!check || !!dlg), [manualOpen, check, dlg, onLock]);
  useEffect(() => () => onLock(false), [onLock]);

  useEffect(() => {
    inboundRepository
      .bins(task.id)
      .then(b => {
        setBins(b);
        if (resume) return;
        setBin(b[0] ?? null);
        setScanned(b[0]?.code ?? '');
      })
      .catch((e: Error) => !resume && setErr(e.message));
    if (!resume) return;
    putawayQueueRepository
      .movement(task.id)
      .then(m => {
        if (!m) return setErr(`${task.id} has no stored movement to release.`);
        setMove(m);
        setBin(m.bin);
        setAlt(m.alternative ? {...m.alternative, time: m.time} : null);
        setDlg(m.alternative ? {k: 'altRelease', m, qc: 'Passed'} : {k: 'release', m, inspection: 'Passed', qty: String(openQty(m))});
      })
      .catch((e: Error) => setErr(e.message));
  }, [task.id, resume]);

  const show = (d: Dlg) => {
    setDErr('');
    setDlg(d);
  };
  /** Edits a field of the open modal and clears its error. */
  const edit = <K extends Dlg['k']>(k: K, p: Partial<DlgOf<K>>) => {
    setDErr('');
    setDlg(d => (d && d.k === k ? ({...d, ...p} as Dlg) : d));
  };
  /** Runs a repository call for the open modal; failures show in that modal. */
  const run = async (fn: () => Promise<void>) => {
    setDBusy(true);
    setDErr('');
    try {
      await fn();
    } catch (e) {
      setDErr((e as Error).message);
    } finally {
      setDBusy(false);
    }
  };
  const fail = (m: string) => setDErr(m);
  const stored = !!move;
  const closeDlg = () => {
    if (dBusy) return;
    if (dlg?.k === 'hold') return show({k: 'release', m: dlg.m, inspection: 'Passed', qty: String(openQty(dlg.m))});
    if (dlg?.k === 'altDone') return onClose();
    setDlg(null);
  };

  /** Scanner read of the QR value field; the result opens "Product scan successful" or "Invalid product QR". */
  const scan = async () => {
    setBusy(true);
    setErr('');
    try {
      setCheckErr('');
      setCheck(await putawayQueueRepository.validateQr(task.id, qr, null));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const openManual = () => {
    setCheck(null);
    setManual({qr: `FX-U-${task.batch}-0001`, reason: options?.reasons?.[0] ?? '', err: '', busy: false, n: manualN + 1});
  };
  const validateManual = async () => {
    if (!manual) return;
    if (!manual.qr.trim()) return setManual({...manual, err: 'Enter the unit QR.'});
    if (!manual.reason) return setManual({...manual, err: 'Select a reason for manual entry.'});
    setManual({...manual, busy: true, err: ''});
    try {
      const r = await putawayQueueRepository.validateQr(task.id, manual.qr, manual.reason);
      setManual(null);
      setCheckErr('');
      setCheck(r);
      if (r.ok) setQr(r.scanned);
    } catch (e) {
      setManual(m => (m ? {...m, busy: false, err: (e as Error).message} : m));
    }
  };
  /** "Suggest bin" from the scan-successful modal: advance to Allocate bin when a compatible bin exists. */
  const suggest = () => {
    if (bins === null) return setCheckErr(err || 'Still loading compatible bins. Try again in a moment.');
    if (!bins.length) return setCheckErr(`No ${task.storageClass} bin has room for ${task.qty} ${task.unit}.`);
    setCheck(null);
    setErr('');
    setStep(2);
  };

  const others = (bins ?? []).filter(b => b.code !== bin?.code);
  const binBy = (code: string) => (bins ?? []).find(b => b.code === code);
  const noOther = `No other ${task.storageClass} bin has room for ${task.qty} ${task.unit}.`;

  // ── W8.03 Allocate bin ──
  const openOther = () => (others.length ? show({k: 'other', code: others[0]!.code}) : setErr(noOther));
  const applyOther = (d: DlgOf<'other'>) => {
    const b = binBy(d.code);
    if (!b) return fail('Select an alternative bin.');
    setBin(b);
    setScanned(b.code);
    setAlt(null);
    setErr('');
    setDlg(null);
  };
  const openOverride = () => (others.length ? show({k: 'override', code: others[0]!.code, reason: options?.overrideReasons?.[0] ?? '', approver: options?.approvers?.[0] ?? ''}) : setErr(noOther));
  const submitOverride = (d: DlgOf<'override'>) => {
    if (!d.code) return fail('Select the requested bin.');
    if (!d.reason) return fail('Select a reason for the override.');
    if (!d.approver) return fail('Select the approver.');
    return run(async () => show({k: 'overrideOk', a: await putawayQueueRepository.requestOverride(task.id, d.code, d.reason, d.approver)}));
  };
  const verifyApproved = (a: PutawayApproval) => {
    const b = binBy(a.bin);
    if (!b) return fail(`${a.bin} is no longer a compatible bin with room.`);
    setBin(b);
    setScanned(b.code);
    setAlt({kind: 'override', ref: a.id, time: a.time});
    setErr('');
    setDlg(null);
    setStep(3);
  };

  // ── W8.04 Verify bin ──
  const verify = async (code = scanned) => {
    if (!bin) return;
    setBusy(true);
    setErr('');
    try {
      const c = await putawayQueueRepository.verifyBin(task.id, bin.code, code);
      show(c.ok ? {k: 'binOk', c} : {k: 'binBad', c});
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const rescan = () => {
    setDlg(null);
    setMode('scan');
    setScanned('');
    setTimeout(() => binRef.current?.focus(), 80);
  };
  const openDeviation = () => (others.length ? show({k: 'deviation', code: others[0]!.code, reason: options?.deviationReasons?.[0] ?? ''}) : setErr(noOther));
  const submitDeviation = (d: DlgOf<'deviation'>) => {
    if (!bin) return;
    if (!d.code) return fail('Select the proposed location.');
    if (!d.reason) return fail('Select a reason for the deviation.');
    return run(async () => {
      const a = await putawayQueueRepository.requestDeviation(task.id, bin.code, d.code, d.reason);
      const b = binBy(a.bin);
      if (!b) throw new Error(`${a.bin} is no longer a compatible bin with room.`);
      setBin(b);
      setScanned(b.code);
      setAlt({kind: 'deviation', ref: a.id, time: a.time});
      setDlg(null);
      setErr('');
      setStep(4);
      toast.info('Permitted deviation approved', `${a.id} · ${task.id} → ${b.code} · ${a.time}`);
    });
  };

  // ── W8.05 Confirm storage + quality release ──
  const openConfirm = () => {
    if (move) return show(move.alternative ? {k: 'altRelease', m: move, qc: 'Passed'} : {k: 'release', m: move, inspection: 'Passed', qty: String(openQty(move))});
    show(alt ? {k: 'altReview'} : {k: 'confirm'});
  };
  const storeNow = (next: (m: PutawayMovement) => Dlg) =>
    run(async () => {
      if (!bin) throw new Error('No destination bin is selected.');
      const m = await putawayQueueRepository.storePutaway(task.id, bin.code, alt?.ref ?? null);
      setMove(m);
      setBin(m.bin);
      show(next(m));
    });
  const approveRelease = (d: DlgOf<'release'>) => {
    if (!d.inspection) return fail('Select the inspection result.');
    const n = Number(d.qty);
    if (!d.qty.trim() || !Number.isInteger(n) || n < 1 || n > openQty(d.m)) return fail(`Release quantity must be a whole number from 1 to ${openQty(d.m)}.`);
    return run(async () => onDone(await putawayQueueRepository.releasePutaway(task.id, d.inspection, n)));
  };
  const keepOnHold = (d: DlgOf<'hold'>) => {
    if (!d.reason) return fail('Select a reason for the hold.');
    return run(async () => {
      const h = await putawayQueueRepository.holdPutaway(task.id, d.reason);
      toast.info('Stock kept on quality hold', `${task.id} · ${openQty(h)} ${h.unit} blocked in ${h.bin.code} · ${d.reason}`);
      onClose();
    });
  };
  const releaseAlt = (d: DlgOf<'altRelease'>) => {
    if (!d.qc) return fail('Select the QC result.');
    return run(async () => {
      const r = await putawayQueueRepository.releasePutaway(task.id, d.qc, openQty(d.m));
      setMove({...d.m, status: 'Released', released: d.m.qty});
      show({k: 'altDone', r});
    });
  };

  const after = bin ? bin.occupied + (stored ? 0 : task.qty) : 0;
  const pct = bin ? (after / bin.capacity) * 100 : 0;
  const expiry = options?.info[task.id]?.expiry ?? '—';
  const altLabel = alt ? `${alt.kind === 'override' ? 'Override' : 'Permitted deviation'} · ${alt.ref}` : '';
  const sel = (label: string, value: string, onChange: (v: string) => void, items: string[], placeholder: string) => (
    <select value={value} onChange={e => onChange(e.target.value)} aria-label={label} onBlur={keepFocus} className={fieldCls}>
      <option value="">{placeholder}</option>
      {items.map(r => (
        <option key={r}>{r}</option>
      ))}
    </select>
  );
  const binSel = (label: string, value: string, onChange: (v: string) => void, items: Bin[]) => (
    <select value={value} onChange={e => onChange(e.target.value)} aria-label={label} onBlur={keepFocus} className={cn(fieldCls, 'font-mono')}>
      {items.map(b => (
        <option key={b.code} value={b.code}>
          {b.code} · {b.capacity - b.occupied} free
        </option>
      ))}
    </select>
  );
  const picked = dlg && 'code' in dlg ? binBy(dlg.code) : undefined;

  return (
    <div className="thin-scroll max-h-[94vh] overflow-y-auto p-4 sm:p-6">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Stepper steps={MOCK_PUTAWAY_STEPS} step={step} onJump={i => !stored && i > 0 && i < step && (setStep(i), setErr(''))} />
        </div>
        {close(onClose)}
      </div>
      {err ? <p role="alert" className="mt-3 rounded-lg bg-red-soft/70 px-3 py-2 text-[0.86rem] font-medium text-red">{err}</p> : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-line p-5">
          {step === 1 ? (
            <>
              <h3 className="text-[1.15rem] font-semibold">Scan unit QR</h3>
              <p className="text-[0.88rem] text-ink-2">Scan each unit or carton QR to identify the stock.</p>
              <div className="mt-4 flex flex-col items-center rounded-xl bg-surface-2 py-6">
                <svg viewBox="0 0 72 72" className="size-[72px]" aria-hidden>
                  <path d="M2 18V2h16M54 2h16v16M70 54v16H54M18 70H2V54" fill="none" stroke="var(--brand)" strokeWidth="3" />
                  {[22, 40].flatMap(x => [22, 40].map(y => <rect key={`${x}${y}`} x={x} y={y} width="10" height="10" fill="#334155" />))}
                </svg>
                <p className="mt-3 text-[0.84rem] text-ink-2">Point scanner at the unit or carton label</p>
              </div>
              <p className="my-3 flex items-center gap-3 text-[0.74rem] text-ink-3 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">OR</p>
              <label htmlFor="pa-qr" className="mb-1.5 block text-[0.86rem] font-semibold">
                QR value
              </label>
              <input id="pa-qr" value={qr} onChange={e => setQr(e.target.value)} onKeyDown={e => e.key === 'Enter' && !busy && scan()} className={cn(inputCls, 'font-mono')} autoFocus />
            </>
          ) : step === 2 && bin ? (
            <>
              <div className="flex items-start gap-3">
                <h3 className="flex-1 text-[1.15rem] font-semibold">Suggested Bin Allocation</h3>
                <Badge tone="green">Compatible</Badge>
              </div>
              <p className="mt-2 text-[1.5rem] font-semibold tracking-tight">{bin.code}</p>
              <p className="text-[0.86rem] text-ink-2">{bin.label}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[
                  ['Units', `${bin.occupied} / ${bin.capacity} → ${after} / ${bin.capacity}`],
                  ['Weight', `${kg(bin.weightKg)} / ${bin.weightCap} → ${kg(bin.weightKg + task.qty * load.kg)} kg`],
                  ['Volume', `${bin.volume.toFixed(3)} / ${bin.volumeCap.toFixed(3)} → ${(bin.volume + task.qty * load.m3).toFixed(3)} m³`],
                  ['Temperature', `${bin.temp} · allowed ${bin.tempRange}`],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="mb-1.5 text-[0.86rem] font-semibold">{k}</p>
                    <p className={ro}>{v}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-track">
                <div className="brand-gradient h-full rounded-full" style={{width: `${pct}%`}} />
              </div>
              <p className="mt-2 text-[0.8rem] text-ink-2">{pct.toFixed(1)}% occupied after put-away</p>
            </>
          ) : step === 3 && bin ? (
            <>
              <div className="flex items-start gap-3">
                <h3 className="flex-1 text-[1.15rem] font-semibold">Scan destination bin (Bin Verification)</h3>
                {alt ? <Badge tone="amber">{altLabel}</Badge> : null}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[0.86rem] font-semibold">Expected location</p>
                  <p className={cn(ro, 'font-mono')}>{bin.code}</p>
                </div>
                <div>
                  <label htmlFor="pa-bin" className="mb-1.5 block text-[0.86rem] font-semibold">
                    Scanned bin QR
                  </label>
                  <input
                    ref={binRef}
                    id="pa-bin"
                    value={scanned}
                    onChange={e => setScanned(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !busy && verify()}
                    placeholder="Scan or type the bin QR"
                    className={cn(inputCls, 'font-mono')}
                    autoComplete="off"
                    autoFocus
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[0.86rem] font-semibold">
                  Temperature, product class and capacity verified <span className="text-red">*</span>
                </p>
                {scanned.trim().toUpperCase() === bin.code ? <Badge tone="green">Location matched</Badge> : <Badge tone="amber">Awaiting scan</Badge>}
              </div>
              <div role="radiogroup" aria-label="Verification result" className="mt-3 flex flex-wrap gap-2.5">
                {(
                  [
                    ['scan', 'Scan bin'],
                    ['wrong', 'Wrong bin'],
                    ['deviation', 'Request deviation'],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={mode === k}
                    onClick={() => {
                      setMode(k);
                      setErr('');
                      if (k === 'scan') setScanned(bin.code);
                      if (k === 'wrong') setScanned(WRONG_BIN);
                      if (k === 'deviation') openDeviation();
                    }}
                    className={cn(
                      'inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[0.9rem] font-medium transition',
                      mode === k ? 'border-brand bg-orange-soft text-brand' : 'border-line bg-surface text-ink-2 hover:border-brand',
                    )}>
                    <span className={cn('grid size-4 place-items-center rounded-full border-2', mode === k ? 'border-brand' : 'border-line-strong')}>
                      {mode === k ? <span className="size-1.5 rounded-full bg-brand" /> : null}
                    </span>
                    {l}
                  </button>
                ))}
              </div>
            </>
          ) : step === 4 && bin ? (
            <>
              <div className="flex items-start gap-3">
                <h3 className="flex-1 text-[1.15rem] font-semibold">{alt ? 'Confirm alternative movement' : 'Confirm storage movement'}</h3>
                {alt ? <Badge tone="amber">{altLabel}</Badge> : null}
              </div>
              <p className="text-[0.88rem] text-ink-2">{stored ? 'Stock is in the bin and waiting for quality release.' : 'Review the movement and submit for quality release.'}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[
                  ['Receipt CN', task.cn],
                  ['Product / batch', `${task.product} · ${task.batch}`],
                  ['Quantity', `${task.qty} ${task.unit}`],
                  ['Destination', bin.code],
                  ['Quality status', move?.status === 'On hold' ? `Quality hold · ${move.holdReason}` : stored ? 'Stored · QC hold' : 'Pending QC release'],
                  ['Available before release', `${move?.released ?? 0} ${task.unit} from this batch`],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="mb-1.5 text-[0.86rem] font-semibold">{k}</p>
                    <p className={ro}>{v}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 rounded-lg bg-green-soft/50 px-3 py-2.5 text-[0.88rem] font-semibold text-[#b42318] dark:text-red">Stock remains unavailable until QC approval.</p>
            </>
          ) : (
            <Skeleton className="h-64" />
          )}
        </section>

        <aside className="space-y-4 rounded-2xl border border-line p-5">
          {step <= 1 ? (
            <>
              <h3 className="text-[1.1rem] font-semibold">Receipt information</h3>
              <Info k="Receipt CN" v={task.cn} />
              <Info k="Batch" v={task.batch} />
              <Info k="Product" v={task.product} />
              <Info k="Quantity" v={`${task.qty} ${task.unit}`} />
              <Info k="Required temperature" v={task.temp} />
            </>
          ) : step === 2 && bin ? (
            <>
              <h3 className="text-[1.1rem] font-semibold">Allocation rules</h3>
              <Info k="Strategy" v="FEFO consolidation" />
              <Info k="Storage class" v={task.storageClass} />
              <Info k="Available before" v={`${bin.capacity - bin.occupied} ${task.unit}`} />
              <Info k="Required" v={`${task.qty} ${task.unit}`} />
              <Info k="Remaining after" v={`${bin.capacity - after} ${task.unit}`} />
            </>
          ) : step === 3 && bin ? (
            <>
              <h3 className="text-[1.1rem] font-semibold">Verification checks</h3>
              <Info k="Expected bin" v={bin.code} />
              <Info k="Actual bin" v={scanned || '—'} />
              <Info k="Capacity after" v={`${after} / ${bin.capacity} ${task.unit}`} />
              <Info k="Deviation" v={alt ? `${altLabel} · ${alt.time}` : 'None'} />
              <Info k="Operator" v={task.operator} />
            </>
          ) : bin ? (
            <>
              <h3 className="text-[1.1rem] font-semibold">Inventory effect</h3>
              <Info k="Bin occupied after" v={`${after} / ${bin.capacity} ${task.unit}`} />
              <Info k="Stock on quality hold" v={`${move ? openQty(move) : task.qty} ${task.unit}`} />
              <Info k="Existing released stock" v={`${bin.occupied - (stored ? task.qty : 0)} ${task.unit}`} />
              <Info k="Available after QC" v={`${after} ${task.unit}`} />
            </>
          ) : null}
        </aside>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {step === 1 ? (
          <>
            <Button variant="soft" className="!bg-surface-2 !text-ink" disabled={!bins?.length} onClick={() => (setStep(2), openOther())}>
              Other bins
            </Button>
            <Button variant="soft" className="!bg-surface-2 !text-ink" onClick={openManual}>
              <Keyboard size={16} /> Enter QR manually
            </Button>
            <Button loading={busy} onClick={scan}>
              Scan QR
            </Button>
          </>
        ) : step === 2 ? (
          <>
            <Button variant="soft" className="!bg-surface-2 !text-ink" disabled={!bin} onClick={openOverride}>
              Override
            </Button>
            <Button variant="soft" className="!bg-surface-2 !text-ink" disabled={!bin} onClick={openOther}>
              Other bins
            </Button>
            <Button disabled={!bin} onClick={() => (setStep(3), setErr(''))}>
              Verify bin <ArrowRight size={16} />
            </Button>
          </>
        ) : step === 3 ? (
          <>
            <Button variant="soft" className="!bg-surface-2 !text-ink" onClick={() => (setStep(2), setErr(''))}>
              Back
            </Button>
            <Button loading={busy} disabled={!bin} onClick={() => (mode === 'deviation' ? openDeviation() : verify())}>
              Confirm put-away <ArrowRight size={16} />
            </Button>
          </>
        ) : (
          <>
            {stored ? null : (
              <Button variant="soft" className="!bg-surface-2 !text-ink" onClick={() => (setStep(3), setErr(''))}>
                Back
              </Button>
            )}
            <Button disabled={!bin || move?.status === 'Released'} onClick={openConfirm}>
              {stored ? 'Open quality release' : 'Confirm storage'} <ArrowRight size={16} />
            </Button>
          </>
        )}
      </div>
      {step === 3 && bin ? (
        <RelatedActions
          className="mt-5"
          actions={[
            {label: 'Bin mismatch', onClick: () => (setMode('wrong'), setScanned(WRONG_BIN), verify(WRONG_BIN))},
            {label: 'Bin scan successful', onClick: () => (setMode('scan'), setScanned(bin.code), verify(bin.code))},
          ]}
        />
      ) : null}

      <FieldModal
        open={!!manual}
        title="Enter QR manually"
        sub="Use manual entry if the scanner is unavailable."
        primary="Validate QR"
        onPrimary={validateManual}
        onClose={() => setManual(null)}
        busy={manual?.busy}
        error={manual?.err}>
        {manual ? (
          <>
            <FlowField label="Unit QR">
              <input
                ref={manualRef}
                value={manual.qr}
                onChange={e => setManual({...manual, qr: e.target.value, err: ''})}
                onKeyDown={e => e.key === 'Enter' && !manual.busy && validateManual()}
                placeholder={`FX-U-${task.batch}-0001`}
                aria-label="Unit QR"
                autoComplete="off"
                onBlur={keepFocus}
                className={cn(fieldCls, 'font-mono')}
              />
            </FlowField>
            <FlowField label="Reason">
              <select value={manual.reason} onChange={e => setManual({...manual, reason: e.target.value, err: ''})} aria-label="Reason" onBlur={keepFocus} className={fieldCls}>
                <option value="">Select reason</option>
                {(options?.reasons ?? []).map(r => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal open={check?.ok === true} title="Product scan successful" sub="QR matched to the receipt and stock record." primary="Suggest bin" onPrimary={suggest} onClose={() => setCheck(null)} error={checkErr}>
        {check?.ok ? (
          <>
            <FlowField label="Receipt">{check.receipt}</FlowField>
            <FlowField label="Product">{check.product}</FlowField>
            <FlowField label="Batch / expiry">{`${check.batch} · ${check.expiry}`}</FlowField>
            <FlowField label="Quantity">{check.quantity}</FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal open={check?.ok === false} title="Invalid product QR" sub="The scanned code does not match this receipt." primary="Retry scan" onPrimary={openManual} onClose={() => setCheck(null)}>
        {check && !check.ok ? (
          <>
            <FlowField label="Scanned QR">
              <div className={cn(fieldCls, 'min-w-0 font-mono break-all')}>{check.scanned}</div>
            </FlowField>
            <FlowField label="Expected batch">{check.expectedBatch}</FlowField>
            <FlowField label="Result">
              <div className={cn(fieldCls, 'font-semibold text-red')}>{check.result}</div>
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      {/* ── W8.03 Allocate bin ── */}
      <FieldModal
        open={dlg?.k === 'other'}
        title="Choose another compatible bin"
        sub="Only bins of the same storage class with room for this quantity are listed."
        primary="Use selected bin"
        onPrimary={() => dlg?.k === 'other' && applyOther(dlg)}
        onClose={closeDlg}
        busy={dBusy}
        error={dErr}>
        {dlg?.k === 'other' && bin ? (
          <>
            <FlowField label="Recommended">{bin.code}</FlowField>
            <FlowField label="Alternative bin">{binSel('Alternative bin', dlg.code, v => edit('other', {code: v}), others)}</FlowField>
            <FlowField label="Temperature">{picked ? tempCheck(picked, 'compatible') : '—'}</FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={dlg?.k === 'override'}
        title="Request allocation override"
        sub="A warehouse manager must approve storing outside the recommended bin."
        primary="Submit request"
        onPrimary={() => dlg?.k === 'override' && submitOverride(dlg)}
        onClose={closeDlg}
        busy={dBusy}
        error={dErr}>
        {dlg?.k === 'override' ? (
          <>
            <FlowField label="Requested bin">{binSel('Requested bin', dlg.code, v => edit('override', {code: v}), others)}</FlowField>
            <FlowField label="Reason">
              {sel('Reason', dlg.reason, v => edit('override', {reason: v}), options?.overrideReasons ?? [], 'Select reason')}
            </FlowField>
            <FlowField label="Approver">
              {sel('Approver', dlg.approver, v => edit('override', {approver: v}), options?.approvers ?? [], 'Select approver')}
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={dlg?.k === 'overrideOk'}
        title="Override approved"
        sub="Scan the approved bin to continue the put-away."
        primary="Verify approved bin"
        onPrimary={() => dlg?.k === 'overrideOk' && verifyApproved(dlg.a)}
        onClose={closeDlg}
        error={dErr}>
        {dlg?.k === 'overrideOk' ? (
          <>
            <FlowField label="Approved bin">{dlg.a.bin}</FlowField>
            <FlowField label="Approved by">{dlg.a.approvedBy}</FlowField>
            <FlowField label="Audit">{`${dlg.a.id} · ${dlg.a.time}`}</FlowField>
          </>
        ) : null}
      </FieldModal>

      {/* ── W8.04 Verify bin ── */}
      <FieldModal
        open={dlg?.k === 'binOk'}
        title={alt ? 'Verify approved alternative' : 'Bin scan successful'}
        sub={alt ? `The scanned bin matches the approved ${alt.kind === 'override' ? 'override' : 'deviation'}.` : 'The scanned bin matches the allocation.'}
        primary={alt ? 'Review alternate put-away' : 'Continue'}
        onPrimary={() => (setStep(4), alt ? show({k: 'altReview'}) : setDlg(null))}
        onClose={closeDlg}>
        {dlg?.k === 'binOk' ? (
          <>
            <FlowField label="Expected">{dlg.c.expected}</FlowField>
            <FlowField label="Scanned">{dlg.c.scanned}</FlowField>
            <FlowField label="Result">
              <div className={cn(fieldCls, 'font-semibold text-green')}>{dlg.c.result}</div>
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal open={dlg?.k === 'binBad'} title="Bin mismatch" sub="Stock cannot be placed in the scanned bin." primary="Rescan bin" onPrimary={rescan} onClose={closeDlg} tone="red">
        {dlg?.k === 'binBad' ? (
          <>
            <FlowField label="Expected">{dlg.c.expected}</FlowField>
            <FlowField label="Scanned">{dlg.c.scanned}</FlowField>
            <FlowField label="Reason">
              <div className={cn(fieldCls, 'font-semibold text-red')}>{dlg.c.reason}</div>
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={dlg?.k === 'deviation'}
        title="Request permitted deviation"
        sub="Store in another compatible location when the allocated bin cannot be used."
        primary="Submit request"
        onPrimary={() => dlg?.k === 'deviation' && submitDeviation(dlg)}
        onClose={closeDlg}
        busy={dBusy}
        error={dErr}>
        {dlg?.k === 'deviation' ? (
          <>
            <FlowField label="Proposed location">{binSel('Proposed location', dlg.code, v => edit('deviation', {code: v}), others)}</FlowField>
            <FlowField label="Reason">
              {sel('Reason', dlg.reason, v => edit('deviation', {reason: v}), options?.deviationReasons ?? [], 'Select reason')}
            </FlowField>
            <FlowField label="Compatibility">{picked ? compat(picked) : '—'}</FlowField>
          </>
        ) : null}
      </FieldModal>

      {/* ── W8.05 Confirm put-away (allocated bin) ── */}
      <FieldModal open={dlg?.k === 'confirm'} title="Confirm put-away" sub="Stock is stored on quality hold until released." primary="Confirm storage" onPrimary={() => storeNow(m => ({k: 'stored', m}))} onClose={closeDlg} busy={dBusy} error={dErr}>
        {dlg?.k === 'confirm' && bin ? (
          <>
            <FlowField label="Receipt CN">{task.cn}</FlowField>
            <FlowField label="Destination">{bin.code}</FlowField>
            <FlowField label="Quantity">{`${task.qty} ${task.unit}`}</FlowField>
            <FlowField label="Status after confirmation">Stored · QC hold</FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={dlg?.k === 'stored'}
        title="Put-away successful"
        sub="Stock is in the bin and awaiting quality release."
        primary="Open quality release"
        onPrimary={() => dlg?.k === 'stored' && show({k: 'release', m: dlg.m, inspection: 'Passed', qty: String(openQty(dlg.m))})}
        onClose={onClose}>
        {dlg?.k === 'stored' ? (
          <>
            <FlowField label="Movement">{dlg.m.movement}</FlowField>
            <FlowField label="Bin">{dlg.m.bin.code}</FlowField>
            <FlowField label="Stored quantity">{`${dlg.m.qty} ${dlg.m.unit}`}</FlowField>
            <FlowField label="Quality status">Awaiting release</FlowField>
          </>
        ) : null}
      </FieldModal>

      <QualityReleaseModal
        open={dlg?.k === 'release'}
        onClose={closeDlg}
        onHold={() => dlg?.k === 'release' && show({k: 'hold', m: dlg.m, reason: options?.holdReasons?.[0] ?? ''})}
        onApprove={() => dlg?.k === 'release' && approveRelease(dlg)}
        busy={dBusy}
        error={dErr}>
        {dlg?.k === 'release' ? (
          <>
            <FlowField label="Batch / expiry">{`${dlg.m.batch} · ${expiry}`}</FlowField>
            <FlowField label="Temperature check">{tempCheck(dlg.m.bin)}</FlowField>
            <FlowField label="Inspection result">
              {sel('Inspection result', dlg.inspection, v => edit('release', {inspection: v}), options?.inspectionResults ?? [], 'Select result')}
            </FlowField>
            <FlowField label="Release quantity">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={openQty(dlg.m)}
                step={1}
                value={dlg.qty}
                onChange={e => edit('release', {qty: e.target.value})}
                aria-label="Release quantity"
                onBlur={keepFocus}
                className={fieldCls}
              />
            </FlowField>
          </>
        ) : null}
      </QualityReleaseModal>

      <FieldModal
        open={dlg?.k === 'hold'}
        title="Quality hold / rejection"
        sub="Stock stays unavailable until the exception is resolved."
        primary="Keep on hold"
        onPrimary={() => dlg?.k === 'hold' && keepOnHold(dlg)}
        onClose={closeDlg}
        busy={dBusy}
        error={dErr}
        tone="red">
        {dlg?.k === 'hold' ? (
          <>
            <FlowField label="Batch">{dlg.m.batch}</FlowField>
            <FlowField label="Hold quantity">{`${openQty(dlg.m)} ${dlg.m.unit}`}</FlowField>
            <FlowField label="Reason">
              {sel('Reason', dlg.reason, v => edit('hold', {reason: v}), options?.holdReasons ?? [], 'Select reason')}
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      {/* ── W8.05 Alternative path (override / permitted deviation) ── */}
      <FieldModal
        open={dlg?.k === 'altReview'}
        title="Review alternative movement"
        sub={alt ? `Approved: ${altLabel} · ${alt.time}` : undefined}
        primary="Confirm alternative"
        onPrimary={() => storeNow(m => ({k: 'altSaved', m}))}
        onClose={closeDlg}
        busy={dBusy}
        error={dErr}>
        {dlg?.k === 'altReview' && bin ? (
          <>
            <FlowField label="Receipt CN">{task.cn}</FlowField>
            <FlowField label="Destination">{bin.code}</FlowField>
            <FlowField label="Quantity">{`${task.qty} ${task.unit}`}</FlowField>
            <FlowField label="Quality status">Pending release</FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={dlg?.k === 'altSaved'}
        title="Alternative put-away saved"
        sub="Stock stored in the approved alternate bin."
        primary="Quality release"
        onPrimary={() => dlg?.k === 'altSaved' && show({k: 'altRelease', m: dlg.m, qc: 'Passed'})}
        onClose={onClose}>
        {dlg?.k === 'altSaved' ? (
          <>
            <FlowField label="Location">{dlg.m.bin.code}</FlowField>
            <FlowField label="Stored">{`${dlg.m.qty} ${dlg.m.unit} · quality hold`}</FlowField>
            <FlowField label="Available">{`${dlg.m.released} ${dlg.m.unit} pending QC`}</FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={dlg?.k === 'altRelease'}
        title="Release alternate stock"
        sub="Authorized QC release for alternate bin."
        primary="Release stock"
        onPrimary={() => dlg?.k === 'altRelease' && releaseAlt(dlg)}
        onClose={closeDlg}
        busy={dBusy}
        error={dErr}>
        {dlg?.k === 'altRelease' ? (
          <>
            <FlowField label="Location">{dlg.m.bin.code}</FlowField>
            <FlowField label="Batch">{`${dlg.m.batch} · ${openQty(dlg.m)} ${dlg.m.unit}`}</FlowField>
            <FlowField label="QC result">
              {sel('QC result', dlg.qc, v => edit('altRelease', {qc: v}), options?.inspectionResults ?? [], 'Select result')}
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={dlg?.k === 'altDone'}
        title="Alternate stock available"
        sub="The approved alternative movement is complete."
        primary="Return to queue"
        onPrimary={() => {
          if (dlg?.k === 'altDone') toast.success('Alternate stock available', `${dlg.r.released ?? dlg.r.task.qty} ${dlg.r.task.unit} released in ${dlg.r.bin.code}`);
          onClose();
        }}
        onClose={closeDlg}>
        {dlg?.k === 'altDone' ? (
          <>
            <FlowField label="Location">{dlg.r.bin.code}</FlowField>
            <FlowField label="Available">{`${dlg.r.released ?? dlg.r.task.qty} ${dlg.r.task.unit}`}</FlowField>
            <FlowField label="Audit">{`${dlg.r.task.id} · Released`}</FlowField>
          </>
        ) : null}
      </FieldModal>
    </div>
  );
}

/** Figma W8.01 "Put-away Queue" with task details, scan wizard and stock-available result. */
export default function PutawayPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.putaway);
  const opts = useResource(putawayQueueRepository.options);
  const o = opts.data ?? null;
  const [applied, setApplied] = useState<QueueFilters>(NO_FILTERS);
  const [draft, setDraft] = useState<QueueFilters | null>(null);
  const active = Object.values(applied).filter(Boolean).length;
  const [assign, setAssign] = useState<{task: PutawayTask; assignee: string; priority: string; err: string; busy: boolean} | null>(null);
  const [detail, setDetail] = useState<PutawayTask | null>(null);
  const [wizard, setWizard] = useState<PutawayTask | null>(null);
  const [locked, setLocked] = useState(false);
  const [result, setResult] = useState<PutawayResult | null>(null);
  const d = res.data;
  const choices = useMemo(
    () => ({
      storage: uniq((d?.tasks ?? []).map(t => t.storageClass)),
      status: uniq((d?.tasks ?? []).map(t => t.status)),
      date: uniq((d?.tasks ?? []).map(t => o?.info[t.id]?.receivedOn)),
    }),
    [d, o],
  );
  const rows = useMemo(() => {
    return (d?.tasks ?? []).filter(
      t =>
        (!applied.storage || t.storageClass === applied.storage) &&
        (!applied.status || t.status === applied.status) &&
        (!applied.date || o?.info[t.id]?.receivedOn === applied.date) ,
    );
  }, [d, o, applied]);
  const next = d?.tasks.find(t => t.status === 'Ready');
  const assignable = rows.find(t => t.status === 'Ready') ?? rows.find(t => t.status === 'Assigned');
  // An assigned task is reassigned (W8.01 "Reassign put-away task"): preselect another operator, keep the audit trail.
  const openAssign = (t: PutawayTask) => setAssign({task: t, assignee: t.status === 'Assigned' ? (o?.operators.find(n => n !== t.operator) ?? '') : o?.operators.includes(t.operator) ? t.operator : '', priority: o?.priorities?.[0] ?? '', err: '', busy: false});
  const reassign = assign?.task.status === 'Assigned';
  const submitAssign = async () => {
    if (!assign) return;
    if (!assign.assignee) return setAssign({...assign, err: 'Select the operator responsible for storage.'});
    if (!assign.priority) return setAssign({...assign, err: 'Select a priority.'});
    setAssign({...assign, busy: true, err: ''});
    try {
      const t = await putawayQueueRepository.assign(assign.task.id, assign.assignee, assign.priority);
      setAssign(null);
      toast.success(assign.task.status === 'Assigned' ? 'Put-away task reassigned' : 'Put-away task assigned', `${t.id} · ${t.batch} → ${t.operator} (${assign.priority})`);
      res.retry();
    } catch (e) {
      setAssign(a => (a ? {...a, busy: false, err: (e as Error).message} : a));
    }
  };
  const label = (map: Record<string, string> | undefined, v: string) => map?.[v] ?? v;

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="text-[0.9rem] text-ink-2">
        <Link href="/dashboard" className="hover:text-brand">
          Home
        </Link>{' '}
        /{' '}
        <Link href="/storage" className="hover:text-brand">
          Storage Grid
        </Link>{' '}
        / <span>Put-away Queue</span>
      </nav>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.8vw,2rem)] font-semibold tracking-tight">Put-away Queue</h1>
          <p className="text-[0.92rem] text-ink-2">Labelled stock waiting for compatible storage.</p>
        </div>
        <span className="rounded-md bg-orange-soft px-4 py-1 text-[0.8rem] font-semibold text-[#c2410c] dark:text-orange">W8.01</span>
      </div>
      <Stepper steps={MOCK_PUTAWAY_STEPS} step={0} compact />

      {res.status === 'error' ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatTile label="Awaiting put-away" value={d.kpis.awaiting} tone="red" upper={false} />
            <StatTile label="Cold storage" value={d.kpis.cold} upper={false} />
            <StatTile label="Assigned" value={d.kpis.assigned} upper={false} />
            <StatTile label="Ready to scan" value={d.kpis.ready} upper={false} />
          </div>
          <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <h2 className="text-[1.15rem] font-semibold">Labelled stock queue</h2>
              <span className="flex-1" />
              <button onClick={() => setDraft(applied)} className={cn('inline-flex h-10 min-w-[120px] items-center justify-center gap-2 rounded-lg border border-line px-4 text-[0.9rem] font-semibold hover:border-brand', active > 0 && 'text-brand')}>
                Filters {active ? `(${active})` : ''}
              </button>
              <Button disabled={!next} onClick={() => next && setDetail(next)}>
                Start scan
              </Button>
            </div>
            {rows.length ? (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[0.9rem]">
                  <thead className="bg-surface-2 text-[0.8rem] font-semibold text-ink-2">
                    <tr>
                      <th className="rounded-l-lg px-3 py-3">Receipt CN</th>
                      <th className="px-3 py-3">Batch</th>
                      <th className="px-3 py-3">Product</th>
                      <th className="px-3 py-3">Units</th>
                      <th className="px-3 py-3">Class</th>
                      <th className="rounded-r-lg px-3 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map(t => (
                      <tr key={t.id} onClick={() => t.status !== 'Stored' && setDetail(t)} className={cn('transition', t.status !== 'Stored' && 'cursor-pointer hover:bg-surface-2')}>
                        <td className="px-3 py-3.5 font-semibold">{t.cn}</td>
                        <td className="px-3 py-3.5">{t.batch}</td>
                        <td className="px-3 py-3.5">{t.product}</td>
                        <td className="px-3 py-3.5" title={`${fmt(t.qty)} ${t.unit} · ${t.operator}`}>
                          {fmt(t.qty)}
                        </td>
                        <td className="px-3 py-3.5">{t.storageClass}</td>
                        <td className={cn('px-3 py-3.5', STATUS_TEXT[t.status])}>{t.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title={active ? 'No tasks match' : 'Nothing waiting for put-away'} body={active ? 'Clear the filters.' : 'Labelled stock appears here after QR labelling.'} />
            )}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button onClick={() => (next ?? rows[0]) && setDetail(next ?? rows[0]!)} disabled={!rows.length} className="inline-flex h-11 min-w-[130px] items-center justify-center rounded-lg border border-line px-4 text-[0.9rem] font-semibold hover:border-brand disabled:opacity-50">
                View task
              </button>
              <button onClick={() => assignable && openAssign(assignable)} disabled={!assignable || !o} className="inline-flex h-11 min-w-[140px] items-center justify-center rounded-lg border border-line px-4 text-[0.9rem] font-semibold hover:border-brand disabled:opacity-50">
                Assign task
              </button>
              <span className="flex-1" />
              <Button disabled={!next} onClick={() => next && setWizard(next)}>
                Start put-away
              </Button>
            </div>
          </section>
        </div>
      )}

      <Modal open={!!detail} onClose={() => setDetail(null)} label="Put-away task details" className="max-w-[710px]">
        {detail ? (
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.6rem] font-semibold tracking-tight">Put-away task details</h2>
                <p className="text-[0.9rem] text-ink-2">
                  Task {detail.id} · {DETAIL_SUB[detail.status]}
                </p>
              </div>
              {close(() => setDetail(null))}
            </div>
            <div className="mt-5 space-y-4">
              {[
                ['Receipt CN', detail.cn],
                ['Product / batch', `${detail.product} · ${detail.batch}`],
                ['Quantity', `${detail.qty} ${detail.unit}`],
                ['Assigned operator', detail.operator],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="mb-1.5 text-[0.88rem] font-semibold">{k}</p>
                  <p className={ro}>{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex justify-between gap-3">
              <Button variant="outline" className="min-w-[140px]" onClick={() => setDetail(null)}>
                Cancel
              </Button>
              {detail.status === 'Assigned' && o ? (
                <Button variant="outline" className="ml-auto min-w-[140px]" onClick={() => (openAssign(detail), setDetail(null))}>
                  Reassign
                </Button>
              ) : null}
              <Button className="min-w-[230px]" onClick={() => (setWizard(detail), setDetail(null))}>
                {inBin(detail) ? 'Open quality release' : 'Start scan'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <FieldModal
        open={!!draft}
        title="Filter put-away queue"
        sub="Filter by receipt, batch and storage class."
        primary="Apply filters"
        onPrimary={() => {
          if (draft) setApplied(draft);
          setDraft(null);
        }}
        onClose={() => setDraft(null)}
        error={opts.status === 'error' ? `Receipt dates unavailable: ${opts.error?.message ?? 'failed to load'}` : undefined}>
        {draft ? (
          <>
            <FlowField label="Storage class">
              <select value={draft.storage} onChange={e => setDraft({...draft, storage: e.target.value})} aria-label="Storage class" onBlur={keepFocus} className={fieldCls}>
                <option value="">All storage classes</option>
                {choices.storage.map(s => (
                  <option key={s} value={s}>
                    {label(o?.storageLabels, s)}
                  </option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Status">
              <select value={draft.status} onChange={e => setDraft({...draft, status: e.target.value})} aria-label="Status" onBlur={keepFocus} className={fieldCls}>
                <option value="">All statuses</option>
                {choices.status.map(s => (
                  <option key={s} value={s}>
                    {label(o?.statusLabels, s)}
                  </option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Receipt date">
              <select value={draft.date} onChange={e => setDraft({...draft, date: e.target.value})} aria-label="Receipt date" onBlur={keepFocus} className={fieldCls}>
                <option value="">All receipt dates</option>
                {choices.date.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={!!assign}
        title={reassign ? 'Reassign put-away task' : 'Assign put-away task'}
        sub={reassign ? 'Select an available operator and retain the existing task audit trail.' : 'Select the operator responsible for storage.'}
        primary={reassign ? 'Reassign task' : 'Assign task'}
        onPrimary={submitAssign}
        onClose={() => setAssign(null)}
        busy={assign?.busy}
        error={assign?.err}>
        {assign ? (
          <>
            <FlowField label="Task">{`${assign.task.id} · ${assign.task.batch}`}</FlowField>
            <FlowField label={reassign ? 'New assignee' : 'Assignee'}>
              <select value={assign.assignee} onChange={e => setAssign({...assign, assignee: e.target.value, err: ''})} aria-label="Assignee" onBlur={keepFocus} className={fieldCls}>
                <option value="">Select operator</option>
                {(o?.operators ?? []).map(n => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Priority">
              <select value={assign.priority} onChange={e => setAssign({...assign, priority: e.target.value, err: ''})} aria-label="Priority" onBlur={keepFocus} className={fieldCls}>
                <option value="">Select priority</option>
                {(o?.priorities ?? []).map(p => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      <Modal open={!!wizard} onClose={() => setWizard(null)} label="Put-away" className="max-w-[1010px]" dismissable={!locked}>
        {wizard ? (
          <PutawayWizard
            key={wizard.id}
            task={wizard}
            options={o}
            onLock={setLocked}
            onClose={() => {
              setWizard(null);
              res.retry();
            }}
            onDone={r => {
              setWizard(null);
              setResult(r);
              toast.success('Quality release approved', `${r.released ?? r.task.qty} ${r.task.unit} available in ${r.bin.code}`);
              res.retry();
            }}
          />
        ) : null}
      </Modal>

      <Modal open={!!result} onClose={() => setResult(null)} label="Stock available" className="max-w-[710px]">
        {result ? (
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.6rem] font-semibold tracking-tight">Stock available</h2>
                <p className="text-[0.9rem] text-ink-2">Quality released. Inventory can now be allocated to orders.</p>
              </div>
              {close(() => setResult(null))}
            </div>
            <div className="mt-5 space-y-4">
              {[
                ['Released quantity', `${result.released ?? result.task.qty} ${result.task.unit}`],
                ['Destination', result.bin.code],
                ['Total available in bin', `${result.availableInBin} ${result.task.unit}`],
                ['Audit', result.audit],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="mb-1.5 text-[0.88rem] font-semibold">{k}</p>
                  <p className={ro}>{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex justify-between gap-3">
              <Button variant="outline" className="min-w-[140px]" onClick={() => setResult(null)}>
                Cancel
              </Button>
              <Button className="min-w-[230px]" onClick={() => router.push('/storage')}>
                View storage grid
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
