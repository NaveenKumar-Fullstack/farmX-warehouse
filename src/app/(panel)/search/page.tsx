'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useRef, useState} from 'react';
import {ArrowDown, BellRing, CheckCheck, ChevronRight, Clock3, Search, Settings2} from 'lucide-react';
import {SubPageHeader} from '@/components/dashboard/Hero';
import {Card, EmptyState, PageSkeleton} from '@/components/ui/primitives';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {useWrite} from '@/components/dashboard/useWrite';
import {useLoad} from '@/api/useOp';
import {useKeyset} from '@/api/useKeyset';
import {useDashScope} from '@/components/dashboard/useDash';
import {cn} from '@/lib/hooks';
import {HIT_LABEL, panelRouteFor} from '@/lib/panelRoutes';
import {shellRepository as shell, type InboxItem} from '@/repositories/shell.repository';

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString('en-IN', {day: '2-digit', month: 'short'});
};
const critical = (n: InboxItem) => /^(HIGH|CRITICAL|URGENT)$/i.test(n.priority);

function NotificationRow({n, busy, onOpen}: {n: InboxItem; busy: boolean; onOpen: () => void}) {
  const body = (
    <>
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', critical(n) ? 'bg-red-soft text-red' : 'bg-orange-soft text-brand')}>
        <BellRing size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={cn('font-semibold', critical(n) && 'text-red')}>{n.title}</span>
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[0.74rem] font-medium text-ink-2">{n.category}</span>
        </span>
        {n.body ? <span className="mt-0.5 block truncate text-[0.84rem] text-ink-2">{n.body}</span> : null}
        <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[0.82rem] text-ink-3">
          <span className="inline-flex items-center gap-1">
            <Clock3 size={13} /> {ago(n.createdAt)}
          </span>
          {n.tags.map(t => (
            <span key={t}>• {t}</span>
          ))}
        </span>
      </span>
      {n.actionLabel ? <span className="rounded-md bg-red px-2.5 py-1 text-[0.76rem] font-semibold text-white">{n.actionLabel}</span> : null}
      {!n.read ? <span className="size-2 rounded-full bg-brand-deep" aria-label="Unread" /> : null}
      <ChevronRight size={17} className="text-ink-3" />
    </>
  );
  const cls = cn('flex w-full items-center gap-4 border-b border-line px-5 py-4 text-left last:border-0 hover:bg-surface-2', critical(n) && !n.read && 'bg-red-soft/40');
  // Only same-app paths are followed; anything else just marks the item read.
  return n.deepLink?.startsWith('/') ? (
    <Link href={n.deepLink} onClick={onOpen} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" disabled={busy} onClick={onOpen} className={cls}>
      {body}
    </button>
  );
}

