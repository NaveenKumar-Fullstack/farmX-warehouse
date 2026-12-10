'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import QRCode from 'qrcode';
import {AlertTriangle, ArrowLeft, Check, ChevronLeft, ChevronRight, Loader2, Minus, Plus, Printer, RefreshCw, Thermometer} from 'lucide-react';
import {Crumbs, FlowSteps, Panel} from '@/components/inbound/InboundParts';
import {FormModal} from '@/components/inbound/GateKit';
import {RelatedActions} from '@/components/inbound/RecvKit';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {printHtml} from '@/lib/pdf';
import {inboundRepository, type PrintSettings} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const STEPS = [
  {label: 'QR Label Queue', href: '/qr-label'},
  {label: 'Label Hierarchy', href: '/qr-label/generate'},
  {label: 'Generate QR', href: '/qr-label/generate'},
  {label: 'Print Preview'},
  {label: 'Generated Labels'},
  {label: 'Printed Details'},
  {label: 'Completion'},
] as const;
const LEVELS = ['Carton', 'Pallet', 'Case', 'Unit'] as const;
type Level = (typeof LEVELS)[number];

/** Deterministic 1D barcode look from a string (visual only; the QR carries the data). */
function Barcode({code}: {code: string}) {
  const bars: number[] = [];
  for (const ch of code) {
    const c = ch.charCodeAt(0);
    bars.push((c % 3) + 1, ((c >> 2) % 2) + 1, ((c >> 3) % 3) + 1, ((c >> 1) % 2) + 1);
  }
  let x = 0;
  const rects = bars.map((w, i) => {
    const r = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w} height={34} fill="currentColor" /> : null;
    x += w;
    return r;
  });
  return (
    <svg viewBox={`0 0 ${x} 34`} preserveAspectRatio="none" className="h-9 w-full max-w-[200px] text-[#111318]" role="img" aria-label={`Barcode ${code}`}>
      {rects}
    </svg>
  );
}

type Job = {state: 'idle' | 'printing' | 'error' | 'done'; done: number; error?: string};

