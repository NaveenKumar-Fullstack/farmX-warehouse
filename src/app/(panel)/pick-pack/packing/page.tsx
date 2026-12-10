'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useState, type ReactNode} from 'react';
import {ArrowLeftRight, BarChart3, Box, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, Clock, Download, Flame, Lock, MapPin, Monitor, Package, Printer, ScanLine, Timer, User, Zap} from 'lucide-react';
import {PCard, PCheck, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {pickpackPackingRepository as repo} from '@/repositories/pickpack-packing.repository';
import type {PackOrder, PackPriority, PackStation} from '@/mocks/pickpack-packing.mock';

type Chip = 'All' | PackPriority;

export default function PackingListPage() {
  const {status, data, error, retry} = useResource(repo.list);
  const router = useRouter();
  const [chip, setChip] = useState<Chip>('All');
  const [type, setType] = useState('All');
  const [dest, setDest] = useState('All');
  const [packer, setPacker] = useState('All');
  const [sel, setSel] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState<PackOrder[] | null>(null);
  const [stations, setStations] = useState<PackStation[] | null>(null);
  const [assign, setAssign] = useState<{kind: 'order' | 'station'; id?: string} | null>(null);

  const rows = useMemo(() => orders ?? data?.orders ?? [], [orders, data]);
  const stationRows = stations ?? data?.stations ?? [];
  const filtered = useMemo(
    () => rows.filter(o => (chip === 'All' || o.priority === chip) && (type === 'All' || o.orderType === type) && (dest === 'All' || o.destination === dest) && (packer === 'All' || (o.packer ?? 'Unassigned') === packer)),
    [rows, chip, type, dest, packer],
  );

  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;

  const counts = Object.fromEntries(data.groups.map(g => [g.priority, g.count])) as Record<PackPriority, number>;
  const destinations = ['All', ...new Set(rows.map(o => o.destination))];
  const packers = ['All', ...new Set(rows.map(o => o.packer ?? 'Unassigned'))];
  const active = stationRows.filter(s => s.status === 'Active').length;

  const exportCsv = () => {
    const list = sel.length ? filtered.filter(o => sel.includes(o.id)) : filtered;
    const head = ['Order ID', 'Picking Task', 'Priority', 'Order Type', 'Pick Completion', 'Totes', 'Cartons', 'Destination', 'Packer', 'ETA', 'Readiness'];
    const body = list.map(o => [o.id, o.task, o.priority, o.orderType, `${o.completion}%`, o.totes, o.cartons, `${o.destination} (${o.destCode})`, o.packer ?? 'Unassigned', o.eta, o.readiness]);
    const csv = [head, ...body].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    a.download = 'packing-list.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success('Export ready', `${list.length} order${list.length === 1 ? '' : 's'} exported to packing-list.csv`);
  };

  const openFirst = () => {
    const o = filtered.find(x => sel.includes(x.id) && x.action === 'open') ?? filtered.find(x => x.action === 'open');
    if (!o) return toast.info('No order ready', 'Assign a packer to an order first.');
    router.push(`${PP.station}?order=${o.id}`);
  };

  const confirmAssign = async (name: string) => {
    if (!assign) return;
    try {
      if (assign.kind === 'station' && assign.id) {
        const s = await repo.assignStation(assign.id, name);
        setStations(stationRows.map(x => (x.id === s.id ? s : x)));
        toast.success(`${s.name} assigned`, `${name} is now active at this station.`);
      } else {
        const ids = assign.id ? [assign.id] : sel.length ? sel : [];
        if (!ids.length) return toast.error('Select an order', 'Tick one or more orders to assign a packer.');
        const updated = await Promise.all(ids.map(id => repo.assignPacker(id, name)));
        setOrders(rows.map(o => updated.find(u => u.id === o.id) ?? o));
        toast.success('Packer assigned', `${name} → ${ids.join(', ')}`);
      }
      setAssign(null);
    } catch (e) {
      toast.error('Could not assign', (e as Error).message);
    }
  };

  const chips: {k: Chip; label: string}[] = [
    {k: 'All', label: `All Orders · ${data.total}`},
    {k: 'Urgent', label: `Urgent · ${counts.Urgent}`},
    {k: 'High', label: `High · ${counts.High}`},
    {k: 'Standard', label: `Standard · ${counts.Standard}`},
  ];

  return (
    <div className="space-y-5">
      <PickHeader crumb="Packing List" title="Packing List" subtitle="Manage orders ready for packing, assign packers, and move to QC for dispatch." />

      <div className="flex flex-wrap items-center gap-2.5 rounded-[20px] border border-line bg-surface p-3.5 shadow-card">
        {chips.map(c => (
          <button
            key={c.k}
            type="button"
            onClick={() => setChip(c.k)}
            aria-pressed={chip === c.k}
            className={cn(
              'h-9 rounded-lg border px-3.5 text-[0.82rem] font-medium transition',
              chip === c.k ? 'border-brand/60 bg-orange-soft text-brand' : c.k === 'Urgent' ? 'border-red/25 bg-red-soft/60 text-red' : c.k === 'High' ? 'border-[#f6c56b]/60 bg-[#fff6e0] text-[#b4570d]' : c.k === 'All' ? 'border-brand/30 text-brand' : 'border-line text-ink-2 hover:text-ink',
            )}>
            {c.label}
          </button>
        ))}
        <FilterSelect label="Order Type" value={type} options={['All', 'Prepaid', 'COD', 'B2B']} onChange={setType} />
        <FilterSelect label="Destination" value={dest} options={destinations} onChange={setDest} />
        <FilterSelect label="Packer" value={packer} options={packers} onChange={setPacker} />
        <button type="button" onClick={exportCsv} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3.5 text-[0.82rem] font-medium hover:border-brand">
          <Download size={14} /> Export
        </button>
      </div>

      {data.groups
        .filter(g => chip === 'All' || g.priority === chip)
        .map(g => {
          const list = filtered.filter(o => o.priority === g.priority);
          const all = list.length > 0 && list.every(o => sel.includes(o.id));
          return (
            <section key={g.priority} className="min-w-0 overflow-hidden rounded-[20px] border border-line bg-surface shadow-card">
              <div className={cn('flex flex-wrap items-center gap-2 px-4 py-3 text-[0.84rem]', g.priority === 'Urgent' ? 'bg-red-soft/50' : g.priority === 'High' ? 'bg-orange-soft/60' : '')}>
                {g.priority === 'Urgent' ? <Zap size={15} className="fill-red text-red" /> : g.priority === 'High' ? <Flame size={15} className="text-brand" /> : <Lock size={14} className="text-ink-2" />}
                <span className={cn('font-semibold', g.priority === 'Urgent' ? 'text-red' : g.priority === 'High' ? 'text-brand' : 'text-ink')}>{g.priority}</span>
                <span className="text-ink-2">
                  / {g.sla} · {g.count} orders
                </span>
                <PTag tone={g.tone} className="ml-auto">
                  {g.badge}
                </PTag>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-[0.8rem]">
                  <thead className="border-b border-line text-[0.74rem] text-ink-2">
                    <tr>
                      <th className="w-10 py-3 pl-4">
                        <PCheck checked={all} onChange={v => setSel(s => (v ? [...new Set([...s, ...list.map(o => o.id)])] : s.filter(id => !list.some(o => o.id === id))))} />
                      </th>
                      <th className="px-2 font-medium">Order ID</th>
                      <th className="px-2 font-medium">Products (Preview)</th>
                      <th className="px-2 font-medium">Pick Completion</th>
                      <th className="px-2 font-medium">Totes / Cartons</th>
                      <th className="px-2 font-medium">Destination</th>
                      <th className="px-2 font-medium">Assigned Packer</th>
                      <th className="px-2 font-medium">ETA</th>
                      <th className="px-2 font-medium">Packed Readiness</th>
                      <th className="px-4 text-center font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {list.map(o => (
                      <tr key={o.id} className={cn('transition', sel.includes(o.id) && 'bg-orange-soft/40')}>
                        <td className="py-4 pl-4">
                          <PCheck checked={sel.includes(o.id)} onChange={v => setSel(s => (v ? [...s, o.id] : s.filter(x => x !== o.id)))} />
                        </td>
                        <td className="px-2">
                          <p className="max-w-[3.6rem] leading-tight font-bold">{o.id}</p>
                          <p className="text-[0.72rem] text-ink-3">{o.task}</p>
                        </td>
                        <td className="px-2">
                          <span className="flex items-center gap-1.5">
                            {o.products.map(p => (
                              <span key={p} className={cn('grid size-7 place-items-center rounded-md border text-[0.64rem] font-bold', p === 'BX' ? 'border-line bg-muted text-ink-2' : p === 'GR' ? 'border-green/25 bg-green-soft text-[#128a5c]' : p === 'BG' || p === 'SP' ? 'border-purple/25 bg-purple-soft text-purple' : 'border-[#f6c56b]/60 bg-[#fff6e0] text-[#b4570d]')}>
                                {p}
                              </span>
                            ))}
                            <span className="grid h-7 min-w-7 place-items-center rounded-md bg-muted px-1 text-[0.68rem] font-semibold text-ink-2">+{o.more}</span>
                          </span>
                        </td>
                        <td className="px-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-green-soft px-2 py-1 text-[0.72rem] font-semibold text-[#128a5c]">
                            {o.completion === 100 ? <Check size={11} strokeWidth={3} /> : <Circle size={10} strokeWidth={3} />}
                            {o.completion}%
                          </span>
                        </td>
                        <td className="px-2 text-ink-2">
                          {o.totes} tote{o.totes > 1 ? 's' : ''} /<br />
                          {o.cartons} cartons
                        </td>
                        <td className="px-2">
                          <span className="flex items-start gap-1.5">
                            <MapPin size={13} className="mt-0.5 shrink-0 text-brand" />
                            <span>
                              <span className="block font-medium">{o.destination}</span>
                              <span className="text-[0.72rem] text-ink-3">{o.destCode}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-2">
                          {o.packer ? (
                            <span className="flex items-center gap-2">
                              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-orange-soft text-[0.6rem] font-bold text-brand">{initials(o.packer)}</span>
                              <span className="font-medium">{o.packer}</span>
                            </span>
                          ) : (
                            <span className="text-ink-3 italic">
                              —<br />
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className={cn('px-2 font-semibold whitespace-nowrap', o.priority === 'Urgent' ? 'text-red' : 'text-brand')}>{o.eta}</td>
                        <td className="px-2">
                          {o.readiness === 'Ready' ? (
                            <PTag tone="green" check>
                              Ready
                            </PTag>
                          ) : (
                            <PTag tone="amber">Almost Ready</PTag>
                          )}
                        </td>
                        <td className="px-4 text-center">
                          {o.action === 'open' ? (
                            <Link href={`${PP.station}?order=${o.id}`} className={pbtn('outline-orange', 'h-8 rounded-lg px-3 text-[0.76rem]')}>
                              Open Packing Task →
                            </Link>
                          ) : (
                            <button type="button" onClick={() => setAssign({kind: 'order', id: o.id})} className={pbtn('outline-orange', 'h-8 rounded-lg px-3 text-[0.76rem]')}>
                              Assign Packer →
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!list.length ? (
                      <tr>
                        <td colSpan={10} className="py-8 text-center text-ink-2">
                          No {g.priority.toLowerCase()} orders match these filters.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-[0.82rem] text-ink-2">
        <span>
          Showing {filtered.length} of {data.total} orders ({counts.Urgent} Urgent · {counts.High} High · {counts.Standard} Standard)
        </span>
        <nav aria-label="Pagination" className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1 shadow-card">
          <PageBtn label="Previous page" onClick={() => goPage(page - 1)} disabled={page === 1}>
            <ChevronLeft size={14} />
          </PageBtn>
          {[1, 2, 3].map(n => (
            <PageBtn key={n} label={`Page ${n}`} on={page === n} onClick={() => goPage(n)}>
              {n}
            </PageBtn>
          ))}
          <span className="px-1">…</span>
          <PageBtn label={`Page ${data.pages}`} on={page === data.pages} onClick={() => goPage(data.pages)}>
            {data.pages}
          </PageBtn>
          <PageBtn label="Next page" onClick={() => goPage(page + 1)} disabled={page === data.pages}>
            <ChevronRight size={14} />
          </PageBtn>
        </nav>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <PCard title="Packing Queue Summary" icon={<BarChart3 size={17} />}>
          <div className="grid grid-cols-2 gap-3">
            {data.summary.map(s => {
              const Icon = s.key === 'orders' ? Box : s.key === 'totes' ? Package : s.key === 'time' ? Timer : Clock;
              return (
                <div key={s.key} className="rounded-2xl border border-line bg-orange-soft/50 p-3.5">
                  <Icon size={15} className="text-brand" />
                  <p className="mt-2 text-[1.45rem] leading-none font-bold">{s.value}</p>
                  <p className="mt-1.5 text-[0.74rem] text-ink-2">{s.label}</p>
                </div>
              );
            })}
          </div>
        </PCard>

        <PCard
          title="Pack Station Availability"
          action={
            <PTag tone="green">
              {active} / {stationRows.length} Active
            </PTag>
          }>
          <ul className="space-y-1">
            {stationRows.map(s => (
              <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-1.5 text-[0.82rem]">
                <span className="flex min-w-0 items-center gap-2 truncate">
                  <Monitor size={14} className="shrink-0 text-ink-3" />
                  {s.name}
                </span>
                <span className={cn('flex items-center gap-1 text-[0.78rem]', s.status === 'Active' ? 'text-green' : 'text-ink-3')}>
                  <span className={cn('size-1.5 rounded-full', s.status === 'Active' ? 'bg-green' : 'bg-line-strong')} />
                  {s.status}
                </span>
                {s.packer ? (
                  <span className="min-w-[4.5rem] text-right text-ink-2">{s.packer}</span>
                ) : (
                  <button type="button" onClick={() => setAssign({kind: 'station', id: s.id})} className="min-w-[4.5rem] rounded-lg border border-brand/60 px-2.5 py-1 text-[0.76rem] font-semibold text-brand hover:bg-orange-soft">
                    Assign
                  </button>
                )}
              </li>
            ))}
          </ul>
        </PCard>

        <PCard title="Quick Actions" icon={<Zap size={16} />}>
          <div className="space-y-2.5">
            <button type="button" onClick={openFirst} className={pbtn('orange', 'h-10 w-full text-[0.84rem]')}>
              <Box size={15} /> Open Packing Task →
            </button>
            <QuickBtn icon={<User size={15} />} label="Assign Packer" onClick={() => setAssign({kind: 'order'})} />
            <QuickBtn icon={<ArrowLeftRight size={15} />} label="Move to QC" onClick={() => router.push(PP.qc)} />
            <QuickBtn icon={<Printer size={15} />} label="Print Packing Labels" onClick={() => window.print()} />
            <QuickBtn icon={<ScanLine size={15} />} label="Scan Tote / Carton" onClick={() => router.push(PP.scan)} />
          </div>
        </PCard>
      </div>

      <AssignModal
        key={assign ? `${assign.kind}-${assign.id ?? 'sel'}` : 'closed'}
        open={!!assign}
        onClose={() => setAssign(null)}
        packers={data.packers}
        title={assign?.kind === 'station' ? `Assign ${stationRows.find(s => s.id === assign.id)?.name ?? 'station'}` : assign?.id ? `Assign packer · ${assign.id}` : `Assign packer · ${sel.length} selected order${sel.length === 1 ? '' : 's'}`}
        initial={assign?.kind === 'order' && assign.id ? (rows.find(o => o.id === assign.id)?.packer ?? '') : ''}
        onConfirm={confirmAssign}
      />
    </div>
  );

  function goPage(n: number) {
    if (n < 1 || n > data!.pages) return;
    if (n !== 1) toast.info(`Page ${n}`, 'Demo data includes page 1 only.');
    else setPage(1);
  }
}

const initials = (n: string) =>
  n
    .split(/[\s.]+/)
    .filter(Boolean)
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

function FilterSelect({label, value, options, onChange}: {label: string; value: string; options: string[]; onChange: (v: string) => void}) {
  return (
    <span className="relative inline-flex">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="h-9 appearance-none rounded-lg border border-line bg-surface pr-8 pl-3 text-[0.82rem] font-medium outline-none focus:border-brand">
        {options.map(o => (
          <option key={o} value={o}>
            {label}: {o}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

function PageBtn({children, on, onClick, disabled, label}: {children: ReactNode; on?: boolean; onClick: () => void; disabled?: boolean; label: string}) {
  return (
    <button type="button" aria-label={label} aria-current={on ? 'page' : undefined} disabled={disabled} onClick={onClick} className={cn('grid h-7 min-w-7 place-items-center rounded-lg px-1.5 text-[0.8rem] disabled:opacity-40', on ? 'bg-muted font-bold text-ink' : 'hover:bg-muted')}>
      {children}
    </button>
  );
}

function QuickBtn({icon, label, onClick}: {icon: ReactNode; label: string; onClick: () => void}) {
  return (
    <button type="button" onClick={onClick} className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 text-[0.84rem] font-medium transition hover:border-brand">
      <span className="text-ink-2">{icon}</span>
      {label}
    </button>
  );
}

function AssignModal({open, onClose, packers, title, initial, onConfirm}: {open: boolean; onClose: () => void; packers: string[]; title: string; initial: string; onConfirm: (p: string) => Promise<void>}) {
  const [packer, setPacker] = useState(initial || packers[0]);
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} label="Assign packer" className="max-w-md">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-[1.02rem] font-bold">{title}</h2>
        <ModalClose onClick={onClose} />
      </div>
      <div className="space-y-2 p-5">
        <p className="text-[0.84rem] text-ink-2">Choose a packer:</p>
        <div className="grid grid-cols-2 gap-2">
          {packers.map(p => (
            <button key={p} type="button" onClick={() => setPacker(p)} aria-pressed={packer === p} className={cn('flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[0.84rem] transition', packer === p ? 'border-brand bg-orange-soft font-semibold text-brand' : 'border-line hover:border-brand')}>
              <span className="grid size-6 place-items-center rounded-full bg-orange-soft text-[0.6rem] font-bold text-brand">{initials(p)}</span>
              {p}
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
        <button type="button" onClick={onClose} className={pbtn('white', 'h-10')}>
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm(packer);
            setBusy(false);
          }}
          className={pbtn('orange', 'h-10')}>
          {busy ? 'Assigning…' : 'Assign'}
        </button>
      </div>
    </Modal>
  );
}
