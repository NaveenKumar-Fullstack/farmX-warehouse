'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState, type FormEvent} from 'react';
import {AlertTriangle, Check, Hash, RotateCcw} from 'lucide-react';
import {PickHeader, PickTabs, PP, PTag, Thumb, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {pickPackPickingRepository as repo} from '@/repositories/pickpack-picking.repository';
import {toast} from '@/store';

type Kind = 'pallet' | 'sku' | 'batch';
const ORDER: Kind[] = ['pallet', 'sku', 'batch'];

function ScanProduct() {
  const router = useRouter();
  const task = useSearchParams().get('task') ?? 'PK-1021';
  const res = useResource(repo.scanExpected);
  const [code, setCode] = useState('');
  const [scanned, setScanned] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const done = scanned ?? d.scanned;
  const codeFor: Record<Kind, string> = {pallet: d.pallet, sku: d.sku, batch: d.batch};
  const labelFor: Record<Kind, string> = {pallet: 'Pallet QR', sku: 'Product SKU', batch: 'Batch'};
  const missing = ORDER.filter(k => !done.includes(k));

  const submit = async (raw: string): Promise<string[] | null> => {
    if (!raw.trim()) {
      toast.error('Enter a code', 'Scan or type the pallet QR, SKU or batch barcode.');
      return null;
    }
    setBusy(true);
    try {
      const r = await repo.scan(raw);
      setScanned(r.scanned);
      if (r.ok) {
        setError(null);
        setCode('');
        toast.success(r.message, r.scanned.length === 3 ? 'All checks passed — press Verify.' : `${3 - r.scanned.length} more code(s) to scan.`);
      } else {
        setError(r.message);
        toast.error('Verification blocked', `${r.message} Raise it in 06.07 Picking Exceptions.`);
      }
      return r.ok ? r.scanned : null;
    } catch (e) {
      toast.error('Scan failed', (e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  const onManual = (e: FormEvent) => {
    e.preventDefault();
    void submit(code);
  };
  /** Clicking the camera frame simulates the connected scanner reading the next expected code. */
  const cameraScan = () => {
    const next = missing[0];
    if (!next) return toast.info('Everything scanned', 'Pallet, SKU and batch are verified. Press Verify.');
    void submit(codeFor[next]);
  };
  const verify = async () => {
    let now = done;
    if (code.trim()) {
      const r = await submit(code);
      if (!r) return;
      now = r;
    }
    const left = ORDER.filter(k => !now.includes(k));
    if (left.length) {
      toast.error('Scan incomplete', `Still to scan: ${left.map(k => labelFor[k]).join(', ')}.`);
      return;
    }
    toast.success('Pick verified', `${d.product} · ${d.qty} from ${d.pallet} for ${d.order}.`);
    router.push(`${PP.verify}?task=${task}`);
  };
  const reset = async () => {
    await repo.resetScan();
    setScanned([]);
    setError(null);
  };

  return (
    <div className="space-y-5">
      <PickHeader crumb="Scan Product" title="Scan Product & Pallet" subtitle="Verify the correct SKU, QR code, manufacturer, batch and assigned pallet." noToday />
      <PickTabs />

      <div className="grid items-start gap-4 lg:grid-cols-[1.75fr_1fr]">
        <section className="min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-[1.05rem] font-bold">Scan Assigned Pallet QR</h2>
            <PTag tone="orange">{task} · Active</PTag>
          </div>

          <button type="button" onClick={cameraScan} disabled={busy} aria-label="Scan with connected scanner" className="mt-5 flex w-full flex-col items-center rounded-2xl border-2 border-dashed border-[#f6b78f] bg-[#fff8f1] px-4 py-10 text-center transition hover:border-brand disabled:opacity-70 dark:bg-orange-soft/40">
            <span className="relative grid size-[150px] place-items-center rounded-2xl border-2 border-brand bg-surface">
              <span className={cn('absolute inset-x-0 top-1/2 h-0.5 bg-brand', busy && 'animate-pulse')} />
              <Hash size={56} strokeWidth={2.6} className="relative text-brand" />
            </span>
            <span className="mt-8 text-[1.05rem] font-bold">Scan QR / Barcode to verify</span>
            <span className="mt-1 text-[0.84rem] text-ink-2">Align code inside the frame or use connected scanner.</span>
          </button>

          <form onSubmit={onManual} className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-muted p-2 pl-3">
            <label htmlFor="pp-manual" className="text-[0.84rem] font-semibold">
              Enter Code Manually
            </label>
            <input
              id="pp-manual"
              value={code}
              onChange={e => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Scan or type QR / barcode"
              autoComplete="off"
              aria-invalid={!!error}
              className={cn('h-10 min-w-[160px] flex-1 rounded-xl border bg-surface px-3 text-[0.86rem] outline-none focus:border-brand', error ? 'border-red' : 'border-line')}
            />
            <button type="submit" disabled={busy} className={pbtn('orange', 'h-10 px-7 text-[0.8rem]')}>
              Scan
            </button>
          </form>

          {error ? (
            <p role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-red/30 bg-red-soft px-3 py-2.5 text-[0.8rem] text-red">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>
                {error} Verification is blocked —{' '}
                <Link href={`${PP.exceptions}?task=${task}`} className="font-semibold underline">
                  open Picking Exceptions
                </Link>
                .
              </span>
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {ORDER.map(k => (
              <span key={k} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.76rem] font-medium', done.includes(k) ? 'border-green/30 bg-green-soft text-green' : 'border-line bg-surface text-ink-2')}>
                {done.includes(k) ? <Check size={12} strokeWidth={3} /> : <span className="size-1.5 rounded-full bg-ink-3" />}
                {labelFor[k]}
              </span>
            ))}
            {done.length ? (
              <button type="button" onClick={() => void reset()} className="ml-auto inline-flex items-center gap-1 text-[0.76rem] font-semibold text-ink-2 hover:text-brand">
                <RotateCcw size={12} /> Rescan
              </button>
            ) : null}
          </div>
        </section>

        <aside className="min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-start gap-3">
            <h2 className="flex-1 text-[1.05rem] leading-snug font-bold">Expected Product &amp; Pallet</h2>
            <PTag tone="green">System verified task</PTag>
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#f6d2b4] bg-[#fff8f1] p-3.5 dark:bg-orange-soft/40">
            <Thumb emoji={d.emoji} />
            <div className="min-w-0">
              <p className="text-[0.95rem] font-bold">{d.product}</p>
              <p className="text-[0.8rem] text-ink-2">SKU {d.sku}</p>
            </div>
          </div>
          <dl className="mt-3 text-[0.84rem]">
            {[
              ['Order', d.order],
              ['Assigned pallet', d.pallet],
              ['Storage bin', d.bin],
              ['Batch / expiry', `${d.batch} · ${d.expiry}`],
              ['Required Qty', d.qty],
              ['Ownership', d.ownership],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-2">
                <dt className="text-ink-3">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 flex items-start gap-1.5 rounded-2xl border border-[#f6d2b4] bg-[#fff8f1] p-3.5 text-[0.78rem] leading-relaxed text-[#b4410d] dark:bg-orange-soft/40 dark:text-brand">
            <AlertTriangle size={13} className="mt-0.5 shrink-0" fill="currentColor" stroke="var(--surface)" />
            <span>
              Wrong SKU, QR, pallet or batch blocks verification and opens{' '}
              <Link href={PP.exceptions} className="hover:underline">
                06.07 Picking Exceptions
              </Link>
              .
            </span>
          </p>
          <button type="button" disabled={busy} onClick={() => void verify()} className={pbtn('orange', 'mt-4 w-full')}>
            Verify
          </button>
        </aside>
      </div>
    </div>
  );
}

export default function ScanProductPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ScanProduct />
    </Suspense>
  );
}
