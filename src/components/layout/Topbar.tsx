'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useCallback, useEffect, useRef, useState} from 'react';
import {useTheme} from 'next-themes';
import {Bell, Check, ChevronDown, Laptop, Loader2, MapPin, Menu, Moon, ScanLine, Search, Settings, Sun} from 'lucide-react';
import {errorMessage, isAbort, isApiError} from '@/api/errors';
import {cn, useHydrated} from '@/lib/hooks';
import {HIT_LABEL, panelRouteFor} from '@/lib/panelRoutes';
import {shellRepository, type InboxItem, type ScanHit, type SearchHit} from '@/repositories/shell.repository';
import {toast, useAuth, useScope} from '@/store';
import {useWarehouseOptions} from '@/store/shell';

function useClickAway<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const on = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', on);
    document.addEventListener('keydown', key);
    return () => (document.removeEventListener('mousedown', on), document.removeEventListener('keydown', key));
  }, [open, close]);
  return ref;
}

/** Warehouse switcher from /v1/wms/me ("All warehouses" when canSeeAll). The choice is persisted. */
function WarehousePicker() {
  const {warehouse, setWarehouse} = useScope();
  const options = useWarehouseOptions();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickAway<HTMLDivElement>(open, close);
  const current = options.find(o => o.id === warehouse) ?? options[0];
  if (!current) return null;
  const single = options.length === 1;
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => !single && setOpen(o => !o)}
        aria-expanded={open}
        aria-label={`Warehouse: ${current.label}`}
        className={cn('inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[0.95rem] font-semibold shadow-card', !single && 'hover:border-line-strong')}>
        <MapPin size={15} className="text-brand" />
        <span className="max-w-[9rem] truncate sm:max-w-[16rem]">{current.label}</span>
        {!single ? <ChevronDown size={15} className="text-ink-3" /> : null}
      </button>
      {open ? (
        <div className="rise thin-scroll absolute left-0 top-12 z-40 max-h-[70vh] w-72 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
          {options.map(w => (
            <button key={w.id} onClick={() => (setWarehouse(w.id), setOpen(false))} className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-muted', warehouse === w.id && 'bg-brand-soft')}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.88rem] font-semibold">{w.label}</span>
                <span className="block truncate text-[0.76rem] text-ink-3">{w.hint}</span>
              </span>
              {warehouse === w.id ? <Check size={16} className="text-brand" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ThemeSwitch({compact}: {compact?: boolean}) {
  const {theme, setTheme} = useTheme();
  const hydrated = useHydrated();
  const opts = [
    {id: 'light', icon: Sun, label: 'Light'},
    {id: 'dark', icon: Moon, label: 'Dark'},
    {id: 'system', icon: Laptop, label: 'System'},
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
      {opts.map(o => {
        const on = hydrated && theme === o.id;
        return (
          <button key={o.id} role="radio" aria-checked={on} aria-label={o.label} onClick={() => setTheme(o.id)} className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[0.8rem] font-medium', on ? 'bg-surface text-brand shadow-card' : 'text-ink-3 hover:text-ink')}>
            <o.icon size={15} />
            {!compact ? o.label : null}
          </button>
        );
      })}
    </div>
  );
}

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
};

/** Bell: unread count (+ live stream), latest items, mark read / mark all read. */
export function Notifications() {
  const warehouseId = useScope(s => s.warehouse);
  const scopeId = warehouseId && warehouseId !== 'all' ? warehouseId : undefined;
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickAway<HTMLDivElement>(open, close);

  const refreshCount = useCallback(() => {
    shellRepository
      .unreadCount(scopeId)
      .then(r => setCount(r.unreadCount))
      .catch(() => undefined);
  }, [scopeId]);

  // Count now, then live: the stream pushes `unread_count` / `notification`; a slow poll covers a closed stream.
  useEffect(() => {
    refreshCount();
    const stop = shellRepository.stream(event => {
      if (event === 'unread_count' || event === 'notification') refreshCount();
      if (event === 'notification') setItems(null);
    });
    const poll = setInterval(refreshCount, 120_000);
    return () => (stop(), clearInterval(poll));
  }, [refreshCount]);

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    setError(null);
    shellRepository
      .inbox({warehouseId: scopeId, limit: 8}, ctrl.signal)
      .then(p => setItems(p.items))
      .catch(e => !isAbort(e) && setError(e));
    return () => ctrl.abort();
  }, [open, scopeId]);

  const markOne = async (n: InboxItem) => {
    if (n.read) return;
    setItems(list => list?.map(x => (x.id === n.id ? {...x, read: true} : x)) ?? null);
    setCount(c => Math.max(0, c - 1));
    await shellRepository.markRead(n.id).catch(() => refreshCount());
  };
  const markAll = async () => {
    try {
      await shellRepository.markAllRead();
      setItems(list => list?.map(x => ({...x, read: true})) ?? null);
      setCount(0);
    } catch (e) {
      toast.error('Could not mark as read', errorMessage(e));
    }
  };

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} aria-label={`Notifications${count ? `, ${count} unread` : ''}`} className="relative grid size-10 place-items-center rounded-xl text-ink-2 hover:bg-muted hover:text-ink">
        <Bell size={19} />
        {count ? <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[0.62rem] font-bold text-white ring-2 ring-surface">{count > 99 ? '99+' : count}</span> : null}
      </button>
      {open ? (
        <div className="rise absolute right-0 top-12 z-40 w-[22rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-line bg-surface shadow-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold">Notifications</p>
            {count ? (
              <button onClick={() => void markAll()} className="text-[0.8rem] font-semibold text-brand">
                Mark all as read
              </button>
            ) : null}
          </div>
          <div className="thin-scroll max-h-80 overflow-y-auto">
            {error ? (
              <p className="px-4 py-6 text-center text-[0.84rem] text-red">{errorMessage(error)}</p>
            ) : items === null ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2].map(i => (
                  <div key={i} className="skeleton h-10 rounded-lg" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-[0.84rem] text-ink-3">You’re all caught up.</p>
            ) : (
              items.map(n => (
                <button key={n.id} onClick={() => void markOne(n)} className="flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-surface-2">
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', !n.read ? 'bg-brand' : 'bg-transparent')} />
                  <span className="min-w-0">
                    <span className="line-clamp-2 block text-[0.85rem] font-medium">{n.title}</span>
                    {n.body ? <span className="line-clamp-2 block text-[0.78rem] text-ink-2">{n.body}</span> : null}
                    <span className="text-[0.74rem] text-ink-3">{ago(n.createdAt)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
          <Link href="/alerts" onClick={() => setOpen(false)} className="block py-3 text-center text-[0.84rem] font-semibold text-brand">
            View all notifications
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export function UserMenu() {
  const user = useAuth(s => s.user);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickAway<HTMLDivElement>(open, close);
  const name = user?.name ?? '';
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 hover:bg-muted">
        <span className="grid size-9 place-items-center rounded-full bg-[#111318] text-[0.88rem] font-bold text-white dark:bg-white dark:text-[#111318]">{user?.initials ?? name.charAt(0)}</span>
        <span className="hidden text-[0.9rem] font-semibold sm:block">{name}</span>
        <ChevronDown size={15} className="hidden text-ink-3 sm:block" />
      </button>
      {open ? (
        <div className="rise absolute right-0 top-12 z-40 w-64 rounded-2xl border border-line bg-surface p-3 shadow-pop">
          <p className="font-semibold">{name}</p>
          <p className="text-[0.8rem] text-ink-3">{user?.email}</p>
          <p className="text-[0.76rem] text-ink-3">{user?.role}</p>
          <div className="mt-3">
            <ThemeSwitch compact />
          </div>
          <Link href="/settings" onClick={() => setOpen(false)} className="mt-3 flex items-center gap-2 rounded-lg px-2 py-2 text-[0.86rem] hover:bg-muted">
            <Settings size={15} /> Appearance & settings
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/** Header search: live hits from /v1/wms/search (≥ 2 characters); Enter opens the search page. */
function HeaderSearch({inputRef}: {inputRef: React.RefObject<HTMLInputElement | null>}) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickAway<HTMLFormElement>(open, close);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setHits(null);
      setError(undefined);
      setBusy(false);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setBusy(true);
      shellRepository
        .search(term, ctrl.signal)
        .then(h => (setHits(h), setError(undefined)))
        .catch(e => !isAbort(e) && setError(errorMessage(e)))
        .finally(() => !ctrl.signal.aborted && setBusy(false));
    }, 250);
    return () => (clearTimeout(t), ctrl.abort());
  }, [q]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <form
      ref={ref}
      onSubmit={e => {
        e.preventDefault();
        if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
      className="relative mx-auto hidden h-11 w-full max-w-[36rem] items-center gap-2 rounded-full border border-line bg-surface px-4 shadow-card focus-within:border-brand md:flex">
      {busy ? <Loader2 size={16} className="animate-spin text-ink-3" /> : <Search size={16} className="text-ink-3" />}
      <input
        ref={inputRef}
        value={q}
        onChange={e => (setQ(e.target.value), setOpen(true))}
        onFocus={() => setOpen(true)}
        placeholder="Search SKU, batch, bin, GRN, order or vehicle..."
        aria-label="Search"
        className="h-full min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-ink-3"
      />
      <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[0.7rem] text-ink-3">⌘K</kbd>
      {open && q.trim().length >= 2 && (hits || error) ? (
        <div className="rise thin-scroll absolute left-0 right-0 top-12 z-40 max-h-96 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
          {error ? (
            <p className="px-3 py-4 text-center text-[0.84rem] text-red">{error}</p>
          ) : hits && hits.length === 0 ? (
            <p className="px-3 py-4 text-center text-[0.84rem] text-ink-3">No matches for “{q.trim()}”.</p>
          ) : (
            hits?.slice(0, 12).map(h => (
              <button type="button" key={`${h.type}:${h.id}`} onClick={() => go(panelRouteFor(h.type, h.id, h.title))} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-muted">
                <span className="w-24 shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-center text-[0.68rem] font-semibold uppercase text-ink-3">{HIT_LABEL[h.type] ?? h.type}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[0.86rem] font-medium">{h.title}</span>
                  <span className="block truncate text-[0.76rem] text-ink-3">{h.subtitle}</span>
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </form>
  );
}

/** Scan box: type or scan any code (QR, GRN, bin, vehicle…) → /v1/wms/scan, then labels/resolve. */
function ScanBox() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ScanHit | {kind: 'label'; label: unknown} | null>(null);
  const [error, setError] = useState<string>();
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickAway<HTMLDivElement>(open, close);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim();
    if (!c) return;
    setBusy(true);
    setError(undefined);
    setResult(null);
    try {
      setResult(await shellRepository.scan(c));
    } catch (err) {
      setError(isApiError(err) && err.status === 404 ? `Nothing found for “${c}”.` : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const hit = result && result.kind !== 'label' ? (result as ScanHit) : null;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} aria-label="Scan a code" aria-expanded={open} className="grid size-10 place-items-center rounded-xl text-ink-2 hover:bg-muted hover:text-ink">
        <ScanLine size={19} />
      </button>
      {open ? (
        <div className="rise absolute right-0 top-12 z-40 w-[20rem] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-line bg-surface p-3 shadow-pop">
          <form onSubmit={submit} className="flex gap-2">
            <input autoFocus value={code} onChange={e => setCode(e.target.value)} placeholder="Scan or type a code" aria-label="Code" className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-brand" />
            <button type="submit" disabled={busy} className="h-10 rounded-xl bg-brand px-3 text-[0.84rem] font-semibold text-white disabled:opacity-50">
              {busy ? <Loader2 size={16} className="animate-spin" /> : 'Find'}
            </button>
          </form>
          {error ? <p className="mt-3 text-[0.82rem] text-red">{error}</p> : null}
          {hit ? (
            <div className="mt-3 rounded-xl bg-surface-2 p-3 text-[0.84rem]">
              <p className="text-[0.7rem] font-semibold uppercase text-ink-3">{HIT_LABEL[hit.kind] ?? hit.kind}</p>
              <p className="font-mono font-semibold">{code.trim()}</p>
              <button onClick={() => (setOpen(false), router.push(panelRouteFor(hit.kind, hit.id, code.trim())))} className="mt-2 font-semibold text-brand hover:underline">
                Open
              </button>
            </div>
          ) : result?.kind === 'label' ? (
            <div className="mt-3 rounded-xl bg-surface-2 p-3 text-[0.84rem]">
              <p className="text-[0.7rem] font-semibold uppercase text-ink-3">Label</p>
              <pre className="thin-scroll mt-1 max-h-40 overflow-auto whitespace-pre-wrap text-[0.74rem]">{JSON.stringify((result as {label: unknown}).label, null, 2)}</pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function Topbar({onMenu}: {onMenu: () => void}) {
  const inputRef = useRef<HTMLInputElement>(null);

  // ⌘K / Ctrl+K focuses search
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:h-[72px] lg:px-8">
        <button onClick={onMenu} aria-label="Open menu" className="grid size-10 place-items-center rounded-xl text-ink hover:bg-muted lg:hidden">
          <Menu size={20} />
        </button>
        <WarehousePicker />
        <HeaderSearch inputRef={inputRef} />
        <div className="ml-auto flex items-center gap-1 sm:gap-2 md:ml-0">
          <Link href="/search" aria-label="Search" className="grid size-10 place-items-center rounded-xl text-ink-2 hover:bg-muted md:hidden">
            <Search size={19} />
          </Link>
          <ScanBox />
          <Notifications />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
