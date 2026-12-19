'use client';
import Link from 'next/link';
import {useEffect, useMemo, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, CalendarClock, CalendarDays, Camera, CircleAlert, CircleCheck, ClipboardList, Clock3, CloudUpload, FileCheck2, Info, MapPin, Minus, Plus, QrCode, TriangleAlert, Truck, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState, ComingSoon, Skeleton} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {Stepper} from '@/components/ui/Stepper';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {BLOCKER_LABEL, fmtDateTime, isEditable, receivingCore, toLineInput, type ConfirmResult, type LineInput, type ReceivingDetail, type ReceivingSummary} from '@/repositories/receiving-core.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';
import {ItemIcon} from './RecvParts';

const STEPS = ['Challan', 'Verify Item', 'Review'] as const;
const MAX_REMARKS = 250;
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

type ItemErr = {batch?: string; mfg?: string; exp?: string};
type Item = {lineNo: number; sku: string; name: string; expected: number | null; counted: number; batch: string; mfg: string; exp: string};

const itemsOf = (d: ReceivingDetail): Item[] =>
  d.lines.map(l => ({
    lineNo: l.lineNo,
    sku: l.sku ?? l.variantId.slice(0, 8),
    name: l.name ?? 'Unnamed product',
    expected: l.expectedQty,
    // Pre-fill the expected quantity so the operator only confirms (a saved count wins).
    counted: l.countedQty > 0 ? l.countedQty : (l.expectedQty ?? 0),
    batch: l.batchNo ?? '',
    mfg: l.mfgDate ?? '',
    exp: l.expiryDate ?? '',
  }));

