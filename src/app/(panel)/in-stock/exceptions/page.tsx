'use client';
import {useEffect, useMemo, useState} from 'react';
import {BellPlus, ChevronLeft, ChevronRight, Download, RefreshCw, Search, SlidersHorizontal} from 'lucide-react';
import {Icon} from '@/components/ui/Icon';
import {Modal} from '@/components/ui/Modal';
import {PageHead} from '@/components/ui/PageHead';
import {Button, EmptyState, ErrorState, PageSkeleton, TONE_SOFT} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {ExceptionStatus, ExceptionType, StockException} from '@/types';

const PAGE = 4;
const TYPES: ExceptionType[] = ['Shortage', 'Excess', 'Damage', 'Expiry Risk'];
const TYPE_STYLE: Record<ExceptionType, {chip: string; dot: string; qty: string}> = {
  Shortage: {chip: 'bg-red-soft text-[#991b1b] dark:text-red', dot: 'bg-red', qty: 'text-red'},
  Damage: {chip: 'bg-red-soft text-[#991b1b] dark:text-red', dot: 'bg-red', qty: 'text-red'},
  Excess: {chip: 'bg-blue-soft text-[#1e3a8a] dark:text-[#9db8ff]', dot: 'bg-blue', qty: 'text-blue'},
  'Expiry Risk': {chip: 'bg-orange-soft text-[#9a3412] dark:text-orange', dot: 'bg-brand', qty: 'text-brand'},
};
const STATUS_DOT: Record<ExceptionStatus, string> = {Open: 'bg-brand', 'Under Review': 'bg-blue', Resolved: 'bg-green'};
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});

