'use client';
import Image from 'next/image';
import {useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';
import {AlertTriangle, Box, Calendar, Camera, Check, CheckCircle2, ChevronDown, CircleCheck, CircleDollarSign, CircleX, ClipboardCheck, Clock, Download, FileSpreadsheet, FileText, Maximize2, MapPin, PenLine, Phone, Plus, RotateCcw, ShieldCheck, Star, Truck, User, X} from 'lucide-react';
import {DHeader, DR, FlowStepper} from '@/components/dispatch/DispatchKit';
import {Modal} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, inr, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {dispatchExecRepository as repo, type PodData} from '@/repositories/dispatch-exec.repository';

export default function PodPage() {
  const {status, data, error, retry} = useResource(repo.pod);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Pod data={data} />;
}

type Sig = 'sample' | 'drawn' | 'empty';

function Pod({data}: {data: PodData}) {
  const {info, record} = data;
  const totalUnits = data.items.reduce((s, i) => s + i.delivered, 0);

  // OTP (prefilled + verified, as in Figma)
  const [otp, setOtp] = useState<string[]>(['8', '4', '6', '2']);
  const [otpState, setOtpState] = useState<{verified: boolean; at?: string; error?: boolean; checking?: boolean}>({verified: true, at: info.otpVerifiedAt});
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [sig, setSig] = useState<Sig>('sample');
  const [photos, setPhotos] = useState<string[]>(data.photos);
  const [viewer, setViewer] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [checks, setChecks] = useState<boolean[]>(record.checks);
  const [issues, setIssues] = useState<string[]>(record.issues);
  const [note, setNote] = useState(record.issueNote);
  const [completed, setCompleted] = useState(record);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);

  const blobs = useRef<string[]>([]);
  useEffect(() => () => blobs.current.forEach(u => URL.revokeObjectURL(u)), []);

  const verify = async (code: string) => {
    setOtpState({verified: false, checking: true});
    try {
      const r = await repo.verifyOtp(code);
      if (r.verified) {
        setOtpState({verified: true, at: r.at});
        toast.success('OTP verified', `Receiver OTP confirmed at ${r.at}.`);
      } else {
        setOtpState({verified: false, error: true});
        toast.error('Invalid OTP', 'The code does not match the one sent to the receiver.');
      }
    } catch (e) {
      setOtpState({verified: false, error: true});
      toast.error('Could not verify OTP', (e as Error).message);
    }
  };
  const setDigits = (next: string[]) => {
    setOtp(next);
    if (next.every(d => d !== '')) void verify(next.join(''));
    else setOtpState({verified: false});
  };
  const onOtp = (i: number, e: ChangeEvent<HTMLInputElement>) => {
    const d = e.target.value.replace(/\D/g, '').slice(-1);
    const next = otp.map((c, j) => (j === i ? d : c));
    setDigits(next);
    if (d && i < 3) otpRefs.current[i + 1]?.focus();
  };
  const onOtpKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) otpRefs.current[i - 1]?.focus();
    if (e.key === 'ArrowLeft' && i > 0) otpRefs.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < 3) otpRefs.current[i + 1]?.focus();
  };
  const onOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4);
    if (!d) return;
    e.preventDefault();
    const next = [0, 1, 2, 3].map(i => d[i] ?? '');
    setDigits(next);
    otpRefs.current[Math.min(d.length, 3)]?.focus();
  };

  const addPhotos = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter(f => f.type.startsWith('image/'));
    e.target.value = '';
    if (!files.length) return;
    const urls = files.map(f => URL.createObjectURL(f));
    blobs.current.push(...urls);
    setPhotos(p => [...p, ...urls]);
    toast.success(`${files.length} photo${files.length > 1 ? 's' : ''} added`, 'Attached to the delivery proof.');
  };

  const ready = otpState.verified && sig !== 'empty' && checks.every(Boolean);

  const complete = async () => {
    const missing = !otpState.verified ? 'Verify the receiver OTP first.' : sig === 'empty' ? 'Capture the receiver e-signature.' : !checks.every(Boolean) ? 'Complete the Delivery Condition Checklist.' : null;
    if (missing) {
      toast.error('Cannot complete delivery', missing);
      return;
    }
    setBusy(true);
    try {
      const r = await repo.completePod({otpVerified: otpState.verified, signature: sig !== 'empty', checks, photos: photos.length, issues, issueNote: note});
      setCompleted(r);
      toast.success('Delivery completed', `${info.order} closed with POD at ${r.completedAt}.`);
    } catch (e) {
      toast.error('Cannot complete delivery', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    setMenu(false);
    const rows = [
      ['Order', info.order],
      ['Dispatch', info.dispatch],
      ['Route', info.route],
      ['Customer', info.receiver.customer],
      ['Received By', info.summary.receivedBy],
      ['Delivered At', info.summary.deliveredAt],
      ['OTP Verified', otpState.verified ? 'Yes' : 'No'],
      ['Photos', String(photos.length)],
      ['Issues', issues.join('; ') || 'None'],
      [],
      ['#', 'Item', 'SKU', 'Order Qty', 'Delivered Qty', 'Status'],
      ...data.items.map((it, i) => [String(i + 1), it.name, it.sku, String(it.ordered), String(it.delivered), 'Delivered']),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = `POD-${info.order}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Download started', a.download);
  };
  const printPdf = () => {
    setMenu(false);
    window.print();
  };

  return (
    <div className="space-y-5">
      <DHeader
        home={false}
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Proof of Delivery'}]}
        title="Proof of Delivery"
        subtitle={
          <>
            Step 6 of 6 • Capture, verify and close the
            <br className="hidden xl:block" /> delivery with final confirmation.
          </>
        }
        right={
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <FlowStepper active={5} />
          </div>
        }
      />

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<Truck size={16} />} title="Delivered Today" value={fmt(info.kpis.delivered.value)} unit="Orders" foot={<Up>{info.kpis.delivered.delta}</Up>} foot2="vs. yesterday" art={<Bars />} />
        <Kpi icon={<ShieldCheck size={16} />} title="POD Completed" value={fmt(info.kpis.pod.value)} unit="Orders" foot2={`${info.kpis.pod.rate}% completion rate`} art={<Ring pct={Math.round(info.kpis.pod.rate)} />} />
        <Kpi icon={<AlertTriangle size={16} />} title="Delivery Exceptions" value={fmt(info.kpis.exceptions.value)} unit="Orders" foot={<Up red>{info.kpis.exceptions.delta}</Up>} foot2="vs. yesterday" art={<Spark color="#ef4444" pts={[14, 12, 13, 11, 12, 9, 10, 6, 7, 2]} fill />} />
        <Kpi
          icon={<Star size={16} />}
          title="Customer Rating"
          value={String(info.kpis.rating.value)}
          unit="/ 5"
          foot2={
            <>
              From {fmt(info.kpis.rating.from)} delivery
              <br />
              ratings
            </>
          }
          art={<Spark color="#22c55e" pts={[12, 10, 10, 9, 10, 7, 6, 5, 6, 5]} dots />}
        />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_316px]">
        <div className="min-w-0 space-y-5">
          {/* Hero */}
          <Card className="flex flex-wrap items-center gap-5 p-4">
            <div className="relative h-[128px] w-full overflow-hidden rounded-xl sm:w-[226px]">
              <Image src={data.hero} alt="FarmX delivery truck at the customer location" fill sizes="226px" className="object-cover" priority />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green-soft px-2.5 py-1 text-[0.76rem] font-semibold text-[#128a5c]">
                <CircleCheck size={14} className="fill-green text-white" /> Delivered Successfully
              </span>
              <h2 className="mt-2 text-[1.45rem] font-bold">Order {info.order}</h2>
              <p className="mt-0.5 text-[0.84rem] text-ink-2">
                Dispatch: {info.dispatch} <span className="mx-1.5 text-line-strong">|</span> Route: {info.route}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Chip>
                  <Calendar size={14} className="text-ink-2" /> {info.date}
                </Chip>
                <Chip>
                  <MapPin size={14} className="fill-brand text-white" /> {info.city}
                </Chip>
                <span className="inline-flex items-center rounded-lg bg-orange-soft px-3 py-1.5 text-[0.82rem] font-semibold text-brand">{info.type}</span>
              </div>
            </div>
          </Card>

          <div className="grid items-start gap-5 md:grid-cols-2">
            <div className="min-w-0 space-y-5">
              <Card>
                <CardTitle icon={<User size={17} />}>Receiver Details</CardTitle>
                <div className="mt-3 space-y-0.5 text-[0.84rem]">
                  <KV k="Customer" v={info.receiver.customer} />
                  <KV k="Receiver (On-site)" v={info.receiver.name} />
                  <KV
                    k="Contact"
                    v={
                      <a href={`tel:${info.receiver.contact.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 hover:text-brand">
                        <Phone size={13} className="text-ink-2" /> {info.receiver.contact}
                      </a>
                    }
                  />
                  <KV
                    k="Address"
                    v={
                      <span className="inline-flex items-start gap-1.5">
                        <MapPin size={13} className="mt-0.5 shrink-0 text-ink-2" />
                        <span>{info.receiver.address}</span>
                      </span>
                    }
                  />
                </div>
              </Card>

              <Card>
                <div className="flex items-start gap-2">
                  <Camera size={17} className="mt-0.5 shrink-0" />
                  <h2 className="flex-1 text-[0.98rem] font-bold">
                    Photo Proof <span className="text-[0.84rem] font-normal text-ink-2">(Delivery &amp; Unloading)</span>
                  </h2>
                  <span className="rounded-md bg-muted px-2 py-1 text-[0.72rem] font-medium whitespace-nowrap text-ink-2">
                    {photos.length} Photo{photos.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {photos.map((p, i) => (
                    <button key={p} type="button" onClick={() => setViewer(i)} aria-label={`View photo ${i + 1}`} className="group relative aspect-square overflow-hidden rounded-lg border border-line">
                      <Image src={p} alt={`Delivery photo ${i + 1}`} fill sizes="80px" unoptimized={p.startsWith('blob:')} className="object-cover transition group-hover:scale-105" />
                      <span className="absolute right-1 bottom-1 grid size-4 place-items-center rounded bg-black/55 text-white">
                        <Maximize2 size={9} />
                      </span>
                    </button>
                  ))}
                  <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong text-[0.7rem] text-ink-2 hover:border-brand hover:text-brand">
                    <Plus size={14} /> Add More
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={addPhotos} />
                </div>
              </Card>
            </div>

            <div className="min-w-0 space-y-5">
              <Card>
                <CardTitle icon={<ShieldCheck size={17} />}>OTP Verification</CardTitle>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <div className="flex gap-2.5" role="group" aria-label="Receiver OTP">
                    {otp.map((d, i) => (
                      <input
                        key={i}
                        ref={el => {
                          otpRefs.current[i] = el;
                        }}
                        value={d}
                        onChange={e => onOtp(i, e)}
                        onKeyDown={e => onOtpKey(i, e)}
                        onPaste={onOtpPaste}
                        onFocus={e => e.target.select()}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={2}
                        aria-label={`OTP digit ${i + 1}`}
                        className={cn('size-9 rounded-lg border bg-surface text-center text-[1rem] font-bold outline-none focus:border-brand', otpState.error ? 'border-red text-red' : 'border-line-strong')}
                      />
                    ))}
                  </div>
                  <div className="ml-auto text-right">
                    {otpState.verified ? (
                      <>
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-soft px-2 py-0.5 text-[0.74rem] font-semibold text-[#128a5c]">
                          <CircleCheck size={13} className="fill-green text-white" /> Verified
                        </span>
                        <p className="mt-1 max-w-[110px] text-[0.68rem] text-ink-3">OTP verified at {otpState.at}</p>
                      </>
                    ) : otpState.checking ? (
                      <span className="text-[0.74rem] text-ink-2">Verifying…</span>
                    ) : otpState.error ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-soft px-2 py-0.5 text-[0.74rem] font-semibold text-red">
                        <CircleX size={13} /> Invalid OTP
                      </span>
                    ) : (
                      <span className="text-[0.72rem] text-ink-3">Enter 4-digit OTP</span>
                    )}
                  </div>
                </div>
              </Card>

              <Card>
                <div className="flex items-center gap-2">
                  <PenLine size={16} />
                  <h2 className="flex-1 text-[0.98rem] font-bold">
                    e-Signature <span className="text-[0.84rem] font-normal text-ink-2">(Receiver)</span>
                  </h2>
                  <button type="button" onClick={() => setSig('empty')} className="text-[0.82rem] text-ink-2 hover:text-brand">
                    Clear
                  </button>
                </div>
                <SignaturePad state={sig} onChange={setSig} name={info.receiver.name} />
                <p className={cn('mt-3 flex items-center justify-center gap-1.5 text-[0.84rem]', sig === 'empty' ? 'text-ink-3' : 'text-[#128a5c]')}>
                  {sig === 'empty' ? (
                    <>
                      <PenLine size={14} /> Ask the receiver to sign above
                    </>
                  ) : (
                    <>
                      <CircleCheck size={15} className="fill-green text-white" /> Signature captured
                    </>
                  )}
                </p>
              </Card>
            </div>
          </div>

          <div className="grid items-stretch gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <Card>
              <div className="flex flex-wrap items-center gap-2">
                <Box size={17} />
                <h2 className="flex-1 text-[0.98rem] font-bold">Delivered Items</h2>
                <span className="rounded-md bg-muted px-2.5 py-1 text-[0.72rem] text-ink-2">
                  {data.items.length} Items <span className="mx-1 text-line-strong">|</span> {fmt(totalUnits)} Units
                </span>
              </div>
              <div className="-mx-1 mt-3 overflow-x-auto px-1">
                <table className="w-full min-w-[380px] text-left text-[0.82rem]">
                  <thead className="text-[0.68rem] font-semibold tracking-wide text-ink-2 uppercase">
                    <tr className="border-b border-line">
                      <th className="py-2.5 pr-2 font-semibold">#</th>
                      <th className="py-2.5 font-semibold">Item / SKU</th>
                      <th className="py-2.5 text-right font-semibold">Order Qty</th>
                      <th className="py-2.5 text-right font-semibold">Delivered Qty</th>
                      <th className="py-2.5 text-right font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((it, i) => (
                      <tr key={it.sku} className="border-b border-line last:border-0">
                        <td className="py-3 pr-2 text-ink-2">{i + 1}</td>
                        <td className="py-3">
                          <span className="font-semibold">{it.name}</span> <span className="text-[0.68rem] text-ink-3">– SKU: {it.sku}</span>
                        </td>
                        <td className="py-3 text-right">{fmt(it.ordered)} Units</td>
                        <td className="py-3 text-right font-semibold">{fmt(it.delivered)} Units</td>
                        <td className="py-3 text-right">
                          <span className="inline-flex items-center gap-1 rounded-full bg-green-soft px-2 py-1 text-[0.68rem] font-semibold text-[#128a5c]">
                            <Check size={10} strokeWidth={3} /> Delivered
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <CardTitle icon={<ClipboardCheck size={17} />}>Delivery Condition Checklist</CardTitle>
              <div className="mt-3 space-y-3">
                {data.checkLabels.map((c, i) => (
                  <label key={c} className="flex cursor-pointer items-start gap-2.5 text-[0.84rem]">
                    <input type="checkbox" checked={checks[i]} onChange={e => setChecks(cs => cs.map((v, j) => (j === i ? e.target.checked : v)))} className="peer sr-only" />
                    <span className={cn('mt-0.5 grid size-4 shrink-0 place-items-center rounded border transition peer-focus-visible:ring-2 peer-focus-visible:ring-green', checks[i] ? 'border-green bg-green text-white' : 'border-line-strong bg-surface')}>{checks[i] ? <Check size={11} strokeWidth={3} /> : null}</span>
                    {c}
                  </label>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid items-stretch gap-5 md:grid-cols-2">
            <Card>
              <CardTitle icon={<CircleDollarSign size={17} />}>Payment / Settlement</CardTitle>
              <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-3">
                <Money k="Order Value" v={inr(info.payment.orderValue)} />
                <Money k="Paid Amount" v={inr(info.payment.paid)} />
                <Money k="Balance" v={inr(info.payment.orderValue - info.payment.paid)} />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-soft px-3 py-1.5 text-[0.82rem] font-semibold text-[#128a5c]">
                  <CircleCheck size={15} className="fill-green text-white" /> {info.payment.orderValue - info.payment.paid <= 0 ? 'Settled' : 'Pending'}
                </span>
              </div>
            </Card>

            <Card>
              <CardTitle icon={<AlertTriangle size={17} />} note="(If Any)">
                Issue Report
              </CardTitle>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {data.issueLabels.map(l => {
                  const on = issues.includes(l);
                  return (
                    <label key={l} title={l} className={cn('flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-[0.82rem]', on ? 'border-brand bg-orange-soft' : 'border-line')}>
                      <input type="checkbox" checked={on} onChange={() => setIssues(s => (on ? s.filter(x => x !== l) : [...s, l]))} className="peer sr-only" />
                      <span className={cn('grid size-4 shrink-0 place-items-center rounded border peer-focus-visible:ring-2 peer-focus-visible:ring-brand', on ? 'border-brand bg-brand text-white' : 'border-line-strong')}>{on ? <Check size={11} strokeWidth={3} /> : null}</span>
                      <span className="truncate">{l}</span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-3 rounded-lg border border-line px-3 pt-2 pb-1.5 focus-within:border-brand">
                <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 250))} maxLength={250} rows={2} placeholder="Add issue details, if any..." aria-label="Issue details" className="w-full resize-none bg-transparent text-[0.84rem] outline-none" />
                <p className={cn('text-right text-[0.68rem]', note.length >= 250 ? 'text-red' : 'text-ink-3')}>{note.length} / 250</p>
              </div>
            </Card>
          </div>
        </div>

        {/* Right column */}
        <div className="min-w-0 space-y-5">
          <Card>
            <CardTitle icon={<FileText size={17} />}>Delivery Completion Summary</CardTitle>
            <div className="mt-3 space-y-1 text-[0.84rem]">
              <SumRow icon={<Calendar size={14} />} k="Delivered At" v={info.summary.deliveredAt} />
              <SumRow icon={<User size={14} />} k="Received By" v={info.summary.receivedBy} />
              <SumRow
                icon={<CheckCircle2 size={14} />}
                k="Proof Status"
                v={
                  ready ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-green-soft px-2 py-0.5 text-[0.76rem] font-semibold text-[#128a5c]">
                      <Check size={11} strokeWidth={3} /> POD {completed.completed ? 'Closed' : 'Completed'}
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[0.76rem] font-semibold text-[#b4570d]">Pending</span>
                  )
                }
              />
              <SumRow
                icon={<Box size={14} />}
                k="Return Crates"
                v={
                  <>
                    {info.summary.crates} <span className="font-normal text-ink-2">(Reversed)</span>
                  </>
                }
              />
              <SumRow icon={<CircleX size={14} />} k="Rejected Items" v={info.summary.rejected} />
            </div>
          </Card>

          <Card>
            <CardTitle icon={<Clock size={17} />}>Delivery Timeline</CardTitle>
            <ol className="mt-4">
              {data.timeline.map((t, i) => (
                <li key={t.label} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < data.timeline.length - 1 ? <span className="absolute top-5 left-[9px] h-full w-0.5 bg-brand/30" /> : null}
                  <span className="relative grid size-5 shrink-0 place-items-center rounded-full bg-brand text-white">
                    <Check size={11} strokeWidth={3} />
                  </span>
                  <div>
                    <p className="text-[0.84rem] font-semibold">{t.label}</p>
                    <p className="text-[0.76rem] text-ink-2">{t.time}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <CardTitle icon={<FileText size={17} />}>Delivery Notes</CardTitle>
            <p className="mt-3 rounded-xl border border-line px-3 py-3 text-[0.82rem] leading-relaxed text-ink-2">{info.notes}</p>
          </Card>

          <button type="button" onClick={complete} disabled={busy || completed.completed} className={cn('flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[0.98rem] font-semibold text-white shadow-[0_10px_22px_-10px_#ff5a14] transition', completed.completed ? 'bg-green' : 'bg-brand hover:bg-brand-deep', !ready && !completed.completed && 'opacity-80')}>
            <CheckCircle2 size={18} /> {completed.completed ? `Delivery Completed · ${completed.completedAt}` : busy ? 'Completing…' : 'Complete Delivery'}
          </button>

          <div className="relative">
            <div className="flex h-11 overflow-hidden rounded-xl border border-line bg-surface shadow-card">
              <button type="button" onClick={printPdf} className="flex flex-1 items-center justify-center gap-2 text-[0.88rem] font-semibold hover:text-brand">
                <Download size={15} /> Download POD (PDF)
              </button>
              <button type="button" onClick={() => setMenu(m => !m)} aria-haspopup="menu" aria-expanded={menu} aria-label="More download options" className="grid w-11 place-items-center border-l border-line hover:text-brand">
                <ChevronDown size={16} className={cn('transition', menu && 'rotate-180')} />
              </button>
            </div>
            {menu ? (
              <>
                <button type="button" aria-label="Close menu" tabIndex={-1} className="fixed inset-0 z-10 cursor-default" onClick={() => setMenu(false)} />
                <div role="menu" className="absolute right-0 bottom-full z-20 mb-2 w-full rounded-xl border border-line bg-surface p-1.5 shadow-pop">
                  <button type="button" role="menuitem" onClick={printPdf} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[0.86rem] hover:bg-muted">
                    <FileText size={15} className="text-brand" /> Download PDF
                  </button>
                  <button type="button" role="menuitem" onClick={exportCsv} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[0.86rem] hover:bg-muted">
                    <FileSpreadsheet size={15} className="text-green" /> Export CSV
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <Modal open={viewer !== null} onClose={() => setViewer(null)} label="Photo proof" className="max-w-[720px]">
        {viewer !== null && photos[viewer] ? (
          <div>
            <div className="flex items-center gap-3 border-b border-line px-5 py-3">
              <p className="flex-1 font-bold">
                Photo {viewer + 1} of {photos.length}
              </p>
              <button type="button" onClick={() => setViewer(null)} aria-label="Close" className="rounded-lg p-1 text-ink-2 hover:bg-muted">
                <X size={18} />
              </button>
            </div>
            <div className="relative aspect-[4/3] bg-black">
              <Image src={photos[viewer]} alt={`Delivery photo ${viewer + 1}`} fill sizes="720px" unoptimized={photos[viewer].startsWith('blob:')} className="object-contain" />
            </div>
            <div className="flex justify-between gap-3 px-5 py-3">
              <button type="button" disabled={viewer === 0} onClick={() => setViewer(v => (v ?? 1) - 1)} className="rounded-lg border border-line px-4 py-2 text-[0.84rem] font-semibold disabled:opacity-40">
                Previous
              </button>
              <button type="button" disabled={viewer === photos.length - 1} onClick={() => setViewer(v => (v ?? 0) + 1)} className="rounded-lg border border-line px-4 py-2 text-[0.84rem] font-semibold disabled:opacity-40">
                Next
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

/** Pointer-drawn signature canvas. "sample" shows the captured Figma signature until cleared or drawn over. */
function SignaturePad({state, onChange, name}: {state: Sig; onChange: (s: Sig) => void; name: string}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const fit = () => {
    const c = canvas.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = getComputedStyle(c).color;
  };
  useEffect(() => {
    fit();
    const c = canvas.current;
    if (!c) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (state === 'empty') fit(); // resizing the backing store clears it
  }, [state]);

  const pos = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const [x, y] = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    if (state !== 'drawn') onChange('drawn');
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext('2d');
    if (!ctx) return;
    const [x, y] = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };
  const up = () => {
    drawing.current = false;
  };

  return (
    <div className="relative mt-4 h-[144px] rounded-xl border border-line bg-surface">
      {state === 'sample' ? (
        <svg viewBox="0 0 240 80" className="pointer-events-none absolute inset-0 m-auto h-[70px] w-[200px] text-ink" aria-label={`Signature of ${name}`} role="img">
          <text x="120" y="52" textAnchor="middle" fontSize="34" fontStyle="italic" fill="currentColor" style={{fontFamily: '"Segoe Script","Brush Script MT","Lucida Handwriting",cursive'}}>
            {name}
          </text>
        </svg>
      ) : state === 'empty' ? (
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-[0.8rem] text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <RotateCcw size={13} /> Sign here
          </span>
        </span>
      ) : null}
      <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Signature pad" className="absolute inset-0 size-full cursor-crosshair touch-none rounded-xl text-ink" />
    </div>
  );
}

const Card = ({children, className}: {children: ReactNode; className?: string}) => <section className={cn('min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5', className)}>{children}</section>;

const CardTitle = ({icon, children, note}: {icon: ReactNode; children: ReactNode; note?: string}) => (
  <h2 className="flex items-center gap-2 text-[0.98rem] font-bold">
    <span className="shrink-0">{icon}</span>
    <span>
      {children} {note ? <span className="text-[0.82rem] font-normal text-ink-2">{note}</span> : null}
    </span>
  </h2>
);

const KV = ({k, v}: {k: string; v: ReactNode}) => (
  <div className="flex items-start justify-between gap-4 py-2">
    <span className="shrink-0 text-ink-2">{k}</span>
    <span className="text-right font-semibold">{v}</span>
  </div>
);

const SumRow = ({icon, k, v}: {icon: ReactNode; k: string; v: ReactNode}) => (
  <div className="flex items-center gap-2 border-b border-line py-2.5 last:border-0">
    <span className="text-ink-3">{icon}</span>
    <span className="flex-1 text-ink-2">{k}</span>
    <span className="text-right font-semibold">{v}</span>
  </div>
);

const Money = ({k, v}: {k: string; v: string}) => (
  <div>
    <p className="text-[0.74rem] text-ink-2">{k}</p>
    <p className="mt-1 text-[1rem] font-bold whitespace-nowrap">{v}</p>
  </div>
);

const Chip = ({children}: {children: ReactNode}) => <span className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[0.82rem] font-medium">{children}</span>;

const Up = ({children, red}: {children: ReactNode; red?: boolean}) => <span className={cn('font-semibold', red ? 'text-red' : 'text-green')}>↑ {children}</span>;

function Kpi({icon, title, value, unit, foot, foot2, art}: {icon: ReactNode; title: string; value: string; unit: string; foot?: ReactNode; foot2: ReactNode; art: ReactNode}) {
  return (
    <Card className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="flex items-start gap-2 text-[0.86rem] font-semibold">
          <span className="mt-0.5 shrink-0">{icon}</span> {title}
        </p>
        <p className="mt-2 text-[1.7rem] leading-none font-bold">
          {value} <span className="text-[0.86rem] font-normal text-ink-2">{unit}</span>
        </p>
        <p className="mt-2 text-[0.74rem] text-ink-2">
          {foot} {foot2}
        </p>
      </div>
      <div className="shrink-0">{art}</div>
    </Card>
  );
}

const Bars = () => (
  <svg width="58" height="42" viewBox="0 0 58 42" aria-hidden>
    {[10, 16, 14, 22, 30, 40].map((h, i) => (
      <rect key={i} x={i * 10} y={42 - h} width="6" height={h} rx="2" fill="#ff5a14" opacity={0.35 + i * 0.13} />
    ))}
  </svg>
);

const Ring = ({pct}: {pct: number}) => {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" role="img" aria-label={`${pct}% completion`}>
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--track)" strokeWidth="5" />
      <circle cx="28" cy="28" r={r} fill="none" stroke="#ff5a14" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 28 28)" />
      <text x="28" y="32" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--ink)">
        {pct}%
      </text>
    </svg>
  );
};

function Spark({pts, color, fill, dots}: {pts: number[]; color: string; fill?: boolean; dots?: boolean}) {
  const W = 72;
  const H = 34;
  const max = Math.max(...pts);
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * (W - 4) + 2, (v / max) * (H - 6) + 3] as const);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      {fill ? <path d={`${d} L${W - 2},${H} L2,${H} Z`} fill={color} opacity="0.12" /> : null}
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      {dots ? xy.filter((_, i) => i % 3 === 0 || i === xy.length - 1).map(([x, y]) => <circle key={x} cx={x} cy={y} r="2" fill="#fff" stroke={color} strokeWidth="1.2" />) : null}
    </svg>
  );
}
