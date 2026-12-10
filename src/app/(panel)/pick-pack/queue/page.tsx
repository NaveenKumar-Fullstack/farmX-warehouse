'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {ArrowRight, Check, ChevronLeft, ChevronRight, Download, Search, Zap} from 'lucide-react';
import {PCheck, PickHeader, PickSelect, PickTabs, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {PRIORITY_TONE, TASK_TONE, type PickTask, type Priority, type TaskStatus} from '@/mocks/pickpack-picking.mock';
import {pickPackPickingRepository as repo} from '@/repositories/pickpack-picking.repository';
import {toast} from '@/store';

const PER_PAGE = 6;
const STATUS_OPTS = ['Status: All', 'Status: Assigned', 'Status: In Progress', 'Status: Completed'];
const PRIORITY_OPTS = ['Priority: All', 'Priority: Urgent', 'Priority: High', 'Priority: Standard'];
const after = (s: string) => s.split(': ')[1]!;

/** 1 2 3 … 21 style page list. */
function pageList(cur: number, total: number): (number | '…')[] {
  if (total <= 5) return Array.from({length: total}, (_, i) => i + 1);
  if (cur <= 3) return [1, 2, 3, '…', total];
  if (cur >= total - 2) return [1, '…', total - 2, total - 1, total];
  return [1, '…', cur, '…', total];
}

function downloadCsv(rows: PickTask[]) {
  const head = ['Task', 'Order', 'Payment', 'Product', 'Lines', 'Location', 'Batch', 'Priority', 'Status', 'Picker'];
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const csv = [head, ...rows.map(r => [r.id, r.order, 'Prepaid', r.product, r.lines, r.location, `FEFO · ${r.batch}`, r.priority, r.status, r.picker])].map(l => l.map(esc).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const a = Object.assign(document.createElement('a'), {href: url, download: `pick-list-${new Date().toISOString().slice(0, 10)}.csv`});
  a.click();
  URL.revokeObjectURL(url);
}

export default function PickListPage() {
  const router = useRouter();
  const res = useResource(repo.tasks);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(STATUS_OPTS[0]!);
  const [priority, setPriority] = useState(PRIORITY_OPTS[0]!);
  const [picker, setPicker] = useState('Picker: All');
  const [range, setRange] = useState('Today');
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const tasks = res.data;

  const pickers = useMemo(() => ['Picker: All', ...Array.from(new Set((tasks ?? []).map(t => t.picker))).map(p => `Picker: ${p}`)], [tasks]);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (tasks ?? []).filter(
      t =>
        (status === STATUS_OPTS[0] || t.status === (after(status) as TaskStatus)) &&
        (priority === PRIORITY_OPTS[0] || t.priority === (after(priority) as Priority)) &&
        (picker === 'Picker: All' || t.picker === after(picker)) &&
        (!s || [t.id, t.order, t.product, t.location, t.batch].some(v => v.toLowerCase().includes(s))),
    );
  }, [tasks, q, status, priority, picker]);

  if (res.status === 'error' && !tasks) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!tasks) return <PageSkeleton />;

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const cur = Math.min(page, pages);
  const rows = filtered.slice((cur - 1) * PER_PAGE, cur * PER_PAGE);
  const allOnPage = rows.length > 0 && rows.every(r => sel.includes(r.id));
  const toggle = (id: string, v: boolean) => setSel(s => (v ? [...s, id] : s.filter(x => x !== id)));
  const toggleAll = (v: boolean) => setSel(s => (v ? Array.from(new Set([...s, ...rows.map(r => r.id)])) : s.filter(x => !rows.some(r => r.id === x))));
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  const start = async (t: PickTask) => {
    if (t.status === 'Completed') return router.push(PP.review);
    setBusy(t.id);
    try {
      await repo.startTask(t.id);
      toast.success(t.status === 'In Progress' ? 'Task resumed' : 'Picking started', `${t.id} · ${t.product} — go to ${t.location}.`);
      router.push(`${PP.bin}?task=${t.id}`);
    } catch (e) {
      toast.error('Could not start task', (e as Error).message);
      setBusy(null);
    }
  };
  const startSelected = () => {
    const picked = tasks.filter(t => sel.includes(t.id));
    const next = picked.find(t => t.status !== 'Completed');
    if (!picked.length) return toast.error('No task selected', 'Tick a picking task in the list first.');
    if (!next) return toast.error('Nothing to start', 'The selected tasks are already completed.');
    if (picked.length > 1) toast.info(`${picked.length} tasks selected`, `Starting ${next.id} first; the rest stay in your queue.`);
    void start(next);
  };
  const exportCsv = () => {
    const out = sel.length ? filtered.filter(t => sel.includes(t.id)) : filtered;
    if (!out.length) return toast.error('Nothing to export', 'No tasks match the current filters.');
    downloadCsv(out);
    toast.success('Export ready', `${out.length} picking task${out.length === 1 ? '' : 's'} downloaded as CSV.`);
  };

  return (
    <div className="space-y-5">
      <PickHeader crumb="Pick List" title="Pick List" subtitle="Select an assigned picking task and open its order details." />
      <PickTabs />

      <section className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.02rem] font-bold">Assigned Picking Tasks</h2>
            <p className="mt-0.5 text-[0.84rem] text-ink-2">ERP prepaid orders allocated to this warehouse; earliest eligible expiry pallet is assigned automatically.</p>
          </div>
          <button type="button" onClick={startSelected} className={pbtn('orange', 'text-[0.86rem]')}>
            Start Selected Task <ArrowRight size={14} />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <label className="relative min-w-[220px] flex-1">
            <span className="sr-only">Search order, SKU or task ID</span>
            <Search size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={e => resetPage(setQ)(e.target.value)} placeholder="Search order, SKU or task ID" className="h-11 w-full rounded-xl border border-line-strong bg-surface pr-3 pl-10 text-[0.86rem] outline-none focus:border-brand" />
          </label>
          <PickSelect label="Status" value={status} options={STATUS_OPTS} onChange={resetPage(setStatus)} className="w-[150px]" />
          <PickSelect label="Priority" value={priority} options={PRIORITY_OPTS} onChange={resetPage(setPriority)} className="w-[150px]" />
          <PickSelect label="Picker" value={picker} options={pickers} onChange={resetPage(setPicker)} className="w-[145px]" />
          <PickSelect label="Date range" value={range} options={['Today', 'Yesterday', 'This week']} onChange={setRange} className="w-[104px]" />
          <button type="button" onClick={exportCsv} className={pbtn('white', 'px-4 text-[0.86rem]')}>
            <Download size={14} /> Export
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-[20px] border border-line bg-surface shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-[0.84rem]">
            <thead>
              <tr className="border-b border-line text-left text-[0.78rem] font-semibold text-ink-2">
                <th className="w-14 py-4 pl-6">
                  <PCheck checked={allOnPage} onChange={toggleAll}>
                    <span className="sr-only">Select all on this page</span>
                  </PCheck>
                </th>
                <th className="pr-3">Picking Task / Order</th>
                <th className="pr-3">Products &amp; Lines</th>
                <th className="pr-3">System-assigned Location</th>
                <th className="pr-3">Priority</th>
                <th className="pr-3">Picking Status</th>
                <th className="pr-6 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map(t => {
                  const label = t.status === 'Completed' ? 'View' : t.status === 'In Progress' ? 'Resume' : 'Start';
                  return (
                    <tr key={t.id} className={cn('border-b border-line last:border-0', sel.includes(t.id) && 'bg-orange-soft/50')}>
                      <td className="py-4 pl-6">
                        <PCheck checked={sel.includes(t.id)} onChange={v => toggle(t.id, v)}>
                          <span className="sr-only">Select {t.id}</span>
                        </PCheck>
                      </td>
                      <td className="pr-3">
                        <p className="font-semibold">{t.id}</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[0.76rem] whitespace-nowrap text-ink-2">
                          {t.order} · Prepaid <Check size={11} />
                        </p>
                      </td>
                      <td className="pr-3">
                        <p className="font-medium">{t.product}</p>
                        <p className="mt-0.5 text-[0.76rem] text-ink-2">{t.lines}</p>
                      </td>
                      <td className="pr-3">
                        <p className="font-medium">{t.location}</p>
                        <p className="mt-0.5 text-[0.76rem] text-ink-2">FEFO · {t.batch}</p>
                      </td>
                      <td className="pr-3">
                        <PTag tone={PRIORITY_TONE[t.priority]}>{t.priority}</PTag>
                      </td>
                      <td className="pr-3">
                        <PTag tone={TASK_TONE[t.status]}>{t.status}</PTag>
                      </td>
                      <td className="pr-6 text-center">
                        <button type="button" disabled={busy === t.id} onClick={() => void start(t)} className="inline-flex h-8 min-w-[70px] items-center justify-center gap-1 rounded-lg border border-brand/30 bg-orange-soft/60 px-3.5 text-[0.8rem] font-semibold text-brand transition hover:bg-orange-soft disabled:opacity-60">
                          {busy === t.id ? '…' : label} <ArrowRight size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-ink-2">
                    No picking tasks match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4">
          <p className="flex-1 text-[0.8rem] text-ink-2">
            Showing {rows.length} of {filtered.length} assigned tasks{sel.length ? ` · ${sel.length} selected` : ''}
          </p>
          <nav aria-label="Pagination" className="flex items-center gap-1 rounded-xl border border-line px-1.5 py-1 text-[0.8rem]">
            <button type="button" aria-label="Previous page" disabled={cur === 1} onClick={() => setPage(cur - 1)} className="grid size-7 place-items-center rounded-lg text-ink-2 hover:bg-muted disabled:opacity-40">
              <ChevronLeft size={14} />
            </button>
            {pageList(cur, pages).map((p, i) =>
              p === '…' ? (
                <span key={`e${i}`} className="px-1 text-ink-3">
                  …
                </span>
              ) : (
                <button key={p} type="button" aria-current={p === cur ? 'page' : undefined} onClick={() => setPage(p)} className={cn('grid h-7 min-w-7 place-items-center rounded-lg px-1.5', p === cur ? 'font-bold text-ink' : 'text-ink-2 hover:bg-muted')}>
                  {p}
                </button>
              ),
            )}
            <button type="button" aria-label="Next page" disabled={cur === pages} onClick={() => setPage(cur + 1)} className="grid size-7 place-items-center rounded-lg text-ink-2 hover:bg-muted disabled:opacity-40">
              <ChevronRight size={14} />
            </button>
          </nav>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-surface px-4 py-3.5 shadow-card">
        <span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-brand">
          <Zap size={15} />
        </span>
        <p className="flex-1 text-[0.88rem] font-semibold">Auto-allocation is active</p>
        <PTag tone="green">System-managed</PTag>
      </section>
    </div>
  );
}