function SearchView() {
  const params = useSearchParams();
  const {warehouseId} = useDashScope();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [term, setTerm] = useState(q.trim());
  const inputRef = useRef<HTMLInputElement>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const w = useWrite();

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const results = useLoad(sig => (term.length >= 2 ? shell.search(term, sig) : Promise.resolve([])), [term]);
  const counts = useLoad(sig => shell.unreadCount(warehouseId, sig), [warehouseId]);
  const inbox = useKeyset((cursor, sig) => shell.inbox({warehouseId, unread: unreadOnly || undefined, cursor}, sig), [warehouseId, unreadOnly]);
  const reload = () => {
    inbox.reload();
    counts.retry();
  };
  const open = (n: InboxItem) => {
    if (n.read) return;
    void w.run(() => shell.markRead(n.id), {reload});
  };
  const readAll = async () => {
    const r = await w.run(() => shell.markAllRead().then(() => true), {success: 'All caught up', reload});
    if (r) reload();
  };

  return (
    <>
      <SubPageHeader title="Search & Notifications" count={counts.data ? `${counts.data.unreadCount} unread` : undefined} subtitle="Find orders, batches, bins, receipts, vehicles and more across the warehouses you can open." />
      <div className="rise space-y-5">
        <Card className="bg-[linear-gradient(120deg,var(--surface),color-mix(in_srgb,var(--brand)_4%,var(--surface)))]">
          <label className="flex h-14 items-center gap-3 rounded-2xl border border-line bg-blue-soft px-4 focus-within:border-brand">
            <Search size={20} className="text-brand-deep" />
            <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Search CN, order, batch, QR, vehicle or invoice..." aria-label="Search" className="min-w-0 flex-1 bg-transparent text-[1.02rem] outline-none placeholder:text-ink-3" />
            <kbd className="hidden rounded-lg bg-surface px-2 py-1 font-mono text-[0.76rem] sm:block">Ctrl + K</kbd>
          </label>
          {term.length >= 2 ? (
            <div className="mt-3 overflow-hidden rounded-xl border border-line">
              {results.status === 'error' && !results.data ? (
                <ApiErrorState error={results.error} onRetry={results.retry} />
              ) : results.status === 'loading' ? (
                <p className="p-4 text-[0.86rem] text-ink-3">Searching…</p>
              ) : results.data?.length ? (
                results.data.map(r => (
                  <Link key={`${r.type}-${r.id}`} href={panelRouteFor(r.type, r.id, r.title)} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-surface-2">
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[0.74rem] font-semibold text-ink-2">{HIT_LABEL[r.type] ?? r.type}</span>
                    <span className="font-mono text-[0.86rem] font-semibold">{r.title}</span>
                    <span className="truncate text-[0.86rem] text-ink-2">{r.subtitle}</span>
                    <ChevronRight size={16} className="ml-auto text-ink-3" />
                  </Link>
                ))
              ) : (
                <p className="p-4 text-[0.86rem] text-ink-3">No match for “{term}”. Try an order, CN, batch or vehicle number.</p>
              )}
            </div>
          ) : (
            <p className="mt-3 text-[0.8rem] text-ink-3">Type at least 2 characters.</p>
          )}
        </Card>

        <Card pad={false} className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 card-pad">
            <div className="inline-flex rounded-xl bg-blue-soft p-1">
              {(
                [
                  [false, 'All', counts.data?.notifications],
                  [true, 'Unread', counts.data?.unreadCount],
                ] as const
              ).map(([v, label, n]) => (
                <button key={label} type="button" onClick={() => setUnreadOnly(v)} className={cn('inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[0.86rem] font-semibold', unreadOnly === v ? 'bg-brand-deep text-white' : 'text-ink-2')}>
                  {label} {n != null ? <span className={cn('rounded-md px-1.5 text-[0.72rem]', unreadOnly === v ? 'bg-white/20' : 'bg-surface')}>{n}</span> : null}
                </button>
              ))}
            </div>
            <button type="button" disabled={w.busy || !counts.data?.unreadCount} onClick={readAll} className="ml-auto inline-flex items-center gap-1.5 text-[0.86rem] font-semibold text-brand-deep disabled:opacity-50 dark:text-brand">
              <CheckCheck size={16} /> Mark all as read
            </button>
            <Link href="/account/notifications" aria-label="Notification settings" className="text-ink-3 hover:text-ink">
              <Settings2 size={18} />
            </Link>
          </div>
          {inbox.status === 'error' && !inbox.items.length ? (
            <ApiErrorState error={inbox.error} onRetry={inbox.retry} />
          ) : inbox.status === 'loading' && !inbox.items.length ? (
            <PageSkeleton />
          ) : inbox.items.length ? (
            inbox.items.map(n => <NotificationRow key={n.id} n={n} busy={w.busy} onOpen={() => open(n)} />)
          ) : (
            <EmptyState title={unreadOnly ? 'No unread notifications' : 'No notifications yet'} />
          )}
          <div className="flex items-center justify-between bg-surface-2 px-5 py-3 text-[0.82rem]">
            <span className="text-ink-2">Showing {inbox.items.length}</span>
            {inbox.next ? (
              <button type="button" disabled={inbox.status === 'loading'} onClick={inbox.loadMore} className="inline-flex items-center gap-1 font-semibold text-brand-deep dark:text-brand">
                Load more <ArrowDown size={14} />
              </button>
            ) : null}
          </div>
        </Card>
      </div>
    </>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SearchView />
    </Suspense>
  );
}