/** Start / continue a receiving: challan (PUT challan) → count (PUT lines) → review (GET summary) → confirm (POST confirm = CN). */
export function ReceivingWizard({receivingId, onClose, onDone}: {receivingId: string; onClose: () => void; onDone: (r: ConfirmResult) => void}) {
  const can = useCan();
  const res = useLoad(signal => receivingCore.get(receivingId, {signal}), [receivingId]);
  const [detail, setDetail] = useState<ReceivingDetail | null>(null);
  const [summary, setSummary] = useState<ReceivingSummary | null>(null);
  const [step, setStep] = useState(0);
  const [challanNo, setChallanNo] = useState('');
  const [challanDate, setChallanDate] = useState(today);
  const [items, setItems] = useState<Item[]>([]);
  const [damaged, setDamaged] = useState(0);
  const [remarks, setRemarks] = useState('');
  const [errs, setErrs] = useState<Record<number, ItemErr>>({});
  const [remarksErr, setRemarksErr] = useState('');
  const w = useWrite();

  useEffect(() => {
    const d = res.data;
    if (!d) return;
    setDetail(d);
    setItems(itemsOf(d));
    setDamaged(d.lines.reduce((t, l) => t + l.damagedQty, 0));
    setChallanNo(d.challan.no ?? '');
    if (d.challan.date) setChallanDate(d.challan.date);
    setRemarks(d.lines.find(l => l.remarks)?.remarks ?? '');
    // Resume where the receiving is: challan captured → count; counted (REVIEW) → review.
    if (d.status === 'REVIEW') {
      setStep(2);
      receivingCore.summary(d.id).then(setSummary, () => setSummary(null));
    } else if (d.challan.no) setStep(1);
  }, [res.data]);

  const totals = useMemo(() => ({expected: items.reduce((t, i) => t + (i.expected ?? 0), 0), received: items.reduce((t, i) => t + i.counted, 0)}), [items]);
  const v = useMemo(
    () => ({
      shortage: items.reduce((t, i) => t + (i.expected === null ? 0 : Math.max(0, i.expected - i.counted)), 0),
      excess: items.reduce((t, i) => t + (i.expected === null ? 0 : Math.max(0, i.counted - i.expected)), 0),
      damaged,
    }),
    [items, damaged],
  );
  const hasVariance = v.shortage + v.excess + v.damaged > 0;
  // Damaged units come off the first lines that hold them; the rest is accepted.
  const perLineDamage = useMemo(() => {
    let left = damaged;
    return items.map(i => {
      const off = Math.min(left, i.counted);
      left -= off;
      return off;
    });
  }, [items, damaged]);

  const writable = can('inventory.receive');
  const editable = !!detail && isEditable(detail.status);
  const blindPending = !!detail && detail.mode === 'BLIND' && detail.lines.some(l => l.expectedQty === null);

  const setItem = (k: number, patch: Partial<Item>) => {
    setItems(list => list.map((x, j) => (j === k ? {...x, ...patch} : x)));
    const key = items[k]?.lineNo;
    if (key !== undefined && errs[key]) setErrs(e => ({...e, [key]: {}}));
  };

  const validateItems = () => {
    const e: Record<number, ItemErr> = {};
    for (const i of items) {
      const x: ItemErr = {};
      if (i.counted > 0 && !i.batch.trim()) x.batch = 'Required';
      if (i.mfg && i.mfg > today) x.mfg = 'In the future';
      if (i.exp && i.mfg && i.exp <= i.mfg) x.exp = 'Before MFG';
      else if (i.exp && i.exp <= today) x.exp = 'Expired';
      if (Object.keys(x).length) e[i.lineNo] = x;
    }
    setErrs(e);
    let rErr = '';
    if (!items.some(i => i.counted > 0)) rErr = 'Count at least one line.';
    else if (damaged > totals.received) rErr = 'Damaged cannot exceed received quantity.';
    else if (hasVariance && remarks.trim().length < 10) rErr = 'Explain the variance (at least 10 characters).';
    setRemarksErr(rErr);
    const ok = !Object.keys(e).length && !rErr;
    if (!ok) toast.error('Check the highlighted fields', Object.keys(e).length ? 'Every counted line needs a batch; dates must be valid.' : rErr);
    return ok;
  };

  const saveChallan = async () => {
    if (!detail) return;
    const no = challanNo.trim();
    if (!no) return toast.error('Challan required', 'Scan or type the challan number first.');
    if (!challanDate || challanDate > today) return toast.error('Check the challan date', 'It cannot be in the future.');
    if (no.toUpperCase() === (detail.challan.no ?? '') && challanDate === detail.challan.date) return setStep(1);
    const d = await w.run(key => receivingCore.challan(detail.id, {challanNo: no, challanDate}, key), {success: 'Challan captured', reload: res.retry});
    if (d) {
      setDetail(d);
      setStep(1);
    }
  };

  const saveCount = async () => {
    if (!detail || !validateItems()) return;
    const note = remarks.trim() || null;
    const lines: LineInput[] = items.map((i, k) => {
      const l = detail.lines.find(x => x.lineNo === i.lineNo)!;
      const varied = (i.expected !== null && i.counted !== i.expected) || perLineDamage[k]! > 0;
      return toLineInput(l, {
        countedQty: i.counted,
        damagedQty: perLineDamage[k] ?? 0,
        batchNo: i.batch.trim() || null,
        mfgDate: i.mfg || null,
        expiryDate: i.exp || null,
        remarks: varied || k === 0 ? note : l.remarks,
      });
    });
    const d = await w.run(key => receivingCore.putLines(detail.id, detail.version, lines, key), {success: 'Count saved', reload: res.retry});
    if (!d) return;
    setDetail(d);
    setItems(itemsOf(d));
    setStep(2);
    try {
      setSummary(await receivingCore.summary(d.id));
    } catch {
      setSummary(null);
    }
  };

  const confirm = async () => {
    if (!detail) return;
    const r = await w.run(key => receivingCore.confirm(detail.id, key), {reload: res.retry});
    if (r) onDone(r);
  };

  const next = () => (step === 0 ? saveChallan() : step === 1 ? saveCount() : undefined);
  const serverVar = (t: string) => detail?.variances.items.filter(x => x.type === t && x.status !== 'CANCELLED').reduce((s, x) => s + x.qty, 0) ?? 0;
  const label = detail ? `Receive ${detail.rcvNo}` : 'Receive';

  return (
    <Modal open onClose={onClose} label={label} className="flex max-w-[1000px] flex-col" dismissable={!w.busy}>
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="mx-auto w-full max-w-2xl min-w-0 flex-1">
          <Stepper steps={STEPS} step={step} onJump={i => i < step && setStep(i)} compact />
        </div>
        <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-ink">
          <X size={18} />
        </button>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {res.status === 'error' && !detail ? (
          <ApiErrorState error={res.error} onRetry={res.retry} />
        ) : !detail ? (
          <div className="space-y-3">
            <Skeleton className="h-16" />
            <Skeleton className="h-64" />
          </div>
        ) : (
          <>
            <div className="mb-4 grid gap-3 rounded-xl bg-surface-2 px-4 py-3 text-[0.82rem] sm:grid-cols-2 lg:grid-cols-4">
              <span className="min-w-0 break-words">
                <span className="text-[0.7rem] font-semibold tracking-wider text-ink-3 uppercase">Receiving:</span> <b className="rounded bg-surface px-1.5">{detail.rcvNo}</b>
              </span>
              <span className="min-w-0 break-words">
                <span className="text-[0.7rem] font-semibold tracking-wider text-ink-3 uppercase">PO Number:</span> <b className="rounded bg-blue-soft px-1.5 text-blue">{detail.poNo ?? '—'}</b>
              </span>
              <span className="min-w-0 break-words">
                <span className="text-[0.7rem] font-semibold tracking-wider text-ink-3 uppercase">Vendor:</span> <b>{detail.vendor?.name ?? '—'}</b>
              </span>
              <span className="inline-flex min-w-0 items-center gap-1.5 lg:justify-end">
                <Truck size={15} className="shrink-0 text-ink-3" /> <span className="truncate">{detail.gateEntry?.vehicleRegNo ?? 'No gate entry'}</span>
              </span>
            </div>
            {!editable && detail.status !== 'REVIEW' ? (
              <p className="mb-4 rounded-xl bg-amber-soft px-4 py-3 text-[0.86rem] text-[#b45309] dark:text-amber">
                This receiving is “{detail.statusLabel}”; the count can no longer change. <Link href={`/receiving/${detail.id}`} className="font-semibold underline">Open the receipt</Link>
              </p>
            ) : null}
            {!writable ? <p className="mb-4 rounded-xl bg-muted px-4 py-3 text-[0.86rem] text-ink-2">Your role can view this receiving but not record the count (inventory.receive).</p> : null}

            {step === 0 ? (
              <div key="s0" className="rise">
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <h2 className="min-w-0 flex-1 text-[1.35rem] font-semibold tracking-tight">Challan Scan / Entry</h2>
                  <span className="rounded-md bg-blue-soft px-2 py-1 text-[0.7rem] font-semibold tracking-wider text-ink-2 uppercase">{detail.gateEntry ? 'Inbound gate receiving' : 'Manual receiving'}</span>
                </div>
                <div className="grid items-stretch gap-4 rounded-2xl border border-line p-4 md:grid-cols-[1fr_auto_1fr] md:p-6">
                  <div className={cn('flex min-w-0 flex-col items-center rounded-2xl p-5 text-center transition sm:p-6', challanNo.trim() ? 'bg-green-soft' : 'bg-surface-2')}>
                    <span className="grid size-16 place-items-center rounded-2xl bg-blue-soft text-blue">
                      <QrCode size={32} />
                    </span>
                    <p className="mt-3 text-[1.05rem] font-semibold">Scan Challan QR</p>
                    <p className="mt-1 text-[0.86rem] text-ink-2">Scan the printed challan with the handheld scanner, or type the challan number.</p>
                    <div className="mt-4 grid w-full max-w-xs gap-2 text-left">
                      <label className="text-[0.76rem] font-semibold text-ink-2" htmlFor="challan-no">
                        Challan number *
                      </label>
                      <input id="challan-no" autoFocus value={challanNo} onChange={e => setChallanNo(e.target.value.slice(0, 40))} disabled={!editable || !writable} placeholder="e.g. DC-1182" className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface px-3 font-semibold uppercase outline-none focus:border-brand" />
                      <label className="text-[0.76rem] font-semibold text-ink-2" htmlFor="challan-date">
                        Challan date *
                      </label>
                      <input id="challan-date" type="date" value={challanDate} max={today} onChange={e => setChallanDate(e.target.value)} disabled={!editable || !writable} className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface px-3 outline-none focus:border-brand" />
                    </div>
                  </div>
                  <div className="flex items-center justify-center md:flex-col">
                    <span className="h-px flex-1 bg-line md:h-auto md:w-px" />
                    <span className="mx-3 grid size-8 place-items-center rounded-full border border-line bg-surface text-[0.66rem] font-bold text-ink-3 md:my-3">OR</span>
                    <span className="h-px flex-1 bg-line md:h-auto md:w-px" />
                  </div>
                  <div className="flex min-w-0 flex-col items-center rounded-2xl bg-surface-2 p-5 text-center sm:p-6">
                    <span className="grid size-16 place-items-center rounded-2xl bg-muted text-ink-2">
                      <CloudUpload size={32} />
                    </span>
                    <p className="mt-3 text-[1.05rem] font-semibold">Challan copy</p>
                    <p className="mt-1 text-[0.86rem] text-ink-2">{detail.gateEntry ? 'The challan photo or PDF is kept with the gate documents of this vehicle.' : 'This receiving has no gate entry, so no challan copy is attached. Type the number instead.'}</p>
                    {detail.gateEntry ? (
                      <Link href={`/gate/documents?entry=${encodeURIComponent(detail.gateEntry.id)}`} className="mt-4 inline-flex h-11 items-center rounded-xl border border-line bg-surface px-5 text-[0.88rem] font-semibold shadow-card hover:border-brand hover:text-brand">
                        Open gate documents
                      </Link>
                    ) : null}
                  </div>
                </div>
                {detail.challan.no ? (
                  <p className="rise mt-4 flex flex-wrap items-center justify-center gap-2 text-center text-[0.9rem] font-medium text-green">
                    <CircleCheck size={17} /> Challan <b>{detail.challan.no}</b> captured{detail.challan.date ? ` · ${detail.challan.date}` : ''}
                  </p>
                ) : null}
              </div>
            ) : null}

            {step === 1 ? (
              <div key="s1" className="rise space-y-5">
                <div className="min-w-0">
                  <h2 className="text-[1.35rem] font-semibold tracking-tight">Verify Received Products</h2>
                  <p className="text-[0.86rem] text-ink-2">Enter delivered quantities, batch codes and shelf-life dates. The server raises SHORT / EXCESS / DAMAGED variances.</p>
                </div>
                {blindPending ? (
                  <p className="rounded-xl bg-amber-soft px-4 py-3 text-[0.86rem] text-[#b45309] dark:text-amber">
                    This is a blind count: submit the scans first. <Link href={`/receiving/blind?id=${detail.id}`} className="font-semibold underline">Open blind count</Link>
                  </p>
                ) : null}
                {!items.length ? (
                  <p className="rounded-xl bg-surface-2 px-4 py-6 text-center text-[0.9rem] text-ink-2">
                    This receiving has no expected lines. Use the <Link href={`/receiving/workspace?id=${detail.id}`} className="font-semibold text-brand underline">receiving workspace</Link> to count it.
                  </p>
                ) : (
                  <div className="thin-scroll overflow-x-auto">
                    <table className="w-full min-w-[860px] text-left text-[0.88rem]">
                      <thead className="bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
                        <tr>
                          <th className="px-3 py-4">#</th>
                          <th className="px-3 py-4">SKU / Product</th>
                          <th className="px-3 py-4 text-center">Expected Qty</th>
                          <th className="px-3 py-4 text-center">
                            Received Qty <span className="text-brand">*</span>
                          </th>
                          <th className="px-3 py-4">
                            Batch No. <span className="text-brand">*</span>
                          </th>
                          <th className="px-3 py-4">Mfg. Date</th>
                          <th className="px-3 py-4">Exp. Date</th>
                          <th className="px-3 py-4 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {items.map((it, k) => {
                          const e = errs[it.lineNo] ?? {};
                          const ok = !Object.keys(e).length && it.batch && it.counted === it.expected;
                          const off = !editable || !writable;
                          return (
                            <tr key={it.lineNo}>
                              <td className="px-3 py-4 text-ink-3">{k + 1}</td>
                              <td className="max-w-[240px] px-3 py-4">
                                <span className="flex min-w-0 items-center gap-3">
                                  <ItemIcon name="package" />
                                  <span className="min-w-0">
                                    <span className="block truncate text-[1rem] font-semibold" title={it.sku}>
                                      {it.sku}
                                    </span>
                                    <span className="block truncate text-[0.8rem] text-ink-2" title={it.name}>
                                      {it.name}
                                    </span>
                                  </span>
                                </span>
                              </td>
                              <td className="px-3 py-4 text-center font-semibold">{it.expected === null ? '—' : fmt(it.expected)}</td>
                              <td className="px-3 py-4 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  value={it.counted}
                                  disabled={off}
                                  onChange={ev => setItem(k, {counted: Math.max(0, Math.floor(Number(ev.target.value) || 0))})}
                                  aria-label={`${it.sku} received quantity`}
                                  className={cn('h-10 w-24 rounded-lg border bg-surface text-center font-semibold outline-none focus:border-brand', it.expected !== null && it.counted !== it.expected ? 'border-amber text-[#b45309] dark:text-amber' : 'border-line')}
                                />
                              </td>
                              <td className="px-3 py-4">
                                <input
                                  value={it.batch}
                                  disabled={off}
                                  onChange={ev => setItem(k, {batch: ev.target.value.toUpperCase().slice(0, 40)})}
                                  aria-label={`${it.sku} batch number`}
                                  placeholder="Batch"
                                  className={cn('h-10 w-28 rounded-lg border bg-surface px-2 font-semibold outline-none focus:border-brand', e.batch ? 'border-red' : 'border-line')}
                                />
                              </td>
                              <td className="px-3 py-4">
                                <label className={cn('flex h-10 w-36 items-center gap-1.5 rounded-lg border bg-surface-2 px-2', e.mfg ? 'border-red' : 'border-transparent')}>
                                  <CalendarDays size={15} className="shrink-0 text-ink-3" />
                                  <input type="date" value={it.mfg} max={today} disabled={off} onChange={ev => setItem(k, {mfg: ev.target.value})} aria-label={`${it.sku} manufacturing date`} className="min-w-0 flex-1 bg-transparent text-[0.82rem] outline-none" />
                                </label>
                                {e.mfg ? <span className="text-[0.72rem] text-red">{e.mfg}</span> : null}
                              </td>
                              <td className="px-3 py-4">
                                <label className={cn('flex h-10 w-36 items-center gap-1.5 rounded-lg border bg-surface-2 px-2', e.exp ? 'border-red' : 'border-transparent')}>
                                  <CalendarClock size={15} className="shrink-0 text-ink-3" />
                                  <input type="date" value={it.exp} min={today} disabled={off} onChange={ev => setItem(k, {exp: ev.target.value})} aria-label={`${it.sku} expiry date`} className="min-w-0 flex-1 bg-transparent text-[0.82rem] outline-none" />
                                </label>
                                {e.exp ? <span className="text-[0.72rem] text-red">{e.exp}</span> : null}
                              </td>
                              <td className="px-3 py-4 text-center">
                                {Object.keys(e).length ? (
                                  <CircleAlert size={21} className="mx-auto text-red" aria-label="Missing details" />
                                ) : ok ? (
                                  <CircleCheck size={21} className="mx-auto text-green" aria-label="Verified" />
                                ) : (
                                  <TriangleAlert size={20} className="mx-auto text-amber" aria-label="Quantity differs" />
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-blue-soft/70 px-4 py-3 text-[0.86rem]">
                  <Info size={18} className="shrink-0 text-blue" />
                  <p className="min-w-0 flex-[1_1_220px] text-ink-2">
                    A <b className="text-ink">Received Qty</b> different from <b className="text-ink">Expected Qty</b> raises a variance for approval.
                  </p>
                  <p className="min-w-0">
                    Expected: <b>{fmt(totals.expected)}</b> <span className="mx-1" /> Received: <b className={cn(totals.received !== totals.expected && 'text-amber')}>{fmt(totals.received)}</b>
                  </p>
                </div>

                <section>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <FileCheck2 size={17} className="text-brand" />
                    <h3 className="min-w-0 flex-1 font-semibold">Variance If Any</h3>
                    <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', hasVariance ? 'bg-red-soft text-red' : 'bg-green-soft text-green')}>{hasVariance ? 'Variance Detected' : 'No Variance'}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="min-w-0 rounded-xl bg-red-soft p-4 text-center">
                      <p className="text-[0.74rem] font-bold tracking-wider text-red uppercase">Shortage</p>
                      <p className="text-[2rem] leading-tight font-bold text-red">{fmt(v.shortage)}</p>
                      <p className="text-[0.8rem] text-red">units</p>
                    </div>
                    <div className="min-w-0 rounded-xl bg-blue-soft p-4 text-center">
                      <p className="text-[0.74rem] font-bold tracking-wider text-blue uppercase">Excess</p>
                      <p className="text-[2rem] leading-tight font-bold text-blue">{fmt(v.excess)}</p>
                      <p className="text-[0.8rem] text-blue">units</p>
                    </div>
                    <div className="min-w-0 rounded-xl bg-orange-soft p-4 text-center">
                      <p className="text-[0.74rem] font-bold tracking-wider text-[#c2410c] uppercase dark:text-orange">Damaged</p>
                      <div className="flex items-center justify-center gap-3">
                        <button onClick={() => setDamaged(d => Math.max(0, d - 1))} disabled={!editable || !writable} aria-label="Fewer damaged" className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-[#c2410c] shadow-card">
                          <Minus size={15} />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={damaged}
                          disabled={!editable || !writable}
                          onChange={e => setDamaged(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                          aria-label="Damaged units"
                          className="w-20 min-w-0 bg-transparent text-center text-[2rem] leading-tight font-bold text-[#c2410c] outline-none dark:text-orange"
                        />
                        <button onClick={() => setDamaged(d => d + 1)} disabled={!editable || !writable} aria-label="More damaged" className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-[#c2410c] shadow-card">
                          <Plus size={15} />
                        </button>
                      </div>
                      <p className="text-[0.8rem] text-[#c2410c] dark:text-orange">units</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-start gap-3 rounded-xl bg-blue-soft/70 px-4 py-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue text-white">
                      <Info size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.9rem] font-semibold">Custody on confirmation</span>
                      <span className="text-[0.84rem] text-ink-2">Accepted units go to QC hold (stock is posted at the GRN). Damaged units go to quarantine.</span>
                    </span>
                  </div>
                </section>

                <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
                  <section>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Camera size={17} className="text-brand" />
                      <h3 className="min-w-0 flex-1 font-semibold">Upload Photos (Damage / Other)</h3>
                    </div>
                    <div className="flex min-h-[140px] flex-col items-center justify-center rounded-xl bg-blue-soft/50 p-4 text-center">
                      <span className="grid size-10 place-items-center rounded-full bg-orange-soft text-brand">
                        <CloudUpload size={19} />
                      </span>
                      <p className="mt-2 text-[0.86rem] text-ink-2">Photo evidence on count lines is not connected yet; describe the damage in the remarks.</p>
                      <ComingSoon className="mt-2" />
                    </div>
                  </section>
                  <section>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="font-semibold">Remarks / Inspection Notes</h3>
                      <span className={cn('text-[0.78rem]', hasVariance ? 'font-semibold text-red' : 'text-ink-3')}>{hasVariance ? 'Required' : 'Optional'}</span>
                    </div>
                    <div className={cn('relative rounded-xl border bg-blue-soft/50', remarksErr ? 'border-red' : 'border-transparent')}>
                      <textarea
                        value={remarks}
                        disabled={!editable || !writable}
                        onChange={e => (setRemarks(e.target.value.slice(0, MAX_REMARKS)), setRemarksErr(''))}
                        rows={5}
                        placeholder="e.g. 20 qty short, 5 qty damaged (packaging torn)."
                        aria-label="Remarks"
                        className="w-full resize-none bg-transparent p-3 pb-7 text-[0.9rem] outline-none"
                      />
                      <span className="absolute right-3 bottom-2 text-[0.74rem] text-ink-3">
                        {remarks.length} / {MAX_REMARKS} chars
                      </span>
                    </div>
                    {remarksErr ? <p className="mt-1 text-[0.78rem] font-medium text-red">{remarksErr}</p> : null}
                  </section>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div key="s2" className="rise space-y-5">
                <div className="min-w-0">
                  <h2 className="text-[1.35rem] font-semibold tracking-tight">Receipt Summary</h2>
                  <p className="text-[0.86rem] text-ink-2">Review the saved count before the consignment note (CN) is generated.</p>
                </div>
                {summary?.blockers.length ? (
                  <ul className="space-y-1 rounded-xl bg-red-soft px-4 py-3 text-[0.86rem] text-red">
                    {summary.blockers.map(b => (
                      <li key={b} className="flex items-center gap-2">
                        <CircleAlert size={15} className="shrink-0" /> {BLOCKER_LABEL[b] ?? b}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr] lg:items-start [&>*]:min-w-0">
                  <section className="rounded-2xl border border-line p-3 shadow-card sm:p-4">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <ClipboardList size={17} className="text-brand" />
                      <h3 className="min-w-0 flex-1 font-semibold">Consignment Products</h3>
                      <span className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.74rem] font-semibold text-ink-2">{detail.lines.length} SKUs Listed</span>
                    </div>
                    <div className="thin-scroll overflow-x-auto">
                      <table className="w-full min-w-[420px] text-[0.88rem]">
                        <thead className="bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
                          <tr>
                            <th className="px-3 py-3 text-left">SKU / Product</th>
                            <th className="px-3 py-3 text-right">Expected Qty</th>
                            <th className="px-3 py-3 text-right">Received Qty</th>
                            <th className="px-3 py-3 text-right">Accepted Qty</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {detail.lines.map(l => (
                            <tr key={l.lineNo}>
                              <td className="max-w-[220px] px-3 py-3.5">
                                <b className="block truncate" title={l.sku ?? undefined}>
                                  {l.sku ?? '—'}
                                </b>
                                <span className="block truncate text-[0.8rem] text-ink-2" title={l.name ?? undefined}>
                                  {l.name ?? '—'}
                                  {l.batchNo ? ` · ${l.batchNo}` : ''}
                                </span>
                              </td>
                              <td className="px-3 py-3.5 text-right">{l.expectedQty === null ? '—' : fmt(l.expectedQty)}</td>
                              <td className={cn('px-3 py-3.5 text-right font-semibold', l.expectedQty !== null && l.countedQty !== l.expectedQty && 'text-red')}>{fmt(l.countedQty)}</td>
                              <td className="px-3 py-3.5 text-right font-semibold">{fmt(l.acceptedQty)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-blue-soft/60 font-semibold">
                          <tr>
                            <td className="px-3 py-3">Consignment Totals</td>
                            <td className="px-3 py-3 text-right">{summary ? fmt(summary.expectedUnits) : '—'}</td>
                            <td className="px-3 py-3 text-right">{summary ? fmt(summary.countedUnits) : '—'}</td>
                            <td className="px-3 py-3 text-right text-[#c2410c] dark:text-orange">{summary ? fmt(summary.accepted.units) : '—'}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                    <p className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-blue-soft/50 px-3 py-2 text-[0.8rem] text-ink-2">
                      <QrCode size={15} className="shrink-0 text-blue" />
                      <span className="min-w-0 flex-1">Challan {detail.challan.no ?? '—'} · {summary ? `${summary.cnsToCreate} CN${summary.cnsToCreate === 1 ? '' : 's'} will be created` : 'Loading summary…'}</span>
                    </p>
                  </section>

                  <section className="rounded-2xl border border-line p-3 shadow-card sm:p-4">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <FileCheck2 size={17} className="text-brand" />
                      <h3 className="min-w-0 flex-1 font-semibold">Variance Summary</h3>
                      <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', detail.variances.items.length ? 'bg-red-soft text-red' : 'bg-green-soft text-green')}>{detail.variances.items.length ? 'Variance Detected' : 'No Variance'}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['Shortage', serverVar('SHORT'), 'bg-red-soft text-red'],
                          ['Excess', serverVar('EXCESS') + serverVar('UNPLANNED'), 'bg-blue-soft text-blue'],
                          ['Damaged', serverVar('DAMAGED'), 'bg-orange-soft text-[#c2410c] dark:text-orange'],
                        ] as const
                      ).map(([k, n, c]) => (
                        <div key={k} className={cn('min-w-0 rounded-xl p-2 text-center sm:p-3', c)}>
                          <p className="truncate text-[0.68rem] font-bold tracking-wider uppercase sm:text-[0.72rem]">{k}</p>
                          <p className="text-[clamp(1.3rem,4vw,1.9rem)] leading-tight font-bold">{fmt(n)}</p>
                          <p className="text-[0.78rem]">units</p>
                        </div>
                      ))}
                    </div>
                    {detail.variances.items.length ? (
                      <ul className="mt-3 space-y-1 text-[0.8rem] text-ink-2">
                        {detail.variances.items.map(x => (
                          <li key={x.id} className="flex min-w-0 justify-between gap-2">
                            <span className="truncate">
                              {x.varNo} · {x.typeLabel}
                            </span>
                            <b className="shrink-0">{fmt(x.qty)}</b>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <p className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-blue-soft/50 px-3 py-2 text-[0.84rem]">
                      <MapPin size={15} className="shrink-0 text-red" />
                      <span className="min-w-0 flex-1">Damaged units:</span>
                      <b className="min-w-0 rounded-md bg-blue-soft px-2 py-0.5 text-[0.8rem] break-words">{summary ? `${summary.damaged.destination} (${fmt(summary.damaged.units)})` : '—'}</b>
                    </p>
                  </section>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-4 sm:px-6">
        {step === 0 ? (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-[0.82rem]">
            <span className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium', detail?.challan.no ? 'bg-green-soft text-green' : 'bg-muted text-ink-2')}>
              <CircleCheck size={14} /> {detail?.challan.no ? 'Challan captured' : 'Challan not captured yet'}
            </span>
            {detail ? (
              <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-2">
                <Clock3 size={14} className="shrink-0" /> <span className="truncate">Created {fmtDateTime(detail.createdAt)}</span>
              </span>
            ) : null}
          </div>
        ) : (
          <Button variant="soft" className="!bg-blue-soft !text-ink" onClick={() => setStep(step - 1)} disabled={w.busy}>
            <ArrowLeft size={16} /> Back
          </Button>
        )}
        <span className="flex-1" />
        {step < 2 ? (
          <Button size="lg" onClick={next} loading={w.busy} disabled={!detail || !writable || !editable || (step === 1 && (blindPending || !items.length))}>
            {step === 0 ? 'Save & Next' : 'Save Count'} <ArrowRight size={17} />
          </Button>
        ) : (
          <Button size="lg" onClick={confirm} loading={w.busy} disabled={!detail || !writable || detail.status !== 'REVIEW' || !!summary?.blockers.length}>
            <Check size={18} strokeWidth={2.6} /> Confirm Receipt
          </Button>
        )}
      </div>
    </Modal>
  );
}
