'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {ArrowDown, CheckCheck, ChevronRight, Clock3, Megaphone, ScanLine, Search, Settings2, BellRing} from 'lucide-react';
import {SubPageHeader} from '@/components/dashboard/Hero';
import {Card, EmptyState, ErrorState, PageSkeleton, TONE_SOFT} from '@/components/ui/primitives';
import {Icon} from '@/components/ui/Icon';
import {cn, useHydrated, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast, useInbox} from '@/store';
import type {Notification} from '@/types';

function NotificationRow({n, read, onOpen}: {n: Notification; read: boolean; onOpen: () => void}) {
  return (
    <button onClick={onOpen} className={cn('flex w-full items-center gap-4 border-b border-line px-5 py-4 text-left last:border-0 hover:bg-surface-2', n.critical && 'bg-red-soft/40')}>
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', TONE_SOFT[n.tone])}>
        <Icon name={n.icon} size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={cn('font-semibold', n.critical && 'text-red')}>{n.title}</span>
          {!n.critical ? <span className={cn('rounded-md px-1.5 py-0.5 text-[0.74rem] font-medium', TONE_SOFT[n.tone])}>{n.tag}</span> : null}
        </span>
        {n.critical ? <span className="mt-1 inline-block rounded-md bg-red-soft px-2 py-0.5 text-[0.74rem] font-bold tracking-wider text-red uppercase">{n.tag}</span> : null}
        <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[0.82rem] text-ink-3">
          <span className={cn('inline-flex items-center gap-1', n.critical && 'text-red')}>
            <Clock3 size={13} /> {n.time}
          </span>
          {n.meta.map(m => (
            <span key={m}>• {m}</span>
          ))}
        </span>
      </span>
      {n.action ? <span className="rounded-md bg-red px-2.5 py-1 text-[0.76rem] font-semibold text-white">{n.action}</span> : null}
      {!read && n.unread ? <span className="size-2 rounded-full bg-brand-deep" aria-label="Unread" /> : null}
      <ChevronRight size={17} className="text-ink-3" />
    </button>
  );
}