/** Figma W7.04 "Print Preview". */
export default function PrintPreviewPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.printSetup);
  const [s, setS] = useState<PrintSettings | null>(null);
  const [level, setLevel] = useState<Level>('Carton');
  const [n, setN] = useState(1);
  const [svg, setSvg] = useState('');
  const [job, setJob] = useState<Job>({state: 'idle', done: 0});
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState(false);
  const alive = useRef(true);
  const d = res.data;
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  useEffect(() => {
    if (d && !s) setS(d.settings);
  }, [d, s]);
  const p = d?.preview;
  const serial = p ? `FX-QR-${String(p.serialBase + n - 1).padStart(8, '0')}` : '';
  useEffect(() => {
    if (!p) return;
    QRCode.toString(JSON.stringify({cn: d!.cn, sku: p.sku, batch: p.batch, exp: p.expiry, lvl: level, sn: serial}), {type: 'svg', margin: 0, errorCorrectionLevel: 'M'}).then(x => alive.current && setSvg(x));
  }, [p, d, level, serial]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !s || !p) return <PageSkeleton />;
  const total = p.total;
  const copies = s.range === 'All Labels' ? s.copies : 1;
  const set = <K extends keyof PrintSettings>(k: K, v: PrintSettings[K]) => setS(x => (x ? {...x, [k]: v} : x));
  const pct = Math.round((job.done / copies) * 100);

  const run = async (from: number) => {
    setJob({state: 'printing', done: from - 1});
    for (let i = from; i <= copies; i++) {
      try {
        await inboundRepository.printLabel(s.printer, i);
        if (!alive.current) return;
        setJob({state: 'printing', done: i});
      } catch (e) {
        if (!alive.current) return;
        setJob({state: 'error', done: i - 1, error: (e as Error).message});
        return;
      }
    }
    setJob({state: 'done', done: copies});
    toast.success('Labels printed', `${copies} labels on ${d.printers.find(x => x.id === s.printer)?.label}`);
  };
  const browserPrint = () => {
    const ok = printHtml(
      `${d.cn} labels`,
      `<div class="lbl"><div class="qr">${svg}</div><div><b>FarmX WAREHOUSE</b><br>CN ${d.cn}<br>${p.product} · ${p.sku}<br>Batch ${p.batch} · EXP ${p.expiry}<br>${level} · ${serial}</div></div>`,
      '.lbl{display:flex;gap:12px;border:1px dashed #9ca3af;border-radius:6px;padding:10px;font-size:11px;line-height:1.4;width:380px}.qr{width:96px;height:96px}.qr svg{width:100%;height:100%}',
    );
    if (!ok) toast.error('Pop-up blocked', 'Allow pop-ups to open the print dialog.');
  };
  const field = 'h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.86rem] outline-none focus:border-brand';

  return (
    <div className="rise space-y-5">
      <RelatedActions actions={[{label: 'Printer failure / retry', onClick: () => setFailure(true)}]} />
      <Crumbs items={[{label: 'Warehouse', href: '/inbound'}, {label: 'QR Labels', href: '/qr-label'}, {label: 'Print Preview (W7.04)'}]} />
      <div className="flex items-center gap-3">
        <span className="brand-gradient grid size-10 place-items-center rounded-xl text-white">
          <Printer size={20} />
        </span>
        <div>
          <h1 className="text-[1.6rem] leading-tight font-semibold tracking-tight">Print Preview</h1>
          <p className="text-[0.9rem] text-ink-2">Review label layout, select printer and print QR labels.</p>
        </div>
      </div>
      <FlowSteps steps={STEPS} current={job.state === 'done' ? 5 : 3} />

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr] xl:items-start">
        <Panel>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-[1.1rem] font-semibold">Label Preview</h2>
            <label className="flex items-center gap-2 text-[0.8rem] text-ink-2">
              Label Type:
              <select value={level} onChange={e => setLevel(e.target.value as Level)} className="h-9 rounded-lg border border-line bg-surface px-2 text-[0.86rem] text-ink outline-none">
                {LEVELS.map(l => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <div className="flex h-9 items-center gap-1 rounded-lg border border-line px-1 text-[0.8rem]">
              <button disabled={n === 1} onClick={() => setN(x => x - 1)} aria-label="Previous label" className="grid size-7 place-items-center rounded disabled:opacity-30">
                <ChevronLeft size={15} />
              </button>
              <span className="px-1">
                {n} of {total}
              </span>
              <button disabled={n === total} onClick={() => setN(x => x + 1)} aria-label="Next label" className="grid size-7 place-items-center rounded disabled:opacity-30">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="mx-auto max-w-[512px] rounded-2xl border-2 border-line bg-white p-5 text-[#111318] shadow-card sm:p-6">
            <div className="flex items-center gap-2 border-b-2 border-[#111318] pb-3">
              <b className="text-[1.05rem]">
                Farm <span className="text-[#f05a1a]">X</span>
              </b>
              <span className="flex-1 text-[0.7rem] text-[#4b5260]">WAREHOUSE</span>
              <span className="font-mono text-[0.84rem]">CN: {d.cn}</span>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_200px]">
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[0.84rem]">
                {[
                  ['Product', p.product],
                  ['SKU', p.sku],
                  ['Batch', p.batch],
                  ['Expiry', p.expiry],
                  ['Pack Level', level === 'Carton' ? p.pack : level],
                  ['Qty', `${n} / ${total}`],
                ].map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-[#4b5260]">{k}</dt>
                    <dd className="text-right font-semibold">: {v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-col items-center rounded-xl border border-[#e5e7eb] bg-[#f8fafc] p-3">
                {s.qr ? <div className="size-[120px] [&_svg]:size-full" dangerouslySetInnerHTML={{__html: svg}} role="img" aria-label="QR code" /> : <p className="grid size-[120px] place-items-center text-[0.76rem] text-[#6b7280]">QR off</p>}
                <p className="mt-2 font-mono text-[0.72rem]">{serial}</p>
              </div>
            </div>
            <div className="mt-4 flex items-end gap-3 border-t border-[#e5e7eb] pt-3">
              {s.barcode ? (
                <div className="min-w-0 flex-1">
                  <Barcode code={`${p.gtin}${p.batch}`} />
                  <p className="font-mono text-[0.62rem] text-[#4b5260]">
                    (01) {p.gtin} (10) {p.batch}
                  </p>
                </div>
              ) : (
                <span className="flex-1" />
              )}
              <p className="flex items-center gap-1 text-[0.74rem] text-[#4b5260]">
                <Thermometer size={13} /> {p.storage}
              </p>
            </div>
            {s.logo ? <p className="mt-2 text-right text-[0.66rem] text-[#6b7280]">FarmX Agri Commerce Pvt. Ltd.</p> : null}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {LEVELS.map(l => (
              <button key={l} onClick={() => setLevel(l)} aria-pressed={level === l} className={cn('flex h-14 flex-col items-center justify-center rounded-xl border text-[0.84rem] font-semibold transition', level === l ? 'border-brand bg-orange-soft/50 text-brand shadow-[0_0_0_1px_var(--brand)]' : 'border-line hover:border-line-strong')}>
                <Printer size={15} className="mb-0.5" /> {l}
              </button>
            ))}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel className="space-y-3.5">
            <h2 className="flex items-center gap-2 text-[1.1rem] font-semibold">
              <Printer size={18} className="text-brand" /> Printer &amp; Print Settings
            </h2>
            <div>
              <label htmlFor="pr" className="mb-1.5 block text-[0.84rem] font-semibold">
                Select Printer
              </label>
              <div className="flex gap-2">
                <select id="pr" value={s.printer} onChange={e => set('printer', e.target.value)} disabled={job.state === 'printing'} className={field}>
                  {d.printers.map(x => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={async () => {
                    setChecking(true);
                    await new Promise(r => setTimeout(r, 500));
                    setChecking(false);
                    toast.info('Printer online', d.printers.find(x => x.id === s.printer)?.label);
                  }}
                  aria-label="Refresh printer status"
                  className="grid size-10 shrink-0 place-items-center rounded-full border border-line hover:border-brand">
                  <RefreshCw size={15} className={checking ? 'animate-spin' : ''} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sz" className="mb-1.5 block text-[0.84rem] font-semibold">
                  Label Size
                </label>
                <select id="sz" value={s.size} onChange={e => set('size', e.target.value)} className={field}>
                  {d.options.sizes.map(x => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ql" className="mb-1.5 block text-[0.84rem] font-semibold">
                  Print Quality
                </label>
                <select id="ql" value={s.quality} onChange={e => set('quality', e.target.value)} className={field}>
                  {d.options.qualities.map(x => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
              <div>
                <p className="mb-1.5 text-[0.84rem] font-semibold">Number of Copies</p>
                <div className="flex h-10 items-center rounded-lg border border-line">
                  <button onClick={() => set('copies', Math.max(1, s.copies - 1))} aria-label="Fewer copies" className="grid h-full w-9 place-items-center text-ink-2">
                    <Minus size={14} />
                  </button>
                  <input
                    value={s.copies}
                    onChange={e => set('copies', Math.min(total, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))}
                    aria-label="Copies"
                    inputMode="numeric"
                    className="h-full min-w-0 flex-1 border-x border-line bg-transparent text-center text-[0.9rem] outline-none"
                  />
                  <button onClick={() => set('copies', Math.min(total, s.copies + 1))} aria-label="More copies" className="grid h-full w-9 place-items-center text-ink-2">
                    <Plus size={14} />
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="rg" className="mb-1.5 block text-[0.84rem] font-semibold">
                  Print Range
                </label>
                <select id="rg" value={s.range} onChange={e => set('range', e.target.value)} className={field}>
                  {d.options.ranges.map(x => (
                    <option key={x} value={x}>
                      {x === 'All Labels' ? `All Labels (1 – ${s.copies})` : x}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[0.82rem]">
              {(
                [
                  ['qr', 'Print QR Code'],
                  ['barcode', 'Print Barcode'],
                  ['batchOnly', 'Print Batch & Expiry Only'],
                  ['logo', 'Include Company Logo'],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={s[k]} onChange={e => set(k, e.target.checked)} className="size-4 accent-[var(--brand)]" /> {l}
                </label>
              ))}
            </div>
          </Panel>

          <Panel>
            <div className="flex items-center gap-2">
              <h2 className="flex-1 text-[1.1rem] font-semibold">Printing Status</h2>
              <span className={cn('rounded-full px-2.5 py-0.5 text-[0.76rem] font-semibold', job.state === 'error' ? 'bg-red-soft text-red' : job.state === 'idle' ? 'bg-surface-2 text-ink-2' : 'bg-green-soft text-green')}>
                {job.state === 'printing' ? 'Printing…' : job.state === 'error' ? 'Stopped' : job.state === 'done' ? 'Completed' : 'Ready'}
              </span>
            </div>
            <div className="mt-3 flex justify-between text-[0.88rem]">
              <span>
                Printing labels ({job.done} of {copies})
              </span>
              <b>{pct}%</b>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-track">
              <div className="brand-gradient h-full rounded-full transition-[width] duration-300" style={{width: `${pct}%`}} />
            </div>
            <ul className="mt-3 space-y-1.5 text-[0.82rem]">
              <li className="flex justify-between">
                <span className="flex items-center gap-1.5 text-green">
                  <Check size={14} /> Labels prepared
                </span>
                <span>{copies} labels</span>
              </li>
              <li className="flex justify-between">
                <span className={cn('flex items-center gap-1.5', job.done ? 'text-green' : 'text-ink-3')}>
                  <Check size={14} /> Sent to printer
                </span>
                <span>{job.done} labels</span>
              </li>
              {job.state === 'printing' ? (
                <li className="flex justify-between text-brand">
                  <span className="flex items-center gap-1.5">
                    <Loader2 size={14} className="animate-spin" /> Printing in progress...
                  </span>
                  <span className="text-ink">
                    Label {Math.min(job.done + 1, copies)} of {copies}
                  </span>
                </li>
              ) : null}
            </ul>
            {job.state === 'error' ? (
              <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red/30 bg-red-soft/70 p-3">
                <AlertTriangle size={17} className="mt-0.5 shrink-0 text-red" />
                <div className="min-w-0 flex-1">
                  <b className="text-[0.9rem] text-red">Printer Error: {job.error}</b>
                  <p className="text-[0.8rem] text-red/90">Please load labels in the printer and retry.</p>
                </div>
                <button onClick={() => run(job.done + 1)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-red/40 bg-surface px-2.5 text-[0.8rem] font-semibold text-red">
                  <RefreshCw size={13} /> Retry
                </button>
              </div>
            ) : null}
            <button onClick={browserPrint} className="mt-3 text-[0.8rem] font-semibold text-brand hover:underline">
              Open browser print dialog
            </button>
          </Panel>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => router.push('/qr-label/generate')}>
          <ArrowLeft size={16} /> Back to Generate QR
        </Button>
        <span className="flex-1" />
        <Button variant="outline" onClick={() => router.push('/qr-label')}>
          Cancel
        </Button>
        <Button
          variant="outline"
          loading={saving}
          onClick={async () => {
            setSaving(true);
            try {
              await inboundRepository.saveSettings(s);
              toast.success('Print settings saved');
            } catch (e) {
              toast.error('Could not save', (e as Error).message);
            } finally {
              setSaving(false);
            }
          }}>
          Save Settings
        </Button>
        {job.state === 'done' ? (
          <Button onClick={() => router.push('/qr-label/complete')}>
            Continue <ChevronRight size={16} />
          </Button>
        ) : (
          <Button loading={job.state === 'printing'} onClick={() => run(1)}>
            <Printer size={16} /> Print Labels
          </Button>
        )}
      </div>
      <FormModal
        open={failure}
        onClose={() => setFailure(false)}
        title="QR print failure"
        desc="Printer job did not complete. Keep labels pending validation."
        fields={[
          {label: 'Print job', value: 'PR-0087 · GRN-261126-0087'},
          {label: 'Printer', value: `${d.printers.find(x => x.id === s.printer)?.label.replace(/\s*\(.*\)$/, '') ?? 'Printer'} · ${job.state === 'error' ? 'paper out' : 'disconnected'}`},
          {label: 'Result', value: job.state === 'error' ? `Print failed at label ${job.done + 1} of ${copies} · retry after loading labels` : 'Print failed · retry after reconnect'},
        ]}
        primary="Retry print"
        onPrimary={() => {
          setFailure(false);
          void run(job.state === 'error' ? job.done + 1 : 1);
        }}
      />
      <p className="text-[0.78rem] font-medium text-ink-2">FarmX · W7 Warehouse QR Labeling prototype · Illustrative data · Warehouse selection is a visual context; no live stock or backend operations.</p>
    </div>
  );
}