function ActionDialog({ex, resolutions, onClose, onDone}: {ex: StockException | null; resolutions: string[]; onClose: () => void; onDone: () => void}) {
  const [resolution, setResolution] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    setResolution(ex?.type === 'Damage' || ex?.type === 'Expiry Risk' ? resolutions[1] ?? '' : resolutions[0] ?? '');
    setNote('');
    setErr('');
  }, [ex, resolutions]);
  if (!ex) return null;
  const review = ex.status === 'Under Review';
  const submit = async (status: ExceptionStatus) => {
    if (status === 'Resolved' && note.trim().length < 5) return setErr('Add a short note for the audit log (5+ characters).');
    setBusy(true);
    try {
      await warehouseRepository.ledger.updateException(ex.id, {status, resolution: status === 'Resolved' ? resolution : undefined, note: note.trim() ? `${ex.note} · ${note.trim()}` : ex.note});
      toast.success(status === 'Resolved' ? 'Exception resolved' : status === 'Under Review' ? 'Sent for review' : 'Exception reopened', `${ex.id} · ${ex.sku}`);
      onDone();
    } catch (e) {
      toast.error('Could not update', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const s = TYPE_STYLE[ex.type];
  return (
    <Modal open onClose={onClose} label={review ? 'Review exception' : 'Resolve exception'} className="max-w-md p-6">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-[1.15rem] font-semibold">{review ? 'Review' : 'Resolve'} {ex.id}</p>
        <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.78rem] font-semibold', s.chip)}>
          <span className={cn('size-1.5 rounded-full', s.dot)} /> {ex.type}
        </span>
      </div>
      <p className="mt-1 text-[0.88rem] text-ink-2">
        {ex.sku} · {ex.product} · Batch {ex.batch} · Qty <b className={s.qty}>{fmt(ex.qty)}</b>
      </p>
      <p className="mt-3 rounded-xl bg-surface-2 p-3 text-[0.88rem]">{ex.note}</p>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-[0.86rem] font-semibold">Resolution</span>
        <select value={resolution} onChange={e => setResolution(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 outline-none focus:border-brand">
          {resolutions.map(r => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label className="mt-3 block">
        <span className="mb-1.5 block text-[0.86rem] font-semibold">Note</span>
        <textarea value={note} onChange={e => (setNote(e.target.value.slice(0, 200)), setErr(''))} rows={3} placeholder="e.g. Recounted with supervisor, stock adjusted." className={cn('w-full resize-none rounded-xl border bg-surface-2 p-3 text-[0.9rem] outline-none focus:border-brand', err ? 'border-red' : 'border-line')} />
        {err ? <span className="text-[0.78rem] text-red">{err}</span> : null}
      </label>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {review ? (
          <Button variant="outline" disabled={busy} onClick={() => submit('Open')}>
            Reopen
          </Button>
        ) : (
          <Button variant="outline" disabled={busy} onClick={() => submit('Under Review')}>
            Send for review
          </Button>
        )}
        <Button loading={busy} onClick={() => submit('Resolved')}>
          {review ? 'Approve & resolve' : 'Resolve'}
        </Button>
      </div>
    </Modal>
  );
}

function RaiseDialog({open, skus, onClose, onDone}: {open: boolean; skus: {sku: string; name: string}[]; onClose: () => void; onDone: () => void}) {
  const blank = {sku: '', batch: '', type: 'Shortage' as ExceptionType, qty: '', note: ''};
  const [f, setF] = useState(blank);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setF(blank);
      setErr({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const submit = async () => {
    const e: Record<string, string> = {};
    if (!f.sku) e.sku = 'Pick the SKU';
    if (!/^[A-Z0-9-]{3,12}$/.test(f.batch)) e.batch = 'Enter the batch number';
    if (!(Number(f.qty) > 0)) e.qty = 'Quantity must be above 0';
    if (f.note.trim().length < 5) e.note = 'Describe what was found';
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const x = await warehouseRepository.ledger.raiseException({sku: f.sku, product: skus.find(s => s.sku === f.sku)?.name ?? f.sku, batch: f.batch, type: f.type, qty: Math.floor(Number(f.qty)), note: f.note.trim()});
      toast.success('Exception raised', `${x.id} · ${x.type} ${x.qty}`);
      onDone();
    } catch (x) {
      toast.error('Could not raise exception', (x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const cls = (k: string) => cn('h-11 w-full rounded-xl border bg-surface-2 px-3 outline-none focus:border-brand', err[k] ? 'border-red' : 'border-line');
  const E = ({k}: {k: string}) => (err[k] ? <span className="text-[0.76rem] text-red">{err[k]}</span> : null);
  return (
    <Modal open={open} onClose={onClose} label="Raise new exception" className="max-w-md p-6">
      <p className="text-[1.15rem] font-semibold">Raise New Exception</p>
      <div className="mt-4 space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-[0.86rem] font-semibold">SKU / product</span>
          <select value={f.sku} onChange={e => setF({...f, sku: e.target.value})} className={cls('sku')}>
            <option value="">Select SKU…</option>
            {skus.map(s => (
              <option key={s.sku} value={s.sku}>
                {s.sku} — {s.name}
              </option>
            ))}
          </select>
          <E k="sku" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[0.86rem] font-semibold">Batch no.</span>
            <input value={f.batch} onChange={e => setF({...f, batch: e.target.value.toUpperCase()})} placeholder="B24001" className={cls('batch')} />
            <E k="batch" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.86rem] font-semibold">Quantity</span>
            <input type="number" min={1} value={f.qty} onChange={e => setF({...f, qty: e.target.value})} className={cls('qty')} />
            <E k="qty" />
          </label>
        </div>
        <div>
          <span className="mb-1.5 block text-[0.86rem] font-semibold">Exception type</span>
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map(t => (
              <button key={t} onClick={() => setF({...f, type: t})} aria-pressed={f.type === t} className={cn('h-10 rounded-xl border text-[0.86rem] font-semibold', f.type === t ? 'border-brand bg-brand-soft text-brand' : 'border-line')}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-[0.86rem] font-semibold">What was found</span>
          <textarea value={f.note} onChange={e => setF({...f, note: e.target.value.slice(0, 200)})} rows={3} className={cn('w-full resize-none rounded-xl border bg-surface-2 p-3 outline-none focus:border-brand', err.note ? 'border-red' : 'border-line')} />
          <E k="note" />
        </label>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={busy} onClick={submit}>
          Raise exception
        </Button>
      </div>
    </Modal>
  );
}

export default function StockExceptionsPage() {
  const res = useResource(warehouseRepository.ledger.exceptions);
  const [tab, setTab] = useState<'all' | ExceptionType>('all');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | ExceptionStatus>('all');
  const [filters, setFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [act, setAct] = useState<StockException | null>(null);
  const [raise, setRaise] = useState(false);
  const d = res.data;

  useEffect(() => setPage(1), [tab, q, status]);
  const all = useMemo(() => d?.rows ?? [], [d]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return all.filter(e => (tab === 'all' || e.type === tab) && (status === 'all' || e.status === status) && (!n || `${e.sku} ${e.product} ${e.batch}`.toLowerCase().includes(n)));
  }, [all, tab, q, status]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const active = all.filter(e => e.status !== 'Resolved');
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const tabs: {id: 'all' | ExceptionType; label: string; n: number}[] = [{id: 'all', label: 'All', n: active.length}, ...TYPES.map(t => ({id: t, label: t, n: active.filter(e => e.type === t).length}))];

  const exportLog = () => {
    const csv = [['ID', 'SKU', 'Product', 'Batch', 'Type', 'Qty', 'Raised on', 'Status', 'Resolution', 'Note'], ...all.map(e => [e.id, e.sku, e.product, e.batch, e.type, e.qty, e.raisedOn, e.status, e.resolution ?? '', e.note])].map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    Object.assign(document.createElement('a'), {href: url, download: 'farmx-stock-exceptions.csv'}).click();
    URL.revokeObjectURL(url);
    toast.success('Exception log exported', `${all.length} entries`);
  };

  return (
    <div className="rise space-y-5">
      <PageHead back={{href: '/in-stock/products', label: 'Back to product details'}} title="Stock Exceptions" badge={<span className="rounded-full bg-red-soft px-2.5 py-0.5 text-[0.78rem] font-semibold text-[#991b1b] dark:text-red">{active.length} Active Discrepancies</span>}>
        <div className="flex gap-2">
          <button onClick={exportLog} className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-soft px-3.5 text-[0.88rem] font-semibold hover:brightness-95">
            <Download size={16} /> Export Log
          </button>
          <Button onClick={() => setRaise(true)}>
            <BellPlus size={16} /> Raise New Exception
          </Button>
        </div>
      </PageHead>

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <div role="tablist" className="no-scrollbar flex gap-2 overflow-x-auto">
          {tabs.map(t => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn('inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-[0.9rem] font-semibold transition', tab === t.id ? 'brand-gradient text-white' : 'bg-surface-2 text-ink-2 hover:text-ink')}>
              {t.label}
              <span className={cn('rounded-full px-1.5 text-[0.74rem]', tab === t.id ? 'bg-white/25' : 'text-ink-3')}>{t.n}</span>
            </button>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <label className="flex h-11 min-w-0 flex-[1_1_260px] items-center gap-3 rounded-xl bg-surface-2 px-4 sm:max-w-md">
            <Search size={17} className="text-ink-2" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU or Product..." aria-label="Search exceptions" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
          </label>
          <span className="flex-1" />
          <div className="relative">
            <button onClick={() => setFilters(v => !v)} aria-expanded={filters} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-3.5 text-[0.88rem] font-semibold">
              <SlidersHorizontal size={16} /> Filters {status !== 'all' ? <span className="size-2 rounded-full bg-brand" /> : null}
            </button>
            {filters ? (
              <div className="pop-in absolute right-0 z-20 mt-2 w-52 rounded-2xl border border-line bg-surface p-2 shadow-pop">
                <p className="px-2 py-1 text-[0.72rem] font-semibold tracking-wider text-ink-3 uppercase">Status</p>
                {(['all', 'Open', 'Under Review', 'Resolved'] as const).map(s => (
                  <button key={s} onClick={() => (setStatus(s), setFilters(false))} className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[0.88rem] hover:bg-muted', status === s && 'font-semibold text-brand')}>
                    {s !== 'all' ? <span className={cn('size-2 rounded-full', STATUS_DOT[s])} /> : null}
                    {s === 'all' ? 'All statuses' : s}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button onClick={() => (res.retry(), toast.info('Exceptions refreshed'))} aria-label="Refresh" className="grid size-10 place-items-center rounded-xl bg-blue-soft/70">
            <RefreshCw size={16} className={cn(res.status === 'loading' && 'animate-spin')} />
          </button>
        </div>

        {shown.length ? (
          <div className="thin-scroll mt-4 overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-[0.9rem]">
              <thead className="bg-table-head text-[0.76rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="px-4 py-3 text-center">#</th>
                  <th className="px-4 py-3">SKU / Product</th>
                  <th className="px-4 py-3">Batch No.</th>
                  <th className="px-4 py-3">Exception Type</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3">Raised On</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((e, i) => {
                  const s = TYPE_STYLE[e.type];
                  return (
                    <tr key={e.id} className="hover:bg-surface-2">
                      <td className="px-4 py-3.5 text-center text-ink-2">{(page - 1) * PAGE + i + 1}</td>
                      <td className="px-4 py-3.5">
                        <span className="block text-[1rem] font-semibold">{e.sku}</span>
                        <span className="text-[0.82rem] text-ink-2">{e.product}</span>
                      </td>
                      <td className="px-4 py-3.5 font-medium">{e.batch}</td>
                      <td className="px-4 py-3.5">
                        <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.78rem] font-semibold', s.chip)}>
                          <span className={cn('size-1.5 rounded-full', s.dot)} /> {e.type}
                        </span>
                      </td>
                      <td className={cn('px-4 py-3.5 text-right font-bold', s.qty)}>{fmt(e.qty)}</td>
                      <td className="px-4 py-3.5 text-ink-2">{dmy(e.raisedOn)}</td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-2 px-2 py-0.5 text-[0.8rem] font-semibold">
                          <span className={cn('size-1.5 rounded-full', STATUS_DOT[e.status])} /> {e.status}
                        </span>
                        {e.resolution ? <span className="mt-0.5 block max-w-44 truncate text-[0.74rem] text-ink-3">{e.resolution}</span> : null}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {e.status === 'Resolved' ? (
                          <span className="text-[0.84rem] font-semibold text-green">Closed</span>
                        ) : (
                          <button onClick={() => setAct(e)} className="brand-gradient h-8 rounded-md px-3 text-[0.84rem] font-semibold text-white hover:brightness-105">
                            {e.status === 'Under Review' ? 'Review' : 'Resolve'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No exceptions here" body="Change the tab, search or status filter." />
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3 text-[0.86rem]">
          <p className="flex-1 text-ink-2">
            Showing <b className="text-ink">{shown.length}</b> of <b className="text-ink">{rows.length}</b> exceptions
          </p>
          <nav aria-label="Pages" className="flex items-center gap-1.5">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page" className="grid size-8 place-items-center rounded-lg bg-surface-2 disabled:opacity-40">
              <ChevronLeft size={15} />
            </button>
            {Array.from({length: pages}, (_, k) => k + 1).map(n => (
              <button key={n} onClick={() => setPage(n)} aria-current={page === n ? 'page' : undefined} className={cn('grid size-8 place-items-center rounded-lg font-semibold', page === n ? 'brand-gradient text-white' : 'text-ink-2 hover:bg-muted')}>
                {n}
              </button>
            ))}
            <button disabled={page === pages} onClick={() => setPage(p => p + 1)} aria-label="Next page" className="grid size-8 place-items-center rounded-lg bg-blue-soft disabled:opacity-40">
              <ChevronRight size={15} />
            </button>
          </nav>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        {d.insights.map(c => (
          <div key={c.id} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', TONE_SOFT[c.tone])}>
              <Icon name={c.icon} size={20} />
            </span>
            <span>
              <span className="block text-[1.05rem] font-semibold">{c.title}</span>
              <span className="text-[0.86rem] text-ink-2">{c.body}</span>
            </span>
          </div>
        ))}
      </div>

      {act ? <ActionDialog ex={act} resolutions={d.resolutions} onClose={() => setAct(null)} onDone={() => (setAct(null), res.retry())} /> : null}
      <RaiseDialog open={raise} skus={d.skus} onClose={() => setRaise(false)} onDone={() => (setRaise(false), res.retry())} />
    </div>
  );
}
