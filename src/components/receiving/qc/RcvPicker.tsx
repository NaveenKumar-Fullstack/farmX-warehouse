'use client';
/**
 * Receiving picker for the QC screens (blind count, inspection, quality, debit note): real rows from
 * GET /v1/wms/receiving. Picking one sets `?id=<receivingId>` on the current page.
 */
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {useState} from 'react';
import {ChevronRight, Search} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {ApiErrorState, EmptyState, Pager} from '@/components/ui/ApiStates';
import {Badge, Skeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {receivingQcRepository as repo, type QueueStage, type RcvFilter} from '@/repositories/receiving-qc.repository';
import {scopeQuery, useScope} from '@/store';

/** Sets / clears query params on the current page (keeps the others). */
export function useSetParams() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (next: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === '') p.delete(k);
      else p.set(k, v);
    }
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, {scroll: false});
  };
}

export function RcvPicker({title, hint, stage, tab, modeFilter, param = 'id'}: {title: string; hint?: string; stage?: QueueStage; tab?: RcvFilter['tab']; modeFilter?: 'BLIND'; param?: string}) {
  const setParams = useSetParams();
  const warehouse = useScope(s => s.warehouse);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const res = useLoad(sig => repo.receivings({...scopeQuery(), tab, stage, q: term.length >= 2 ? term : undefined, page, limit: 10}, {signal: sig}), [warehouse, stage, tab, term, page]);
  const rows = (res.data?.items ?? []).filter(r => !modeFilter || r.mode === modeFilter);

  return (
    <section className="min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.12rem] font-semibold tracking-tight">{title}</h2>
          {hint ? <p className="mt-0.5 text-[0.86rem] break-words text-ink-2">{hint}</p> : null}
        </div>
        <form
          className="flex w-full min-w-0 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-brand sm:w-auto"
          onSubmit={e => {
            e.preventDefault();
            setPage(1);
            setTerm(search.trim());
          }}>
          <Search size={15} className="shrink-0 text-ink-3" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="RCV, PO, vehicle, vendor…" aria-label="Search receivings" className="h-10 w-full min-w-0 bg-transparent text-[0.9rem] outline-none sm:w-56" />
        </form>
      </div>
      <div className="mt-4">
        {res.status === 'error' && !res.data ? (
          <ApiErrorState error={res.error} onRetry={res.retry} />
        ) : !res.data ? (
          <div className="space-y-2">
            {[0, 1, 2].map(i => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No receivings here" body={modeFilter ? 'No blind-count receivings in this queue for the selected warehouse.' : 'Nothing is waiting in this queue for the selected warehouse.'} />
        ) : (
          <ul className={cn('space-y-2 transition-opacity', res.status === 'loading' && 'opacity-60')}>
            {rows.map(r => (
              <li key={r.id}>
                <button type="button" onClick={() => setParams({[param]: r.id})} className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-line px-3 py-3 text-left transition hover:border-brand sm:px-4">
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <b className="truncate">{r.rcvNo}</b>
                      <Badge tone={r.mode === 'BLIND' ? 'blue' : 'grey'}>{r.mode === 'BLIND' ? 'Blind' : 'Standard'}</Badge>
                      {r.varianceCount > 0 ? <Badge tone="amber">{r.varianceCount} variance{r.varianceCount === 1 ? '' : 's'}</Badge> : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[0.82rem] text-ink-2" title={`${r.vendor?.name ?? 'No vendor'} · ${r.poNo ?? 'No PO'} · ${r.statusLabel}`}>
                      {r.vendor?.name ?? 'No vendor'} · {r.poNo ?? 'No PO'} · {r.vehicleRegNo ?? '—'} · {r.statusLabel}
                    </span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-ink-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <Pager meta={res.data?.meta} page={page} limit={10} onPage={setPage} loading={res.status === 'loading'} rowsShown={res.data?.items.length} />
      </div>
    </section>
  );
}
