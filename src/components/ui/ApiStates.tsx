'use client';
/**
 * Shared states for API-backed screens: skeleton / empty (re-exported), error with requestId +
 * retry, "Coming soon" chip, permission denied, Pager and a CSV / PDF download button.
 */
import {useState, type ReactNode} from 'react';
import {AlertTriangle, ChevronLeft, ChevronRight, Download, Lock, Sparkles} from 'lucide-react';
import {download} from '@/api/download';
import {errorMessage, isApiError, isForbidden, isNotAvailable} from '@/api/errors';
import type {RequestOptions} from '@/api/client';
import type {PageMeta} from '@/api/types';
import {cn} from '@/lib/hooks';
import {toast} from '@/store';
import {Button, Card} from './primitives';

export {EmptyState, PageSkeleton, Skeleton} from './primitives';

/** Error card: message, request id (for support) and Try again. 403 → PermissionDenied; NOT_AVAILABLE → Coming soon. */
export function ApiErrorState({error, onRetry, title = 'Couldn’t load this view', className}: {error: unknown; onRetry?: () => void; title?: string; className?: string}) {
  if (isForbidden(error)) return <PermissionDenied className={className} />;
  if (isNotAvailable(error))
    return (
      <Card className={cn('flex flex-col items-center py-12 text-center', className)}>
        <ComingSoon />
        <p className="mt-3 text-[0.9rem] text-ink-3">This part of the backend is not available yet.</p>
      </Card>
    );
  const requestId = isApiError(error) ? error.requestId : null;
  return (
    <Card className={cn('flex flex-col items-center py-12 text-center', className)}>
      <span className="grid size-12 place-items-center rounded-2xl bg-red-soft text-red">
        <AlertTriangle size={22} />
      </span>
      <p className="mt-4 text-[1.05rem] font-semibold">{title}</p>
      <p className="mt-1 max-w-md text-[0.88rem] text-ink-3">{errorMessage(error)}</p>
      {requestId ? (
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(requestId).then(() => toast.info('Request ID copied'))}
          className="mt-2 rounded-md bg-muted px-2 py-0.5 font-mono text-[0.72rem] text-ink-3 hover:text-ink"
          title="Copy for support">
          Request ID: {requestId}
        </button>
      ) : null}
      {onRetry ? (
        <Button className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </Card>
  );
}

/** For values the backend sends as null / future / NOT_AVAILABLE (D-78 "Future"). */
export function ComingSoon({label = 'Coming soon', className}: {label?: string; className?: string}) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[0.72rem] font-semibold text-ink-3', className)} title="No data source yet">
      <Sparkles size={12} /> {label}
    </span>
  );
}

/** A value, or the Coming soon chip when it is null / undefined. */
export function OrSoon({value, children}: {value: unknown; children?: ReactNode}) {
  return value === null || value === undefined ? <ComingSoon /> : <>{children ?? String(value)}</>;
}

export function PermissionDenied({message = 'Your role does not include access to this page for the selected warehouse.', className}: {message?: string; className?: string}) {
  return (
    <Card className={cn('flex flex-col items-center py-14 text-center', className)}>
      <span className="grid size-12 place-items-center rounded-2xl bg-muted text-ink-3">
        <Lock size={22} />
      </span>
      <p className="mt-4 text-[1.05rem] font-semibold">You don’t have access</p>
      <p className="mt-1 max-w-md text-[0.88rem] text-ink-3">{message} Ask your warehouse admin if you need it.</p>
    </Card>
  );
}

/**
 * Pager. With `meta.total` (D8 numbered pages): page numbers, rows per page and
 * "Showing a–b of total". Without a total (cursor lists): a Load more button.
 */
export function Pager({
  meta,
  page,
  limit,
  onPage,
  onLimit,
  onLoadMore,
  loading,
  rowsShown,
  sizes = [10, 20, 50, 100],
}: {
  meta?: PageMeta;
  page: number;
  limit: number;
  onPage?: (p: number) => void;
  onLimit?: (n: number) => void;
  onLoadMore?: () => void;
  loading?: boolean;
  rowsShown?: number;
  sizes?: number[];
}) {
  const total = typeof meta?.total === 'number' ? meta.total : null;
  if (total === null) {
    if (!meta?.nextCursor || !onLoadMore) return null;
    return (
      <div className="flex justify-center py-4">
        <Button variant="soft" loading={loading} onClick={onLoadMore}>
          Load more
        </Button>
      </div>
    );
  }
  const pages = Math.max(1, Math.ceil(total / limit));
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = total === 0 ? 0 : Math.min(total, rowsShown !== undefined ? Math.max(from, from + rowsShown - 1) : page * limit);
  const nums = pageNumbers(page, pages);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-3 text-[0.84rem] text-ink-2">
      <p>
        {total === 0 ? 'No results' : <>Showing {from}–{to} of {total.toLocaleString('en-IN')}</>}
        {meta?.totalIsEstimate ? '+' : ''}
      </p>
      <div className="flex items-center gap-3">
        {onLimit ? (
          <label className="flex items-center gap-2">
            Rows per page
            <select value={limit} onChange={e => onLimit(Number(e.target.value))} className="h-8 rounded-lg border border-line bg-surface px-2">
              {sizes.map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <nav className="flex items-center gap-1" aria-label="Pages">
          <button type="button" disabled={page <= 1 || loading} onClick={() => onPage?.(page - 1)} className="grid size-8 place-items-center rounded-lg hover:bg-muted disabled:opacity-40" aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          {nums.map((n, i) =>
            n === null ? (
              <span key={`gap${i}`} className="px-1">
                …
              </span>
            ) : (
              <button key={n} type="button" disabled={loading} onClick={() => onPage?.(n)} aria-current={n === page ? 'page' : undefined} className={cn('h-8 min-w-8 rounded-lg px-2', n === page ? 'bg-brand font-semibold text-white' : 'hover:bg-muted')}>
                {n}
              </button>
            ),
          )}
          <button type="button" disabled={page >= pages || loading} onClick={() => onPage?.(page + 1)} className="grid size-8 place-items-center rounded-lg hover:bg-muted disabled:opacity-40" aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </nav>
      </div>
    </div>
  );
}

/** 1 … 4 5 [6] 7 8 … 20 */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({length: pages}, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1].filter(n => n >= 1 && n <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, i) => {
    if (i && n - sorted[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}

/** Download a backend export (CSV / PDF) with a busy state and an error toast. */
export function DownloadButton({path, options, label = 'Download', fallbackName, variant = 'outline', size = 'md'}: {path: string; options?: RequestOptions; label?: string; fallbackName?: string; variant?: 'outline' | 'soft' | 'primary'; size?: 'sm' | 'md'}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant={variant}
      size={size}
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await download(path, {...options, fallbackName});
        } catch (e) {
          toast.error('Download failed', errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}>
      {!busy ? <Download size={15} /> : null}
      {label}
    </Button>
  );
}