function SearchView() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [scope, setScope] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);
  const notes = useResource(warehouseRepository.notifications);
  const results = useResource(() => (q.trim() || scope ? warehouseRepository.search(q, scope) : Promise.resolve([])), [q, scope]);
  const [tab, setTab] = useState<'notifications' | 'announcements'>('notifications');
  const [criticalFirst, setCriticalFirst] = useState(false);
  const [coldOnly, setColdOnly] = useState(false);
  const [more, setMore] = useState(false);
  const {read, markRead} = useInbox();
  const hydrated = useHydrated();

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

  const list = useMemo(() => {
    const src = (tab === 'notifications' ? notes.data?.notifications : notes.data?.announcements) ?? [];
    let out = coldOnly ? src.filter(n => /vaccine|cold|temp|°C/i.test(`${n.title} ${n.meta.join(' ')}`)) : src;
    if (criticalFirst) out = [...out].sort((a, b) => Number(!!b.critical) - Number(!!a.critical));
    return more ? out : out.slice(0, 5);
  }, [notes.data, tab, coldOnly, criticalFirst, more]);
  const total = tab === 'notifications' ? notes.data?.notifications.length ?? 0 : notes.data?.announcements.length ?? 0;

  return (
    <>
      <SubPageHeader title="Search & Notifications" count="46 Active" subtitle="Deep query across agricultural SKU manifests, weighbridge tickets, cold-chain units, and active fleet." />
      {notes.status === 'error' ? <ErrorState error={notes.error} onRetry={notes.retry} /> : !notes.data ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <Card className="bg-[linear-gradient(120deg,var(--surface),color-mix(in_srgb,var(--brand)_4%,var(--surface)))]">
            <label className="flex h-14 items-center gap-3 rounded-2xl border border-line bg-blue-soft px-4 focus-within:border-brand">
              <Search size={20} className="text-brand-deep" />
              <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Search CN, order, batch, QR, vehicle or invoice..." aria-label="Search" className="min-w-0 flex-1 bg-transparent text-[1.02rem] outline-none placeholder:text-ink-3" />
              <button onClick={() => toast.info('Scanner', 'Pair a Honeywell scanner to scan straight into search.')} className="hidden items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1 text-[0.8rem] font-medium sm:inline-flex">
                <ScanLine size={14} /> Scan
              </button>
              <kbd className="hidden rounded-lg bg-surface px-2 py-1 font-mono text-[0.76rem] sm:block">Ctrl + K</kbd>
            </label>
            {q.trim() || scope ? (
              <div className="mt-3 overflow-hidden rounded-xl border border-line">
                {results.status === 'loading' ? (
                  <p className="p-4 text-[0.86rem] text-ink-3">Searching…</p>
                ) : results.data?.length ? (
                  results.data.map(r => (
                    <Link key={`${r.type}-${r.code}`} href={r.href} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-surface-2">
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[0.74rem] font-semibold text-ink-2">{r.type}</span>
                      <span className="font-mono text-[0.86rem] font-semibold">{r.code}</span>
                      <span className="truncate text-[0.86rem] text-ink-2">{r.title}</span>
                      <ChevronRight size={16} className="ml-auto text-ink-3" />
                    </Link>
                  ))
                ) : (
                  <p className="p-4 text-[0.86rem] text-ink-3">No match for “{q}”. Try an order (ORD-10256), CN, batch or vehicle number.</p>
                )}
              </div>
            ) : null}
            <div className="mt-5 flex items-center justify-between text-[0.76rem]">
              <p className="font-semibold tracking-wider text-ink-2 uppercase">Quick search filters</p>
              <p className="hidden text-ink-3 sm:block">Select an operational scope to refine syntax</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {notes.data.filters.map(f => {
                const on = scope === f.id;
                return (
                  <button key={f.id} onClick={() => setScope(on ? undefined : f.id)} aria-pressed={on} className={cn('rounded-2xl border p-4 text-center transition', on ? 'border-brand bg-brand-soft' : 'border-transparent bg-blue-soft hover:border-line-strong')}>
                    <span className={cn('mx-auto grid size-11 place-items-center rounded-xl', TONE_SOFT[f.tone])}>
                      <Icon name={f.icon} size={20} />
                    </span>
                    <span className="mt-2 block font-semibold">{f.label}</span>
                    <span className="text-[0.76rem] text-ink-3">{f.sub}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card pad={false} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 card-pad">
              <div className="inline-flex rounded-xl bg-blue-soft p-1">
                {(
                  [
                    ['notifications', 'Notifications', BellRing, notes.data.notifications.length],
                    ['announcements', 'Announcements', Megaphone, notes.data.announcements.length],
                  ] as const
                ).map(([id, label, I, n]) => (
                  <button key={id} onClick={() => (setTab(id), setMore(false))} className={cn('inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[0.86rem] font-semibold', tab === id ? 'bg-brand-deep text-white' : 'text-ink-2')}>
                    <I size={15} /> {label} <span className={cn('rounded-md px-1.5 text-[0.72rem]', tab === id ? 'bg-white/20' : 'bg-surface')}>{n}</span>
                  </button>
                ))}
              </div>
              <button onClick={() => (markRead(notes.data!.notifications.map(n => n.id)), toast.success('All caught up'))} className="ml-auto inline-flex items-center gap-1.5 text-[0.86rem] font-semibold text-brand-deep dark:text-brand">
                <CheckCheck size={16} /> Mark all as read
              </button>
              <Link href="/settings" aria-label="Notification settings" className="text-ink-3 hover:text-ink">
                <Settings2 size={18} />
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-2 px-5 py-2 text-[0.8rem]">
              <span>
                <span className="text-ink-3">Showing:</span> <b>All Priority Inbound & Outbound Events</b>
              </span>
              <span className="flex gap-2">
                <button onClick={() => setCriticalFirst(v => !v)} aria-pressed={criticalFirst} className={cn('rounded-md px-2 py-0.5', criticalFirst ? 'bg-red-soft font-semibold text-red' : 'text-ink-2')}>
                  Critical First
                </button>
                <button onClick={() => setColdOnly(v => !v)} aria-pressed={coldOnly} className={cn('rounded-md px-2 py-0.5', coldOnly ? 'bg-blue-soft font-semibold text-blue' : 'text-ink-2')}>
                  Cold Chain Only
                </button>
              </span>
            </div>
            {list.length ? list.map(n => <NotificationRow key={n.id} n={n} read={hydrated && read.includes(n.id)} onOpen={() => (markRead([n.id]), toast.info(n.title, n.meta.join(' · ')))} />) : <EmptyState title="Nothing matches these filters" />}
            <div className="flex items-center justify-between bg-surface-2 px-5 py-3 text-[0.82rem]">
              <span className="text-ink-2">
                Displaying {list.length} of {total} unacknowledged alerts
              </span>
              {!more && total > 5 ? (
                <button onClick={() => setMore(true)} className="inline-flex items-center gap-1 font-semibold text-brand-deep dark:text-brand">
                  Load Archived Notifications <ArrowDown size={14} />
                </button>
              ) : null}
            </div>
          </Card>
        </div>
      )}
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
