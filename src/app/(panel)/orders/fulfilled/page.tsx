'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {Archive, ArrowLeft, Banknote, CalendarDays, CheckCircle2, ClipboardList, Eye, Hourglass, ReceiptText, RefreshCw, ShieldCheck, TrendingUp, Warehouse} from 'lucide-react';
import {Avatar, Box, CountTabs, OpsHead, Pager, SearchBox, SelectPill, Tag, downloadCsv, rupee, usePaged} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {downloadBlob, makePdf} from '@/lib/pdf';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Row = OpsDb['fulfilled']['rows'][number];
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});

export default function FulfilledOrdersPage() {
  const {data: d, update, status, error, retry} = useOps('fulfilled');
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState('month');
  const [type, setType] = useState('all');
  const [size, setSize] = useState(5);
  const [sel, setSel] = useState<string[]>([]);
  const [view, setView] = useState<Row | null>(null);
  const [settle, setSettle] = useState<Row | null>(null);
  const [method, setMethod] = useState('NEFT • Verified');
  const [sync, setSync] = useState(false);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rows ?? []).filter(r => (tab === 'all' || r.status === tab) && (type === 'all' || r.type === type) && (period === 'month' || r.date >= (period === 'today' ? '2025-01-17' : '2025-01-11')) && (!n || `${r.id} ${r.customer} ${r.place} ${r.ref}`.toLowerCase().includes(n)));
  }, [d, tab, q, type, period]);
  const pg = usePaged(rows, size, `${tab}${q}${type}${period}${size}`);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const settled = d.rows.filter(r => r.status === 'Settled').length;
  const pending = d.rows.filter(r => r.status === 'Pending');
  const overdue = pending.filter(r => r.overdue).length;
  const pendingValue = pending.reduce((t, r) => t + r.value, 0);

  const doSettle = () => {
    if (!settle) return;
    update(x => ({...x, rows: x.rows.map(r => (r.id === settle.id ? {...r, status: 'Settled', method, ref: `INV-${88300 + Math.floor(Math.random() * 99)} • CW01-D${1 + (r.tons % 6)}`, overdue: false} : r))}));
    toast.success('Settled', `${settle.id} · ${rupee(settle.value)} via ${method.split(' •')[0]}`);
    setSettle(null);
  };
  const invoice = (r: Row) => {
    downloadBlob(
      makePdf([
        {text: 'FarmX Tax Invoice', size: 18, bold: true},
        {text: `${r.ref} - ${r.id}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        {text: 'Customer', right: r.customer},
        {text: 'Delivery', right: r.place},
        {text: 'Final quantity', right: `${r.tons} Tons`},
        {text: 'Settlement', right: r.method},
        {rule: true},
        {text: 'Invoice value', right: rupee(r.value), size: 13, bold: true},
      ]),
      `invoice-${r.id}.pdf`,
    );
    toast.success('Invoice downloaded', r.id);
  };
  const allOnPage = pg.shown.length > 0 && pg.shown.every(r => sel.includes(r.id));

  return (
    <div className="rise space-y-5">
      <Link href="/orders/delivered" className="inline-flex items-center gap-1.5 text-[1rem] text-ink-2 hover:text-brand">
        <ArrowLeft size={17} /> All Dispatched Orders / <b className="text-ink">Fulfilled</b>
      </Link>
      <OpsHead
        title="Fulfilled Orders"
        badge={<Tag tone="green">Dispatched</Tag>}
        subtitle="Confirm reconciled physical shipments, payload handovers, and final commercial settlement clearance."
        actions={
          <Button size="lg" onClick={() => (downloadCsv('farmx-fulfilled.csv', ['Order', 'Reference', 'Customer', 'Tons', 'Value', 'Settlement', 'Status', 'Date'], (sel.length ? rows.filter(r => sel.includes(r.id)) : rows).map(r => [r.id, r.ref, r.customer, r.tons, r.value, r.method, r.status, r.date])), toast.success('Export ready'))}>
            Export POD Archive
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Box className="p-4">
          <div className="flex justify-between">
            <p className="text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">Total processed</p>
            <span className="grid size-10 place-items-center rounded-xl bg-orange-soft text-brand">
              <Archive size={18} />
            </span>
          </div>
          <b className="text-[1.8rem]">{fmt(d.rows.length)}</b>
          <p className="mt-3 flex justify-between text-[0.8rem] text-ink-2">
            100% physically delivered <span className="font-semibold text-brand"><TrendingUp size={13} className="inline" /> {d.kpis.processedToday}</span>
          </p>
        </Box>
        <Box className="p-4">
          <div className="flex justify-between">
            <p className="text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">Settled accounts</p>
            <span className="grid size-10 place-items-center rounded-xl bg-blue-soft text-blue">
              <ShieldCheck size={18} />
            </span>
          </div>
          <b className="text-[1.8rem]">{fmt(settled)}</b>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-1.5 flex-1 rounded-full bg-muted">
              <div className="h-full rounded-full bg-blue" style={{width: `${(settled / d.rows.length) * 100}%`}} />
            </div>
            <span className="text-[0.76rem] font-semibold text-blue">{((settled / d.rows.length) * 100).toFixed(1)}% Reconciled</span>
          </div>
        </Box>
        <Box className="p-4">
          <div className="flex justify-between">
            <p className="text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">Pending clearance</p>
            <span className="grid size-10 place-items-center rounded-xl bg-orange-soft text-brand">
              <ClipboardList size={18} />
            </span>
          </div>
          <b className="text-[1.8rem] text-brand">{pending.length}</b>
          <p className="mt-3 flex items-center justify-between text-[0.8rem] text-ink-2">
            In credit check / OTP lock <span className="rounded-md bg-red-soft px-1.5 font-semibold text-red">{overdue} Overdue</span>
          </p>
        </Box>
        <Box className="p-4">
          <div className="flex justify-between">
            <p className="text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">Fulfilled valuation</p>
            <span className="grid size-10 place-items-center rounded-xl bg-blue-soft text-ink-2">
              <Banknote size={18} />
            </span>
          </div>
          <b className="text-[1.8rem]">{rupee(d.kpis.valuation)}</b>
          <p className="mt-3 flex justify-between text-[0.8rem] text-ink-2">
            Pending: {rupee(pendingValue)} <b className="text-ink">MTD Cycle</b>
          </p>
        </Box>
      </div>

      <Box className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Filter by Order ID (ORD-...), Customer, or Farm name..." className="flex-[1_1_300px]" />
          <CountTabs
            value={tab}
            onChange={setTab}
            tabs={[
              {id: 'all', label: 'All Orders', count: d.rows.length},
              {id: 'Settled', label: 'Settled', count: settled},
              {id: 'Pending', label: 'Pending Settlement', count: pending.length},
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectPill value={period} onChange={setPeriod} options={[['month', 'This Month (Jan 2025)'], ['week', 'This Week'], ['today', 'Today']]} className="min-w-52" />
          <SelectPill value="cw01" onChange={() => undefined} options={[['cw01', 'Central Warehouse (CW01)']]} className="min-w-56" />
          <SelectPill value={type} onChange={setType} options={[['all', 'All Settlement Types'], ['Bank transfer', 'Bank transfer'], ['UPI', 'UPI'], ['Advance', 'Advance'], ['Credit', 'Credit']]} className="min-w-52" />
          <span className="flex-1" />
          <button onClick={() => (setSync(true), retry(), setTimeout(() => setSync(false), 700))} className="inline-flex items-center gap-2 text-[0.84rem] text-ink-2">
            <span className="size-2 rounded-full bg-green" /> Auto-sync: Active <RefreshCw size={15} className={cn(sync && 'animate-spin')} />
          </button>
        </div>
      </Box>

      <Box className="overflow-hidden">
        {pg.shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-[0.88rem]">
              <thead className="text-[0.84rem] font-semibold text-ink-2">
                <tr>
                  <th className="w-12 px-4 py-4">
                    <input type="checkbox" checked={allOnPage} onChange={() => setSel(s => (allOnPage ? s.filter(id => !pg.shown.some(r => r.id === id)) : [...new Set([...s, ...pg.shown.map(r => r.id)])]))} aria-label="Select page" className="size-4 accent-[var(--brand)]" />
                  </th>
                  <th className="px-3 py-4">Order ID</th>
                  <th className="px-3 py-4">Customer / Farm Entity</th>
                  <th className="px-3 py-4 text-center">Final Qty (Units)</th>
                  <th className="px-3 py-4 text-right">Settlement Valuation</th>
                  <th className="px-3 py-4 text-center">Settlement Status</th>
                  <th className="px-3 py-4">Fulfilled Date</th>
                  <th className="px-4 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pg.shown.map(r => {
                  const pend = r.status === 'Pending';
                  return (
                    <tr key={r.id} className={cn(pend ? 'bg-amber-soft/40' : 'hover:bg-surface-2')}>
                      <td className="px-4 py-4">
                        <input type="checkbox" checked={sel.includes(r.id)} onChange={() => setSel(s => (s.includes(r.id) ? s.filter(x => x !== r.id) : [...s, r.id]))} aria-label={`Select ${r.id}`} className="size-4 accent-[var(--brand)]" />
                      </td>
                      <td className="px-3 py-4">
                        <b className="block">{r.id}</b>
                        <span className="text-[0.76rem] font-semibold text-ink-2">{r.ref}</span>
                      </td>
                      <td className="px-3 py-4">
                        <span className="flex items-center gap-3">
                          <Avatar name={r.customer} />
                          <span>
                            <span className="block font-semibold">{r.customer}</span>
                            <span className="text-[0.8rem] text-ink-2">{r.place}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-4 text-center">
                        <span className="rounded-full bg-surface-2 px-3 py-1">
                          <b>{r.tons}</b> Tons
                        </span>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <b className="block text-[0.98rem]">{rupee(r.value)}</b>
                        <span className={cn('text-[0.76rem]', pend ? 'text-red' : 'text-ink-2')}>{r.method}</span>
                      </td>
                      <td className="px-3 py-4 text-center">
                        {pend ? (
                          <Tag tone="amber">
                            <Hourglass size={12} /> Pending{r.overdue ? ' · Overdue' : ''}
                          </Tag>
                        ) : (
                          <Tag tone="green">
                            <CheckCircle2 size={12} /> Settled
                          </Tag>
                        )}
                      </td>
                      <td className="px-3 py-4">
                        {dmy(r.date)}
                        <br />
                        <span className="text-ink-2">{r.time}</span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="flex items-center justify-end gap-3">
                          <button onClick={() => setView(r)} aria-label={`View ${r.id}`} className="text-ink-2 hover:text-brand">
                            <Eye size={18} />
                          </button>
                          {pend ? (
                            <Button size="sm" onClick={() => setSettle(r)}>
                              Settle Now
                            </Button>
                          ) : (
                            <button onClick={() => invoice(r)} aria-label={`Invoice ${r.id}`} className="text-ink-2 hover:text-brand">
                              <ReceiptText size={18} />
                            </button>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No consignments match" />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[0.86rem]">
          <span className="text-ink-2">
            Showing <b className="text-ink">{pg.from}–{pg.to}</b> of <b className="text-ink">{rows.length}</b> fulfilled consignments
          </span>
          <label className="flex items-center gap-2 text-ink-2">
            Rows per page:
            <select value={size} onChange={e => setSize(Number(e.target.value))} className="rounded-md bg-surface-2 px-2 py-1 font-semibold text-ink">
              {[5, 10, 25].map(n => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <span className="flex-1" />
          <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} edges />
        </div>
      </Box>

      <Modal open={!!settle} onClose={() => setSettle(null)} label="Settle" className="max-w-md p-6">
        {settle ? (
          <>
            <p className="text-[1.15rem] font-semibold">Settle {settle.id}</p>
            <p className="text-[0.88rem] text-ink-2">
              {settle.customer} · {rupee(settle.value)} · {settle.method}
            </p>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-[0.86rem] font-semibold">Settlement method</span>
              <select value={method} onChange={e => setMethod(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3">
                <option>NEFT • Verified</option>
                <option>UPI Auto-Debit</option>
                <option>Reconciled • RTGS</option>
                <option>Cash at farm gate • Receipt</option>
              </select>
            </label>
            <p className="mt-3 rounded-lg bg-amber-soft px-3 py-2 text-[0.84rem] text-[#9a3412]">Confirm the driver receipt / OTP before settling. This closes the commercial record.</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setSettle(null)}>
                Cancel
              </Button>
              <Button onClick={doSettle}>Settle now</Button>
            </div>
          </>
        ) : null}
      </Modal>
      <Modal open={!!view} onClose={() => setView(null)} label="Consignment" className="max-w-md p-6">
        {view ? (
          <>
            <p className="text-[1.15rem] font-semibold">{view.id}</p>
            <dl className="mt-4 space-y-2.5 text-[0.9rem]">
              {(
                [
                  ['Reference', view.ref],
                  ['Customer', `${view.customer}, ${view.place}`],
                  ['Quantity', `${view.tons} Tons`],
                  ['Valuation', rupee(view.value)],
                  ['Settlement', `${view.status} · ${view.method}`],
                  ['Fulfilled', `${dmy(view.date)} ${view.time}`],
                ] as const
              ).map(([a, b]) => (
                <div key={a} className="flex justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-ink-2">{a}</dt>
                  <dd className="text-right font-semibold">{b}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setView(null)}>
                <Warehouse size={15} /> Close
              </Button>
              {view.status === 'Pending' ? (
                <Button onClick={() => (setSettle(view), setView(null))}>Settle Now</Button>
              ) : (
                <Button onClick={() => invoice(view)}>
                  <CalendarDays size={15} /> Invoice PDF
                </Button>
              )}
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
