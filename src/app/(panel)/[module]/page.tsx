'use client';
import {notFound, useParams} from 'next/navigation';
import {useMemo, useState} from 'react';
import {Download, Plus, Search, X} from 'lucide-react';
import {KpiCard} from '@/components/dashboard/KpiCard';
import {Button, Card, EmptyState, ErrorState, PageSkeleton, StatusBadge, Table, Td, Th, TONE_SOFT} from '@/components/ui/primitives';
import {Icon} from '@/components/ui/Icon';
import {Portal} from '@/components/ui/Modal';
import {MOCK_MODULES} from '@/constants/mockData';
import {cn, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast, useScope} from '@/store';
import type {ModuleRow} from '@/types';

export default function ModulePage() {
  const {module: slug} = useParams<{module: string}>();
  if (!MOCK_MODULES.some(m => m.slug === slug)) notFound();
  return <ModuleView slug={slug} />;
}

function ModuleView({slug}: {slug: string}) {
  const res = useResource(() => warehouseRepository.module(slug), [slug]);
  const scope = useScope(s => s.warehouse);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [added, setAdded] = useState<ModuleRow[]>([]);
  const [drawer, setDrawer] = useState(false);
  const [draft, setDraft] = useState<ModuleRow>({});
  const m = res.data;

  const allRows = useMemo(() => [...added, ...(m?.rows ?? [])], [added, m]);
  const statuses = useMemo(() => [...new Set(allRows.map(r => String(r.status ?? '')).filter(Boolean))], [allRows]);
  const rows = useMemo(
    () => allRows.filter(r => (status === 'all' || r.status === status) && (!q.trim() || Object.values(r).join(' ').toLowerCase().includes(q.trim().toLowerCase()))),
    [allRows, status, q],
  );

  const exportCsv = () => {
    if (!m) return;
    const csv = [m.columns.map(c => c.label).join(','), ...rows.map(r => m.columns.map(c => `"${String(r[c.key] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    Object.assign(document.createElement('a'), {href: url, download: `farmx-${slug}.csv`}).click();
    URL.revokeObjectURL(url);
  };

  const save = () => {
    if (!m) return;
    const first = m.columns[0]!.key;
    if (!String(draft[first] ?? '').trim()) {
      toast.error(`${m.columns[0]!.label} is required`);
      return;
    }
    const row: ModuleRow = {...Object.fromEntries(m.columns.map(c => [c.key, draft[c.key] ?? '—'])), status: draft.status || statuses[0] || 'New'};
    setAdded(a => [row, ...a]);
    setDrawer(false);
    setDraft({});
    toast.success(`${m.primaryAction} saved`, `${row[first]} added (mock — not sent to a server).`);
  };

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!m) return <PageSkeleton />;

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <span className={cn('grid size-12 place-items-center rounded-2xl', TONE_SOFT.orange)}>
          <Icon name={m.icon} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.5rem,2.4vw,2rem)] font-extrabold tracking-tight">{m.title}</h1>
          <p className="text-[0.92rem] text-ink-2">
            {m.subtitle} {scope !== 'all' ? <span className="font-medium text-brand">· filtered to selected warehouse</span> : null}
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv}>
          <Download size={16} /> Export
        </Button>
        <Button onClick={() => setDrawer(true)}>
          <Plus size={16} /> {m.primaryAction}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {m.kpis.map(k => (
          <KpiCard key={k.id} k={k} />
        ))}
      </div>

      <Card pad={false} className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 card-pad">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 sm:max-w-sm">
            <Search size={16} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${m.title.toLowerCase()}…`} aria-label="Search table" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {['all', ...statuses].map(s => (
              <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={cn('h-9 shrink-0 rounded-lg px-3 text-[0.82rem] font-semibold', status === s ? 'bg-brand-deep text-white' : 'bg-muted text-ink-2 hover:text-ink')}>
                {s === 'all' ? 'All' : s}
              </button>
            ))}
          </div>
        </div>
        {rows.length ? (
          <Table
            head={
              <tr>
                {m.columns.map(c => (
                  <Th key={c.key} className={c.align === 'right' ? 'text-right' : undefined}>
                    {c.label}
                  </Th>
                ))}
              </tr>
            }>
            {rows.map((r, i) => (
              <tr key={i} className="hover:bg-surface-2">
                {m.columns.map((c, ci) => (
                  <Td key={c.key} className={cn(c.align === 'right' && 'text-right', ci === 0 && 'font-semibold')}>
                    {c.badge ? <StatusBadge status={String(r[c.key])} /> : r[c.key]}
                  </Td>
                ))}
              </tr>
            ))}
          </Table>
        ) : (
          <EmptyState title="No records match" body="Clear the search or pick another status." />
        )}
        <div className="bg-table-head px-5 py-3 text-[0.82rem] text-ink-2">
          Showing {rows.length} of {allRows.length} records
        </div>
      </Card>

      {drawer ? (
        <Portal>
<div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={m.primaryAction}>
          <button aria-label="Close" className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <aside className="rise absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface shadow-pop">
            <div className="flex items-center justify-between border-b border-line p-5">
              <p className="text-[1.15rem] font-bold">{m.primaryAction}</p>
              <button onClick={() => setDrawer(false)} aria-label="Close" className="grid size-9 place-items-center rounded-lg hover:bg-muted">
                <X size={18} />
              </button>
            </div>
            <div className="thin-scroll flex-1 space-y-4 overflow-y-auto p-5">
              {m.columns.map(c =>
                c.badge ? (
                  <label key={c.key} className="block">
                    <span className="mb-1.5 block text-[0.82rem] font-semibold">{c.label}</span>
                    <select value={String(draft[c.key] ?? statuses[0] ?? '')} onChange={e => setDraft(d => ({...d, [c.key]: e.target.value}))} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[0.9rem] outline-none focus:border-brand">
                      {statuses.map(s => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label key={c.key} className="block">
                    <span className="mb-1.5 block text-[0.82rem] font-semibold">{c.label}</span>
                    <input value={String(draft[c.key] ?? '')} onChange={e => setDraft(d => ({...d, [c.key]: e.target.value}))} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[0.9rem] outline-none focus:border-brand" />
                  </label>
                ),
              )}
            </div>
            <div className="flex gap-3 border-t border-line p-5">
              <Button variant="outline" className="flex-1" onClick={() => setDrawer(false)}>
                Cancel
              </Button>
              <Button className="flex-1" onClick={save}>
                Save
              </Button>
            </div>
          </aside>
        </div>
</Portal>
      ) : null}
    </div>
  );
}
