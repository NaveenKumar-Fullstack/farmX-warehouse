'use client';
import {useMemo, useState} from 'react';
import {AlertTriangle, ArrowUpDown, Banknote, BellRing, CalendarDays, CheckCircle2, CircleAlert, CreditCard, Download, ExternalLink, Eye, Gauge, Hourglass, Lock, ShieldCheck, SlidersHorizontal, Split} from 'lucide-react';
import {Box, OpsHead, Pager, Tag, downloadCsv, rupee, usePaged} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Row = OpsDb['payments']['rows'][number];
type Tab = 'all' | 'Prepaid' | 'Credit' | 'Locked' | 'refund';
const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red'> = {Cleared: 'green', Approved: 'blue', Partial: 'amber', Hold: 'red'};

export default function PaymentCreditPage() {
  const {data: d, update, status, error, retry} = useOps('payments');
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [terms, setTerms] = useState('all');
  const [riskSort, setRiskSort] = useState(false);
  const [size, setSize] = useState(5);
  const [selId, setSelId] = useState('ORD-25011847');
  const [ledger, setLedger] = useState(false);
  const [checking, setChecking] = useState(false);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    const list = (d?.rows ?? []).filter(r => (tab === 'all' || (tab === 'refund' ? r.refund : r.kind === tab)) && (terms === 'all' || r.terms.startsWith(terms)) && (!n || `${r.id} ${r.inv} ${r.customer} ${r.custId}`.toLowerCase().includes(n)));
    return riskSort ? [...list].sort((a, b) => b.util - a.util) : list;
  }, [d, tab, q, terms, riskSort]);
  const pg = usePaged(rows, size, `${tab}${q}${terms}${riskSort}${size}`);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const sel = d.rows.find(r => r.id === selId) ?? d.rows[0]!;
  const by = (k: string) => d.rows.filter(r => r.kind === k);
  const sum = (rs: Row[]) => rs.reduce((t, r) => t + r.amount, 0);
  const used = (r: Row) => Math.round((r.util / 100) * r.limit);
  const breach = Math.max(used(sel) - sel.limit, 0);

  const approveExtension = () => {
    if (sel.status !== 'Hold') return toast.info('No credit block on this order');
    update(x => ({...x, rows: x.rows.map(r => (r.id === sel.id ? {...r, limit: r.limit + 50000, status: 'Approved', kind: 'Credit', termNote: `1-time extension +₹50,000 approved`} : r))}));
    toast.success('Limit extension approved', `${sel.id} released for picking · new limit ${rupee(sel.limit + 50000)}`);
  };
  const runRisk = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      const breaches = d.rows.filter(r => r.kind !== 'Prepaid' && r.util > 100 && r.status !== 'Hold');
      if (breaches.length) update(x => ({...x, rows: x.rows.map(r => (breaches.some(b => b.id === r.id) ? {...r, status: 'Hold', kind: 'Locked'} : r))}));
      toast.success('Risk auto-check complete', `${d.rows.filter(r => r.kind !== 'Prepaid').length} credit orders scanned · ${breaches.length} new holds`);
    }, 900);
  };
  const kpis = [
    {k: 'Prepaid', title: 'Prepaid Cleared', sub: 'Ready for Dispatch', badge: '100% SLA', icon: Banknote, tone: 'green', amount: sum(by('Prepaid')), foot: 'Reconciled against Razorpay & NEFT', footIcon: CheckCircle2},
    {k: 'Credit', title: 'Credit / Postpaid Active', sub: 'Under Facility', badge: 'Net 15/30', icon: CreditCard, tone: 'blue', amount: sum(by('Credit')), foot: `Average credit usage: ${d.kpis.avgCredit}`, footIcon: Gauge},
    {k: 'Split', title: 'Split / Advance Hold', sub: 'Partial Match', badge: 'Awaiting Remainder', icon: Split, tone: 'amber', amount: sum(by('Split')), foot: 'Balance due at farm gate unload', footIcon: Hourglass},
    {k: 'Locked', title: 'Credit Breach Hold', sub: 'WMS Pick Blocked', badge: 'Action Req.', icon: Lock, tone: 'red', amount: sum(by('Locked')), foot: 'Requires Credit Officer Override', footIcon: AlertTriangle},
  ] as const;

  return (
    <div className="rise space-y-5">
      <OpsHead
        crumbs={['Core Operations', 'Order Fulfilment', 'Payment & Credit']}
        title="Payment & Credit Status"
        badge={<span className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.74rem] font-semibold">{d.node}</span>}
        subtitle="Monitor customer credit limits, reconcile prepaid vs. postpaid terms, clear credit-blocked orders, and process settlement releases."
        actions={
          <div className="flex flex-col items-end gap-2">
            <div className="flex gap-2">
              <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-soft px-3 text-[0.86rem] font-semibold">
                <CalendarDays size={15} /> {d.period}
              </span>
              <button onClick={() => (downloadCsv('farmx-financial-ledger.csv', ['Order', 'Invoice', 'Customer', 'Customer ID', 'Amount', 'Advance', 'Terms', 'Utilization %', 'Limit', 'Status'], d.rows.map(r => [r.id, r.inv, r.customer, r.custId, r.amount, r.advance, r.terms, r.util, r.limit, r.status])), toast.success('Ledger exported'))} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-soft px-3 text-[0.86rem] font-semibold">
                <Download size={15} /> Export Financial Ledger
              </button>
            </div>
            <button onClick={runRisk} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#b23a0b] px-3 text-[0.86rem] font-semibold text-white">
              <ShieldCheck size={15} className={cn(checking && 'animate-pulse')} /> {checking ? 'Checking…' : 'Run Risk Auto-Check'}
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(k => (
          <button key={k.k} onClick={() => setTab(k.k === 'Split' ? 'all' : (k.k as Tab))} className={cn('relative overflow-hidden rounded-2xl border bg-surface p-4 text-left shadow-card transition hover:-translate-y-0.5', k.tone === 'red' ? 'border-red/20' : 'border-line')}>
            <span className={cn('absolute -top-6 -right-6 size-24 rounded-full opacity-60', k.tone === 'green' ? 'bg-green-soft' : k.tone === 'blue' ? 'bg-blue-soft' : k.tone === 'amber' ? 'bg-amber-soft' : 'bg-red-soft')} />
            <div className="relative flex items-start gap-2">
              <span className={cn('grid size-8 place-items-center rounded-lg', k.tone === 'green' ? 'bg-green-soft text-green' : k.tone === 'blue' ? 'bg-blue-soft text-blue' : k.tone === 'amber' ? 'bg-amber-soft text-amber' : 'bg-red-soft text-red')}>
                <k.icon size={16} />
              </span>
              <span className="flex-1">
                <span className={cn('block text-[0.72rem] font-semibold tracking-[0.06em] uppercase', k.tone === 'red' ? 'text-red' : 'text-ink-2')}>{k.title}</span>
                <span className="text-[0.82rem] font-semibold">● {k.sub}</span>
              </span>
              <span className={cn('rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold', k.tone === 'red' ? 'bg-red text-white' : 'bg-surface text-ink-2')}>{k.badge}</span>
            </div>
            <p className="relative mt-3 flex items-end justify-between gap-2">
              <span>
                <b className={cn('text-[1.6rem]', k.tone === 'red' && 'text-red')}>{by(k.k).length}</b> Orders
              </span>
              <b className="text-[1.1rem]">{rupee(k.amount)}</b>
            </p>
            <p className={cn('relative mt-2 flex items-center gap-1 text-[0.78rem]', k.tone === 'red' ? 'text-red' : 'text-ink-2')}>
              <k.footIcon size={13} /> {k.foot}
            </p>
          </button>
        ))}
      </div>

      <Box className="flex flex-wrap items-center gap-2 p-2">
        {(
          [
            ['all', 'All Orders', d.rows.length],
            ['Prepaid', 'Prepaid', by('Prepaid').length],
            ['Credit', 'Credit Approved', by('Credit').length],
            ['Locked', 'Credit Locked', by('Locked').length],
            ['refund', 'Refund Claims', d.rows.filter(r => r.refund).length],
          ] as const
        ).map(([id, l, n]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('inline-flex h-9 items-center gap-2 rounded-lg px-3 text-[0.86rem] font-semibold', tab === id ? 'bg-[#b23a0b] text-white' : 'text-ink-2')}>
            {l} {tab === id ? `(${n})` : <span className={cn('rounded-full px-1.5 text-[0.72rem]', id === 'Locked' ? 'bg-red-soft text-red' : id === 'Prepaid' ? 'bg-green-soft text-green' : 'bg-blue-soft')}>{n}</span>}
          </button>
        ))}
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Filter by Farm, Order, Invoice" className="ml-auto h-9 min-w-48 rounded-lg bg-blue-soft/60 px-3 text-[0.86rem] outline-none" />
        <label className="relative inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-soft/60 px-2 text-[0.84rem]">
          <SlidersHorizontal size={14} />
          <select value={terms} onChange={e => setTerms(e.target.value)} className="appearance-none bg-transparent pr-1 outline-none">
            <option value="all">Terms</option>
            <option value="Prepaid">Prepaid</option>
            <option value="Credit 15">Credit 15-Day</option>
            <option value="Credit 30">Credit 30-Day</option>
            <option value="Split">Split</option>
          </select>
        </label>
        <button onClick={() => setRiskSort(v => !v)} className={cn('inline-flex h-9 items-center gap-1 rounded-lg px-2 text-[0.8rem]', riskSort ? 'bg-brand-soft font-semibold text-brand' : 'bg-blue-soft/60')}>
          <ArrowUpDown size={14} /> Risk High-to-Low
        </button>
      </Box>

      <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <Box className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 p-4">
            <span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-brand">
              <Banknote size={16} />
            </span>
            <p className="text-[1.1rem] font-semibold">Order Settlement &amp; Exposure Ledger</p>
            <span className="text-[0.84rem] text-ink-2">
              (Showing {pg.shown.length} of {rows.length} entries)
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5 text-[0.8rem] text-ink-2">
              <span className="size-2 rounded-full bg-green" /> Real-Time Core Banking Sync Active
            </span>
          </div>
          {pg.shown.length ? (
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-[0.86rem]">
                <thead className="bg-table-head text-[0.72rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                  <tr>
                    <th className="px-4 py-3">Order / Invoice</th>
                    <th className="px-3 py-3">Customer / Farm Entity</th>
                    <th className="px-3 py-3 text-right">Invoice Amt</th>
                    <th className="px-3 py-3">Payment Terms</th>
                    <th className="px-3 py-3">Credit Utilization</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pg.shown.map(r => {
                    const hold = r.status === 'Hold';
                    return (
                      <tr key={r.id} onClick={() => setSelId(r.id)} className={cn('cursor-pointer', hold ? 'bg-red-soft/30' : 'hover:bg-surface-2', r.id === sel.id && 'ring-2 ring-brand/40 ring-inset')}>
                        <td className="px-4 py-4">
                          <span className={cn('flex items-center gap-1.5 font-semibold', hold ? 'text-red' : 'text-blue')}>
                            {r.id} {hold ? <Tag tone="red">HOLD</Tag> : null}
                          </span>
                          <span className="text-[0.76rem] text-ink-2">
                            {r.inv} • {r.at}
                          </span>
                        </td>
                        <td className="max-w-[170px] px-3 py-4">
                          <b className="block">{r.customer}</b>
                          <span className="text-[0.74rem] text-ink-2">ID: {r.custId}</span>
                        </td>
                        <td className={cn('px-3 py-4 text-right text-[1.02rem] font-bold', hold && 'text-red')}>
                          {rupee(r.amount)}
                          {r.kind === 'Split' ? <span className="block text-[0.72rem] font-normal text-[#c2410c]">{rupee(r.advance)} Adv Paid</span> : null}
                        </td>
                        <td className="px-3 py-4">
                          <span className="flex items-center gap-1.5 font-medium">
                            {r.kind === 'Prepaid' ? <CheckCircle2 size={14} className="text-green" /> : null} {r.terms}
                          </span>
                          {r.termNote ? <span className={cn('text-[0.76rem]', hold ? 'text-red' : r.kind === 'Split' ? 'text-[#c2410c]' : 'text-ink-2')}>{hold ? `Exceeds limit by ${rupee(Math.max(used(r) - r.limit, 0))}` : r.termNote}</span> : null}
                        </td>
                        <td className="w-48 px-3 py-4">
                          {r.kind === 'Prepaid' ? (
                            <span className="flex justify-between text-[0.8rem]">
                              N/A (Prepaid) <b className="text-green">0% Risk</b>
                            </span>
                          ) : (
                            <>
                              <span className="flex justify-between text-[0.8rem]">
                                <b className={r.util > 100 ? 'text-red' : r.util > 75 ? 'text-blue' : 'text-blue'}>{r.util.toFixed(1)}%</b> <span className="text-ink-2">Limit: {rupee(r.limit)}</span>
                              </span>
                              <div className="mt-1 h-1.5 rounded-full bg-muted">
                                <div className={cn('h-full rounded-full', r.util > 100 ? 'bg-red' : r.kind === 'Split' ? 'bg-amber' : 'bg-blue')} style={{width: `${Math.min(r.util, 100)}%`}} />
                              </div>
                              <span className="text-[0.72rem] text-ink-2">{r.util > 100 ? `Available: -${rupee(used(r) - r.limit)}` : `Rem: ${rupee(r.limit - used(r))}`}</span>
                            </>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <Tag tone={STATUS_TONE[r.status] ?? 'grey'}>{r.status === 'Hold' ? <Lock size={12} /> : r.status === 'Partial' ? <Hourglass size={12} /> : <CheckCircle2 size={12} />} {r.status}</Tag>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No settlements match" />
          )}
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[0.84rem]">
            <label className="flex items-center gap-2 text-ink-2">
              Rows per page:
              <select value={size} onChange={e => setSize(Number(e.target.value))} className="rounded-md bg-surface-2 px-2 py-1 font-semibold text-ink">
                {[5, 10, 25].map(n => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <span className="flex-1 font-semibold">
              Showing {pg.from} to {pg.to} of {rows.length} settlements
            </span>
            <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
          </div>
        </Box>

        <div className="space-y-5">
          <Box className="p-5">
            <div className="flex items-start gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-brand text-[1.1rem] font-bold text-white">{sel.customer[0]}</span>
              <span className="flex-1">
                <b className="block text-[1.05rem]">{sel.customer}</b>
                <span className="text-[0.8rem] text-ink-2">
                  Account #{sel.custId.slice(-4)} • <span className="text-blue">{sel.tier} Priority</span>
                </span>
              </span>
              <span className="rounded-md bg-amber-soft px-2 py-1 text-[0.76rem] font-semibold text-[#9a3412]">Credit Rating: {sel.util > 100 ? 'B+' : 'A+'}</span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-surface-2 p-3 text-[0.82rem]">
              <div>
                <dt className="text-ink-2">Sanctioned Limit</dt>
                <dd className="text-[1.05rem] font-bold">{sel.limit ? rupee(sel.limit) : 'Prepaid'}</dd>
              </div>
              <div>
                <dt className="text-ink-2">Current Utilized</dt>
                <dd className={cn('text-[1.05rem] font-bold', breach > 0 && 'text-red')}>{rupee(used(sel))}</dd>
              </div>
              <div>
                <dt className="text-ink-2">Overdue Invoice</dt>
                <dd className="text-[1.05rem] font-bold">₹0 (Zero)</dd>
              </div>
              <div>
                <dt className="text-ink-2">Bank Guarantee</dt>
                <dd className="text-[1.05rem] font-bold text-blue">Active (Dec 25)</dd>
              </div>
            </dl>
            {sel.limit ? (
              <>
                <p className="mt-4 flex justify-between text-[0.78rem] font-semibold uppercase">
                  Credit band saturation <span className={breach ? 'text-red' : 'text-blue'}>{sel.util.toFixed(1)}% Utilized {breach ? `(+${rupee(breach)} Breach)` : ''}</span>
                </p>
                <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted">
                  <span className="bg-blue" style={{width: `${Math.min(sel.util, 75)}%`}} />
                  {sel.util > 75 ? <span className="bg-amber" style={{width: `${Math.min(sel.util, 100) - 75}%`}} /> : null}
                  {sel.util > 100 ? <span className="bg-red" style={{width: '8%'}} /> : null}
                </div>
                <p className="mt-1 flex justify-between text-[0.74rem] text-ink-2">
                  ₹0 (Baseline) <span>Limit Cap: {rupee(sel.limit)}</span> <span className={breach ? 'font-semibold text-red' : ''}>{breach ? 'Exceeded' : 'Within'}</span>
                </p>
              </>
            ) : null}
            {sel.status === 'Hold' ? (
              <div className="mt-4 rounded-xl border border-red/30 bg-red-soft p-3 text-[0.86rem] text-red">
                <p className="flex items-center gap-1.5 font-bold">
                  <CircleAlert size={15} /> Warehouse Pick Block Triggered
                </p>
                <p className="mt-1">Order {sel.id} is currently locked at Bay 04. Standard dispatch rules prohibit invoice release without credit override or advance top-up.</p>
              </div>
            ) : (
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-green-soft px-3 py-2 text-[0.86rem] font-semibold text-green">
                <CheckCircle2 size={15} /> {sel.status === 'Partial' ? 'Advance received — balance due at farm gate' : 'No credit block — eligible for dispatch'}
              </p>
            )}
            <Button size="lg" className="mt-4 w-full" disabled={sel.status !== 'Hold'} onClick={approveExtension}>
              <ShieldCheck size={16} /> Approve 1-Time Limit Extension (+₹50,000)
            </Button>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => toast.success('Payment reminder sent', `${sel.customer} · SMS + WhatsApp with UPI link`)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-soft text-[0.86rem] font-semibold">
                <BellRing size={15} /> Send Remind Pay
              </button>
              <button onClick={() => setLedger(true)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-soft text-[0.86rem] font-semibold">
                <Eye size={15} /> View Full Ledger
              </button>
            </div>
            <p className="mt-3 flex items-center gap-2 text-[0.82rem]">
              <CheckCircle2 size={16} className="text-green" />
              <span className="flex-1">
                <b className="block">{d.guarantee.id}</b>
                <span className="text-ink-2">Secured collateral: {rupee(d.guarantee.collateral)}</span>
              </span>
              <ExternalLink size={15} className="text-ink-3" />
            </p>
          </Box>
          <Box className="p-5">
            <p className="flex items-center justify-between text-[1.05rem] font-semibold">
              Settlement Reconciliation SLA <span className="text-[0.8rem] text-green">99.2% on-time</span>
            </p>
            <dl className="mt-3 space-y-2 text-[0.86rem]">
              {d.sla.map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className={cn('font-semibold', v.startsWith('Scheduled') && 'text-[#c2410c]')}>{v}</dd>
                </div>
              ))}
            </dl>
          </Box>
        </div>
      </div>

      <Modal open={ledger} onClose={() => setLedger(false)} label="Customer ledger" className="max-w-lg p-6">
        <p className="text-[1.15rem] font-semibold">{sel.customer} · ledger</p>
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
          {d.rows
            .filter(r => r.customer === sel.customer)
            .slice(0, 8)
            .map(r => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[0.88rem]">
                <span>
                  <b>{r.id}</b> <span className="text-ink-2">· {r.inv} · {r.terms}</span>
                </span>
                <span className="text-right">
                  <b>{rupee(r.amount)}</b>
                  <Tag tone={STATUS_TONE[r.status] ?? 'grey'} className="ml-2">
                    {r.status}
                  </Tag>
                </span>
              </li>
            ))}
        </ul>
        <Button className="mt-5 w-full" onClick={() => setLedger(false)}>
          Close
        </Button>
      </Modal>
    </div>
  );
}
