'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {MapPin} from 'lucide-react';
import {PickHeader, PickTabs, PP, PTag, Thumb, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {binDetail, type BinState} from '@/mocks/pickpack-picking.mock';
import {pickPackPickingRepository as repo} from '@/repositories/pickpack-picking.repository';
import {toast} from '@/store';

/** "B01-01-05" → "B1-01-05" (Figma short form used in tags). */
const short = (code: string) => code.replace(/^B0(\d)/, 'B$1');

const CELL: Record<BinState, string> = {
  source: 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_6px_14px_-8px_#ff5a14]',
  dest: '',
  occupied: 'bg-[#ffeedd] dark:bg-orange-soft',
  empty: 'bg-muted',
};

function Legend() {
  const items: [string, string][] = [
    ['Selected (Source)', 'bg-brand'],
    ['Selected (Destination)', 'border border-brand bg-surface'],
    ['Occupied', 'bg-[#ffeedd] dark:bg-orange-soft'],
    ['Empty', 'bg-line-strong'],
  ];
  return (
    <ul className="flex flex-wrap justify-end gap-x-5 gap-y-1.5 text-[0.76rem] text-ink-2">
      {items.map(([l, c]) => (
        <li key={l} className="flex items-center gap-1.5">
          <span className={cn('h-2 w-3.5 rounded-[2px]', c)} />
          {l}
        </li>
      ))}
    </ul>
  );
}

function BinLocation() {
  const router = useRouter();
  const task = useSearchParams().get('task') ?? 'PK-1021';
  const res = useResource(repo.bins);
  const [sel, setSel] = useState<{r: number; c: number} | null>(null);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const at = sel ?? d.source;
  const state = d.grid[at.r]![at.c]!;
  const isSource = at.r === d.source.r && at.c === d.source.c;
  const bin = binDetail(at.r, at.c, state);
  const pct = Math.round((bin.used / bin.capacity) * 100);

  const scan = () => {
    if (!isSource) {
      toast.error('Wrong bin selected', `Only the system-assigned pallet at ${short(d.assigned.code)} may be picked for ${task}.`);
      setSel(null);
      return;
    }
    router.push(`${PP.scan}?task=${task}`);
  };

  return (
    <div className="space-y-5">
      <PickHeader crumb="Assigned Pallet & Bin Location" title="Assigned Pallet & Bin Location" subtitle="Locate the automatically assigned FEFO pallet inside the warehouse." noToday />
      <PickTabs />

      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-start gap-3">
            <h2 className="flex-1 text-[1.02rem] font-bold">Cold Storage · Rack &amp; Bin Locator</h2>
            <PTag tone="orange">{short(d.assigned.code)} · Assigned</PTag>
          </div>
          <p className="mt-1.5 text-[0.86rem] text-ink-2">Select a bin to inspect location; only the system-assigned pallet may be picked.</p>
          <div className="mt-4">
            <Legend />
          </div>
          <div className="mt-3 overflow-x-auto">
            <div className="grid min-w-[460px] grid-cols-[32px_repeat(8,minmax(0,1fr))] gap-1.5">
              <span />
              {d.cols.map(c => (
                <span key={c} className="pb-1 text-center text-[0.74rem] text-ink-2">
                  {c}
                </span>
              ))}
              {d.grid.map((row, r) => (
                <div key={d.rows[r]} className="contents">
                  <span className="grid place-items-center text-[0.74rem] text-ink-2">{d.rows[r]}</span>
                  {row.map((cell, c) => {
                    const src = cell === 'source';
                    const picked = sel?.r === r && sel?.c === c && !src;
                    const code = binDetail(r, c, cell).code;
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-label={`${d.rows[r]} ${d.cols[c]} · ${src ? 'assigned pallet' : cell}`}
                        aria-pressed={sel ? sel.r === r && sel.c === c : src}
                        title={short(code)}
                        onClick={() => setSel({r, c})}
                        className={cn('flex h-8 items-center justify-center gap-1 rounded-md text-[0.7rem] font-semibold transition hover:ring-2 hover:ring-brand/40', CELL[cell], picked && 'bg-surface ring-2 ring-brand')}>
                        {src ? (
                          <>
                            <MapPin size={11} fill="currentColor" className="text-white [&>circle]:fill-brand" />
                            {d.cols[c]}
                          </>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ))}
              <span />
              {d.zones.map((z, i) => (
                <span key={z} className={cn('col-span-2 pt-2 text-[0.74rem] text-ink-2', i === 0 ? 'text-left' : i === d.zones.length - 1 ? 'text-right' : 'text-center')}>
                  {z}
                </span>
              ))}
            </div>
          </div>
        </section>

        <aside className="min-w-0 rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <p className="text-[0.88rem] font-semibold">Selected bin · {short(bin.code)}</p>
          <PTag tone={isSource ? 'orange' : state === 'empty' ? 'grey' : 'amber'} className="mt-2 rounded-md text-[0.68rem]">
            {isSource ? 'Location selected' : state === 'empty' ? 'Empty bin' : 'Not assigned to this task'}
          </PTag>
          <p className="mt-4 text-[1.5rem] font-bold tracking-tight">{bin.code}</p>
          <p className="mt-2 text-[1.12rem] font-bold">
            <span className="text-brand">{bin.used}</span> / {bin.capacity} units
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Bin fill">
            <div className="h-full rounded-full bg-[linear-gradient(90deg,#ff5a14,#ff9a4d)]" style={{width: `${pct}%`}} />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <Thumb emoji={bin.emoji} />
            <div className="min-w-0">
              <p className="truncate text-[0.98rem] font-bold">{bin.product}</p>
              <p className="text-[0.78rem] text-ink-2">
                SKU {bin.sku} · {bin.maker}
              </p>
            </div>
          </div>
          <dl className="mt-2 divide-y divide-line text-[0.84rem]">
            {[
              ['Batch', bin.batch],
              ['Expiry', bin.expiry],
              ['Temperature', bin.temp],
              ['Pick quantity', bin.pickQty],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-2.5">
                <dt className="text-ink-2">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={scan} className={pbtn('orange', 'min-w-[96px]')}>
              Scan
            </button>
            <button type="button" onClick={() => router.push(`${PP.exceptions}?task=${task}&bin=${short(bin.code)}`)} className={pbtn('white')}>
              Raise exception
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function AssignedBinLocationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BinLocation />
    </Suspense>
  );
}
