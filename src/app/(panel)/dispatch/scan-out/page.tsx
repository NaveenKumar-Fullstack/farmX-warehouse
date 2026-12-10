'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, Calendar, Check, ClipboardCheck, FileText, MapPin, Package, Save, Scale, Scan, ScanLine, Truck, User, X} from 'lucide-react';
import {BatchCard, DHeader, DotChip, DR, type Stat} from '@/components/dispatch/DispatchKit';
import {PCheck, PKV, PTag, pbtn} from '@/components/pickpack/PickKit';
import {Modal} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import type {ScanDraft} from '@/mocks/dispatch-exec.mock';
import {dispatchExecRepository as repo, type ScanOutData} from '@/repositories/dispatch-exec.repository';

export default function ScanOutPage() {
  const {status, data, error, retry} = useResource(repo.scanOut);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <ScanOut data={data} />;
}

/** Figma shows the code with a space after the prefix ("BF50- 00098271"). */
const showCode = (serial: number) => `BF50- ${String(serial).padStart(8, '0')}`;

function ScanOut({data}: {data: ScanOutData}) {
  const router = useRouter();
  const {batch} = data;
  const total = batch.packages;
  const first = data.firstSerial;
  const last = first + total - 1;

  const [draft, setDraft] = useState<ScanDraft>(data.draft);
  const [status, setStatus] = useState(data.status);
  const [manual, setManual] = useState('');
  const [scanning, setScanning] = useState(false);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState<'draft' | 'gp' | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lastLog = draft.log.length;
  useEffect(() => {
    listRef.current?.scrollTo({top: listRef.current.scrollHeight, behavior: 'smooth'});
  }, [lastLog]);

  const scanned = total - draft.missing.length;
  const pct = Math.floor((scanned / total) * 1000) / 10;
  const done = draft.missing.length === 0;

  const addSerial = (serial: number) =>
    setDraft(d => ({...d, missing: d.missing.filter(s => s !== serial), log: [...d.log.filter(s => s !== serial), serial]}));

  const startScan = () => {
    if (scanning) return;
    if (done) {
      toast.info('All packages scanned', `${fmt(total)} / ${fmt(total)} bags of ${batch.id} are already scanned.`);
      return;
    }
    setScanning(true);
    setTimeout(() => {
      const next = Math.min(...draft.missing);
      addSerial(next);
      setScanning(false);
      toast.success('Package scanned', `${showCode(next)} · ${batch.sku}`);
    }, 650);
  };

  const submitManual = () => {
    const raw = manual.replace(/\s+/g, '').toUpperCase();
    if (!raw) return;
    const m = /^(?:BF50-?)?0*(\d{1,8})$/.exec(raw);
    const serial = m ? Number(m[1]) : NaN;
    if (!m || serial < first || serial > last) {
      toast.error('Unknown package code', `${manual.trim()} is not part of ${batch.id}.`);
      return;
    }
    if (!draft.missing.includes(serial)) {
      toast.error('Duplicate scan', `${showCode(serial)} has already been scanned.`);
      return;
    }
    addSerial(serial);
    setManual('');
    toast.success('Package added', `${showCode(serial)} · ${batch.sku}`);
  };

  const unscan = (serial: number) => {
    setDraft(d => ({...d, missing: [...d.missing, serial], log: d.log.filter(s => s !== serial)}));
    toast.info('Scan removed', `${showCode(serial)} marked as not scanned.`);
  };

  const setCheck = (key: 'loadChecks' | 'handoverChecks', i: number, v: boolean) => setDraft(d => ({...d, [key]: d[key].map((c, j) => (j === i ? v : c))}));

  const scanSeal = () => {
    const seal = `SL-${Math.floor(1_000_000 + Math.random() * 9_000_000)}`;
    setDraft(d => ({...d, seal}));
    toast.success('Seal scanned', `Seal number ${seal} recorded.`);
  };

  const problems = [
    !done && `${fmt(draft.missing.length)} package(s) still to be scanned`,
    !draft.loadChecks.every(Boolean) && 'Load Verification Checklist incomplete',
    !draft.handoverChecks.every(Boolean) && 'Vehicle Handover Checklist incomplete',
    !/^SL-\d{5,}$/.test(draft.seal.trim()) && 'Seal number missing or invalid',
  ].filter(Boolean) as string[];

  const saveDraft = async () => {
    setBusy('draft');
    try {
      const saved = await repo.saveScanDraft(draft);
      toast.success('Draft saved', `Scan-out for ${batch.id} saved at ${saved.savedAt}.`);
    } catch (e) {
      toast.error('Could not save draft', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const generate = async () => {
    if (problems.length) {
      toast.error('Cannot generate gate pass', problems[0] + '.');
      return;
    }
    setBusy('gp');
    try {
      const r = await repo.generateGatePass(draft);
      setStatus('Gate Pass Generated');
      toast.success('Outward gate pass generated', `${r.gatePass} created for ${batch.vehicle}.`);
      router.push(DR.gatePass);
    } catch (e) {
      toast.error('Cannot generate gate pass', (e as Error).message);
      setBusy(null);
    }
  };

  const stats: Stat[] = [
    {label: 'Vehicle', value: batch.vehicle, icon: <Truck size={16} />},
    {label: 'Driver', value: batch.driver, sub: `(ID: ${batch.driverId})`, icon: <User size={16} />},
    {label: 'Destination', value: batch.destinations, sub: `(${batch.circle})`, icon: <MapPin size={16} />},
    {label: 'Target Delivery', value: batch.target, icon: <Calendar size={16} />},
    {label: 'Total Packages', value: `${fmt(total)} bags`, icon: <Package size={16} />},
    {label: 'Total Weight', value: batch.weight, icon: <Scale size={16} />},
  ];

  return (
    <div className="space-y-5">
      <DHeader crumbs={[{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.12 Scan-out & Vehicle Handover'}]} icon={<Truck size={26} />} title="07.12 Scan-out & Vehicle Handover" subtitle="Scan all loaded packages, record seal, and complete vehicle handover to the driver." />

      <BatchCard stats={stats} tileCls="bg-surface" chip={status === 'Gate Pass Generated' ? <DotChip tone="green">Gate Pass Generated</DotChip> : <DotChip>Scan-out Pending</DotChip>} />

      <div className="grid items-stretch gap-5 lg:grid-cols-2">
        {/* 1 · Load Verification */}
        <Section n={1} title="Load Verification" sub="Confirm the dispatch batch, vehicle, and load readiness before scanning.">
          <div className="space-y-2.5">
            <Field label="Dispatch Batch" ok>
              {batch.id}
            </Field>
            <Field label="Product">{batch.product}</Field>
            <Field label="Vehicle" ok>
              {batch.vehicle}
            </Field>
            <Field label="Driver" ok>
              {batch.driver} <span className="font-normal text-ink-2">({batch.driverId})</span>
            </Field>
            <Field label="Planned Load">
              <span className="flex items-center justify-between gap-4">
                <span>{fmt(total)} bags</span>
                <span className="h-4 w-px bg-line-strong" />
                <span>{batch.weight}</span>
              </span>
            </Field>
          </div>
          <div className="mt-3 rounded-2xl border border-brand/15 bg-orange-soft/50 p-4">
            <p className="flex items-center gap-2 text-[0.88rem] font-bold">
              <ClipboardCheck size={16} className="text-brand" /> Load Verification Checklist
            </p>
            <div className="mt-3 space-y-5 pb-3">
              {data.loadChecks.map((c, i) => (
                <PCheck key={c} checked={draft.loadChecks[i]} onChange={v => setCheck('loadChecks', i, v)}>
                  {c}
                </PCheck>
              ))}
            </div>
          </div>
        </Section>

        {/* 2 · Scan Packages */}
        <Section n={2} title="Scan Packages" sub="Scan each package (barcode/QR) to confirm dispatch quantity.">
          <div className={cn('grid h-[138px] place-items-center rounded-2xl bg-[linear-gradient(180deg,#fde3d2,#fff1e8)] text-center dark:bg-orange-soft', scanning && 'animate-pulse')}>
            <div>
              <ScanFrame />
              <p className="mt-2 text-[0.88rem] font-bold">{scanning ? 'Scanning…' : 'Scan Barcode / QR Code'}</p>
            </div>
          </div>
          <p className="mx-auto mt-3 max-w-[220px] text-center text-[0.72rem] text-ink-3">Point the scanner at the package barcode/QR, or enter the code manually.</p>
          <button type="button" onClick={startScan} disabled={scanning} className={pbtn('outline-orange', 'mt-3 h-10 w-full')}>
            <Scan size={16} /> {scanning ? 'Scanning…' : 'Start Scanning'}
          </button>
          <form
            className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-muted/40 py-1 pr-1 pl-3 focus-within:border-brand"
            onSubmit={e => {
              e.preventDefault();
              submitManual();
            }}>
            <input value={manual} onChange={e => setManual(e.target.value)} placeholder="Enter code manually..." aria-label="Package code" className="h-8 min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
            <button type="submit" aria-label="Add package code" className="grid size-7 place-items-center rounded-full bg-brand text-white hover:bg-brand-deep">
              <ArrowRight size={15} />
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="text-[0.86rem] font-bold">
              Scan Results({fmt(scanned)}/{fmt(total)})
            </p>
            {done ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#12a46b] px-2.5 py-1 text-[0.72rem] leading-none font-bold text-white">
                <Check size={11} strokeWidth={3} /> 100%
              </span>
            ) : (
              <PTag tone="amber">{pct}%</PTag>
            )}
          </div>
          <div ref={listRef} className="mt-2 max-h-[190px] overflow-auto rounded-xl border border-line">
            <table className="w-full min-w-[360px] text-left text-[0.8rem]">
              <thead className="sticky top-0 bg-surface text-[0.74rem] font-semibold tracking-wide text-ink-2 uppercase">
                <tr className="border-b border-line">
                  <th className="w-8 py-3 pl-3 font-semibold">#</th>
                  <th className="py-3 font-semibold">Package Code</th>
                  <th className="py-3 font-semibold">SKU</th>
                  <th className="py-3 pr-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {draft.log.length ? (
                  draft.log.map((s, i) => (
                    <tr key={s} className="group border-b border-line last:border-0">
                      <td className="py-3 pl-3 text-ink-2">{i + 1}</td>
                      <td className="py-3">{showCode(s)}</td>
                      <td className="py-3">{batch.sku}</td>
                      <td className="py-3 pr-3">
                        <span className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-green-soft px-2.5 py-0.5 text-[0.72rem] font-semibold text-[#128a5c]">✓ Scanned</span>
                          <button type="button" onClick={() => unscan(s)} aria-label={`Remove ${showCode(s)}`} className="rounded p-0.5 text-ink-3 opacity-0 group-hover:opacity-100 hover:text-red focus:opacity-100">
                            <X size={13} />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-ink-3">
                      No packages scanned yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Section>
      </div>

      {/* 3 · Seal & Handover */}
      <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start gap-5">
          <div className="min-w-[240px] flex-1">
            <Title n={3}>Seal &amp; Handover</Title>
            <p className="mt-3 text-[0.8rem] text-ink-2">Record seal details and confirm vehicle handover to the driver.</p>
          </div>
          <div className="w-full rounded-2xl border border-line p-3 sm:w-[482px]">
            <label htmlFor="seal" className="text-[0.74rem] font-semibold text-ink-2">
              Seal Number <span className="text-red">*</span>
            </label>
            <div className="mt-1.5 flex items-center gap-2.5">
              <input id="seal" value={draft.seal} onChange={e => setDraft(d => ({...d, seal: e.target.value.toUpperCase()}))} placeholder="SL-0000000" className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-[0.9rem] font-semibold outline-none focus:border-brand" />
              <button type="button" onClick={scanSeal} aria-label="Scan seal number" className="grid size-9 place-items-center rounded-lg border border-line text-ink-2 hover:border-brand hover:text-brand">
                <ScanLine size={16} />
              </button>
              <span className="hidden w-11 sm:block" />
            </div>
          </div>
        </div>
        <div className="mt-4 rounded-2xl border border-brand/15 bg-orange-soft/50 p-4">
          <p className="text-[0.86rem] font-bold">Vehicle Handover Checklist</p>
          <div className="mt-3 space-y-4">
            {data.handoverChecks.map((c, i) => (
              <PCheck key={c} checked={draft.handoverChecks[i]} onChange={v => setCheck('handoverChecks', i, v)} className="text-[0.8rem]">
                {i === 0 ? `All packages scanned and verified (${fmt(total)} bags)` : c}
              </PCheck>
            ))}
          </div>
        </div>
      </section>

      {/* Footer actions */}
      <section className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
        <button type="button" onClick={() => router.push(DR.route)} className={pbtn('white', 'h-10 text-[0.84rem]')}>
          <ArrowLeft size={15} /> Back to Route Details
        </button>
        <span className="flex-1" />
        <button type="button" onClick={saveDraft} disabled={busy !== null} className={pbtn('white', 'h-10 text-[0.84rem]')}>
          <Save size={15} /> {busy === 'draft' ? 'Saving…' : 'Save as Draft'}
        </button>
        <button type="button" onClick={() => setReview(true)} className={pbtn('white', 'h-10 text-[0.84rem]')}>
          Review
        </button>
        <button type="button" onClick={generate} disabled={busy !== null} className={pbtn('orange', 'h-10 text-[0.84rem]')}>
          <FileText size={15} /> {busy === 'gp' ? 'Generating…' : 'Generate Outward Gate Pass'}
        </button>
      </section>

      <Modal open={review} onClose={() => setReview(false)} label="Scan-out review" className="max-w-[520px]">
        <div className="max-h-[94vh] overflow-y-auto p-6">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <h2 className="text-[1.1rem] font-bold">Review Scan-out &amp; Handover</h2>
              <p className="text-[0.84rem] text-ink-2">
                {batch.id} · {batch.title}
              </p>
            </div>
            <button type="button" onClick={() => setReview(false)} aria-label="Close" className="rounded-lg p-1 text-ink-2 hover:bg-muted">
              <X size={18} />
            </button>
          </div>
          <div className="mt-4 divide-y divide-line rounded-xl border border-line px-4">
            <PKV k="Vehicle" v={batch.vehicle} />
            <PKV k="Driver" v={`${batch.driver} (${batch.driverId})`} />
            <PKV k="Packages scanned" v={`${fmt(scanned)} / ${fmt(total)} (${pct}%)`} />
            <PKV k="Total weight" v={batch.weight} />
            <PKV k="Load checklist" v={`${draft.loadChecks.filter(Boolean).length} / ${draft.loadChecks.length}`} />
            <PKV k="Handover checklist" v={`${draft.handoverChecks.filter(Boolean).length} / ${draft.handoverChecks.length}`} />
            <PKV k="Seal number" v={draft.seal || '—'} />
          </div>
          {problems.length ? (
            <ul className="mt-4 space-y-1.5 rounded-xl border border-red/25 bg-red-soft p-3 text-[0.82rem] text-red">
              {problems.map(p => (
                <li key={p}>• {p}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-green/30 bg-green-soft p-3 text-[0.82rem] font-semibold text-[#128a5c]">
              <Check size={15} strokeWidth={3} /> Ready — all packages scanned, checklists complete and seal recorded.
            </p>
          )}
          <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={() => setReview(false)} className={pbtn('white', 'h-10')}>
              Close
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                setReview(false);
                void generate();
              }}
              className={pbtn('orange', 'h-10')}>
              <FileText size={15} /> Generate Gate Pass
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

const Title = ({n, children}: {n: number; children: ReactNode}) => (
  <h2 className="flex items-center gap-2.5 text-[1.02rem] font-bold">
    <span className="grid size-[22px] place-items-center rounded-full bg-brand text-[0.74rem] font-bold text-white">{n}</span>
    {children}
  </h2>
);

function Section({n, title, sub, children}: {n: number; title: string; sub: string; children: ReactNode}) {
  return (
    <section className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
      <Title n={n}>{title}</Title>
      <p className="mt-3 mb-3 text-[0.8rem] text-ink-2">{sub}</p>
      {children}
    </section>
  );
}

const Field = ({label, ok, children}: {label: string; ok?: boolean; children: ReactNode}) => (
  <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
    <div className="min-w-0 flex-1">
      <p className="text-[0.72rem] text-ink-3">{label}</p>
      <div className="mt-0.5 text-[0.86rem] font-semibold">{children}</div>
    </div>
    {ok ? (
      <span className="grid size-5 place-items-center rounded-full bg-green text-white">
        <Check size={11} strokeWidth={3} />
      </span>
    ) : null}
  </div>
);

/** Corner-bracket scanner frame with a QR glyph (Figma scan target). */
const ScanFrame = () => (
  <svg width="74" height="74" viewBox="0 0 74 74" fill="none" className="mx-auto text-maroon-ink" aria-hidden>
    <g stroke="#ff5a14" strokeWidth="2.5" strokeLinecap="round">
      <path d="M2 16V2h14M58 2h14v14M72 58v14H58M16 72H2V58" />
    </g>
    <g fill="currentColor">
      <path d="M18 18h14v14H18zM42 18h14v14H42zM18 42h14v14H18z" fillRule="evenodd" />
      <path d="M22 22h6v6h-6zM46 22h6v6h-6zM22 46h6v6h-6z" fill="#fde3d2" />
      <path d="M42 42h5v5h-5zM50 42h6v4h-6zM42 50h4v6h-4zM49 49h7v7h-7z" />
    </g>
  </svg>
);
