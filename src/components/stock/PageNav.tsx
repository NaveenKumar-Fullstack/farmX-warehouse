'use client';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import type {PageMeta} from '@/api/types';
import {Pager} from '@/components/ui/ApiStates';

/**
 * Page numbers when the route returns meta.total; otherwise Previous / Next (lists such as stock/products,
 * stock/ownership and stock/reservations page by offset without a total). A full page means there may be more.
 */
export function PageNav({meta, page, limit, rows, onPage, onLimit}: {meta: PageMeta; page: number; limit: number; rows: number; onPage: (p: number) => void; onLimit: (n: number) => void}) {
  if (typeof meta.total === 'number') return <Pager meta={meta} page={page} limit={limit} onPage={onPage} onLimit={onLimit} rowsShown={rows} />;
  const more = rows >= limit;
  if (page === 1 && !more) return null;
  const box = 'inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[0.84rem] font-medium transition hover:border-brand disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-4 text-[0.84rem] text-ink-2">
      <span>
        Page {page} · rows {(page - 1) * limit + 1}–{(page - 1) * limit + rows}
      </span>
      <div className="flex items-center gap-2">
        <select aria-label="Rows per page" value={limit} onChange={e => onLimit(Number(e.target.value))} className="h-8 rounded-lg border border-line bg-surface px-2">
          {[10, 20, 50, 100].map(n => (
            <option key={n} value={n}>
              {n} / page
            </option>
          ))}
        </select>
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={box}>
          <ChevronLeft size={15} /> Previous
        </button>
        <button type="button" disabled={!more} onClick={() => onPage(page + 1)} className={box}>
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
