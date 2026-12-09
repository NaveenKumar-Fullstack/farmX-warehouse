'use client';
import {useMemo, useState} from 'react';
import {AlarmClockOff, ArrowRight, Filter, ListFilter, RotateCcw, SlidersHorizontal} from 'lucide-react';
import {Donut} from '@/components/charts';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {OwnershipCards} from '@/components/dashboard/OwnershipCards';
import {Badge, Button, Card, CardHeader, ErrorState, PageSkeleton, Progress, Table, Td, Th, TONE_BG, TONE_HEX} from '@/components/ui/primitives';
import {cn, fmt, inr, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';

const PAGE = 3;

export default function OwnershipPage() {
  const res = useResource(warehouseRepository.ownership);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [sortDesc, setSortDesc] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const d = res.data;

  const vendors = useMemo(() => {
    const list = (d?.vendors ?? []).filter(v => !q.trim() || `${v.name} ${v.gstin} ${v.note}`.toLowerCase().includes(q.trim().toLowerCase()));
    return sortDesc ? [...list].sort((a, b) => b.ageing - a.ageing) : list;
  }, [d, q, sortDesc]);
  const pages = Math.max(1, Math.ceil(vendors.length / PAGE));
  const shown = vendors.slice((page - 1) * PAGE, page * PAGE);
  const total = d?.mix.reduce((s, x) => s + x.value, 0) ?? 0;
  const critical = d?.ageing.find(a => a.tone === 'red');

  return (
    <>
      <DashHero title="Ownership (SOR / Purchase)" subtitle="Sale-or-return and purchased stock, consignment ageing and vendor settlement." onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <OwnershipCards cards={d.cards} />

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader title="Ownership Mix" subtitle="Overall inventory share by custody title" action={<span className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-[0.78rem] font-medium text-ink-2"><SlidersHorizontal size={13} />Aggregated</span>} />
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <Donut slices={d.mix} center={fmt(total)} sub="TOTAL STOCK" size={180} thickness={26} />
                <ul className="w-full space-y-3">
                  {d.mix.map(m => (
                    <li key={m.label} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
                      <span className={cn('size-3 rounded-full', TONE_BG[m.tone])} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{m.label}</span>
                        <span className="text-[0.76rem] text-ink-3">{m.sub}</span>
                      </span>
                      <span className="text-right">
                        <b className="block">{Math.round((m.value / total) * 100)}%</b>
                        <span className="text-[0.74rem] text-ink-3">{fmt(m.value)} u</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 flex items-center justify-between text-[0.8rem]">
                <span className="text-ink-3">* Reconciled at gate entry scanning checkpoints</span>
                <button onClick={() => toast.info('Title audit logs', 'Opens once the audit API is connected.')} className="font-semibold text-brand-deep hover:underline dark:text-brand">
                  View Title Audit Logs
                </button>
              </div>
            </Card>
            <Card>
              <CardHeader title="Ageing & Return" subtitle="SOR contractual threshold tracking" action={critical ? <Badge tone="red"><AlarmClockOff size={13} />{fmt(critical.units)} Critical</Badge> : null} />
              <div className="space-y-3">
                {d.ageing.map(a => (
                  <div key={a.range} className={cn('rounded-xl p-3', a.tone === 'red' ? 'bg-red-soft' : 'bg-surface-2')}>
                    <div className="flex flex-wrap items-center gap-2 text-[0.88rem]">
                      <span className="size-2 rounded-full" style={{background: TONE_HEX[a.tone]}} />
                      <b className={a.tone === 'red' ? 'text-red' : ''}>{a.range}</b>
                      <span className={cn('rounded-md px-1.5 py-0.5 text-[0.74rem]', a.tone === 'red' ? 'bg-red/15 text-red' : a.tone === 'amber' ? 'bg-amber-soft text-amber' : 'bg-surface text-ink-2')}>{a.tag}</span>
                      <b className={cn('ml-auto', a.tone === 'red' && 'text-red')}>{fmt(a.units)} units</b>
                    </div>
                    <Progress value={a.pct * 1.4} color={TONE_HEX[a.tone]} className="mt-2.5 h-1.5" />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 text-[0.82rem]">
                <span className="text-ink-2">Vendor SLA auto-triggers debit notes upon day 91</span>
                <button onClick={() => toast.success('Return consignment drafted', '6,160 units staged for RTV review.')} className="inline-flex items-center gap-1 font-semibold text-brand-deep hover:underline dark:text-brand">
                  Initiate Return Consignment <ArrowRight size={14} />
                </button>
              </div>
            </Card>
          </div>

          <Card pad={false} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 card-pad">
              <div className="min-w-0 flex-1">
                <h3 className="text-[1.15rem] font-semibold">Ownership by Vendor</h3>
                <p className="text-[0.86rem] text-ink-3">SOR stock liability, settlement schedules, and reverse-logistics alerts</p>
              </div>
              <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 sm:w-72">
                <Filter size={15} className="text-ink-3" />
                <input value={q} onChange={e => (setQ(e.target.value), setPage(1))} placeholder="Filter vendor or SKU..." aria-label="Filter vendors" className="min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none" />
              </label>
              <button onClick={() => setSortDesc(s => !s)} aria-label="Sort by ageing" aria-pressed={sortDesc} className={cn('grid size-10 place-items-center rounded-xl border border-line', sortDesc && 'border-brand text-brand')}>
                <ListFilter size={17} />
              </button>
            </div>
            <Table
              head={
                <tr>
                  <Th>Vendor entity</Th>
                  <Th>Ownership type</Th>
                  <Th className="text-right">Stock value (₹)</Th>
                  <Th className="text-right">Ageing &gt; 60 days</Th>
                  <Th className="text-right">Return due</Th>
                  <Th className="text-center">Action</Th>
                </tr>
              }>
              {shown.map(v => (
                <tr key={v.id} className={cn(v.urgent ? 'bg-red-soft/50' : 'hover:bg-surface-2')}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg text-[0.86rem] font-bold', v.urgent ? 'bg-red-soft text-red' : 'bg-blue-soft text-blue')}>
                        {v.name.split(' ').map(w => w[0]).slice(0, 2).join('')}
                      </span>
                      <div>
                        <p className="text-[0.98rem] font-medium">{v.name}</p>
                        <p className="text-[0.78rem] text-ink-3">
                          GSTIN: {v.gstin} • {v.note}
                        </p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={v.type === 'SOR' ? 'blue' : 'purple'}>{v.type}</Badge>
                  </Td>
                  <Td className="text-right text-[0.98rem]">{inr(v.value)}</Td>
                  <Td className="text-right">
                    <span className={cn('rounded-md px-2 py-1 font-semibold', v.urgent ? 'text-red' : 'bg-blue-soft')}>{fmt(v.ageing)}</span>
                  </Td>
                  <Td className="text-right">{v.returnDue ? <Badge tone="red" solid>! {fmt(v.returnDue)}</Badge> : <span className="text-ink-3">–</span>}</Td>
                  <Td className="text-center">
                    {v.urgent ? (
                      <Button size="sm" variant="danger" onClick={() => toast.success('Gate pass created', `RTV for ${v.name}`)}>
                        Gate Pass RTV
                      </Button>
                    ) : (
                      <button onClick={() => toast.info(`Lots for ${v.name}`, v.note)} className="font-semibold text-brand-deep hover:underline dark:text-brand">
                        {v.action}
                      </button>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-table-head px-5 py-3 text-[0.82rem]">
              <span>
                Displaying {shown.length} of {d.vendorTotal} registered consignment vendors | Aggregate SOR liability: <b>{inr(d.liability)}</b>
              </span>
              <div className="flex items-center gap-1.5">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="rounded-lg border border-line bg-surface px-3 py-1.5 disabled:opacity-40">
                  Previous
                </button>
                {Array.from({length: pages}, (_, i) => i + 1).map(n => (
                  <button key={n} onClick={() => setPage(n)} aria-current={n === page} className={cn('size-8 rounded-lg', n === page ? 'bg-orange-soft font-semibold text-brand-deep' : 'hover:bg-muted')}>
                    {n}
                  </button>
                ))}
                <button disabled={page === pages} onClick={() => setPage(p => p + 1)} className="rounded-lg border border-line bg-surface px-3 py-1.5 disabled:opacity-40">
                  Next
                </button>
              </div>
            </div>
          </Card>

          <section className="flex flex-col gap-4 rounded-2xl border border-line bg-blue-soft card-pad sm:flex-row sm:items-center">
            <span className="brand-gradient grid size-12 shrink-0 place-items-center rounded-xl text-white">
              <RotateCcw size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[1.05rem] font-semibold">Automated RTV (Return To Vendor) Dispatch Protocol Active</p>
              <p className="text-[0.86rem] text-ink-2">VetCare Pharma has 1,240 vaccine units flagged past 90 days. Dock 4 is primed for reverse dispatch loading gate-pass.</p>
            </div>
            <Button
              disabled={authorized}
              onClick={() => {
                setAuthorized(true);
                toast.success('RTV dispatch authorized', 'Dock 4 gate-pass issued to VetCare Pharma.');
              }}>
              {authorized ? 'Authorized ✓' : 'Authorize RTV Dispatch ›'}
            </Button>
          </section>
        </div>
      )}
    </>
  );
}
