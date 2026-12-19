'use client';
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {ArrowDown, ArrowUp, ChartColumn, Check, ClipboardCheck, FileText, Layers, ShieldCheck, Truck, Zap} from 'lucide-react';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {Block, useDashScope} from '@/components/dashboard/useDash';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {EwayDialog} from '@/components/dispatch/exec/DocDialogs';
import {dt, num, rupees, ShipmentPicker, words} from '@/components/dispatch/exec/ExecKit';
import {Rows, SearchBox} from '@/components/fulfilment/FlowScreens';
import {PCard, PTag, pbtn} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import {dispatchDocsRepository as repo, type BoardKpis} from '@/repositories/dispatch-docs.repository';
import {qualityRepository, type EwayBill} from '@/repositories/quality.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const TYPES = [
  {key: '', label: 'All documents'},
  {key: 'INVOICE', label: 'Invoice'},
  {key: 'EWAY_BILL', label: 'E-way bill'},
  {key: 'LR_COPY', label: 'LR copy'},
  {key: 'CHALLAN', label: 'Transfer challan'},
];
const TYPE_LABEL: Record<string, string> = {INVOICE: 'Invoice', EWAY_BILL: 'E-way bill', LR_COPY: 'LR copy', CHALLAN: 'Challan'};
const TYPE_TONE: Record<string, StatusTone> = {INVOICE: 'amber', CHALLAN: 'blue', EWAY_BILL: 'purple', LR_COPY: 'grey'};
const STATUS_TONE: Record<string, StatusTone> = {ACTIVE: 'green', EXPIRING: 'amber', EXPIRED: 'red', CANCELLED: 'grey'};

export default function DocumentsCompliancePage() {
  const {warehouseId} = useDashScope();
  const kpis = useLoad(sig => repo.boardKpis(warehouseId, sig), [warehouseId]);
  const k = kpis.data;
  const doc = (key: BoardKpis['documents'][number]['key']) => k?.documents.find(d => d.key === key);
  const of = (d: {done: number; total: number} | undefined) => (d ? `${num(d.done)} / ${num(d.total)}` : '—');

  return (
    <div className="space-y-5">
      <DHeader
        home={false}
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Documents & Compliance'}]}
        title="Documents & Compliance Dashboard"
        subtitle="Invoices, e-way bills, challans and LR copies of every shipment."
        right={
          <a href="#shipments" className={pbtn('orange')}>
            <FileText size={17} /> Prepare documents
          </a>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <Kpi icon={<Layers size={20} />} tone="bg-orange-soft text-brand" label="Ready to dispatch" value={num(k?.readyToDispatch)} />
        <Kpi icon={<FileText size={20} />} tone="bg-amber-soft text-[#b4570d]" label="Invoices issued" value={of(doc('INVOICE'))} />
        <Kpi icon={<Zap size={20} />} tone="bg-purple-soft text-purple" label="E-way bills entered" value={k?.ewayBills ? `${num(k.ewayBills.entered)} / ${num(k.ewayBills.required)}` : '—'} />
        <Kpi icon={<Truck size={20} />} tone="bg-blue-soft text-[#2f5bd3]" label="Dispatched today" value={num(k?.dispatchedToday)} delta={k?.delta?.changePct.dispatchedToday} />
        <Kpi icon={<ShieldCheck size={20} />} tone="bg-green-soft text-green" label={k?.onTimeDays ? `On time, last ${k.onTimeDays} days` : 'On time'} value={k?.onTimePct == null ? '—' : `${k.onTimePct}%`} />
      </div>

      {/* Readiness */}
      <div className="grid items-stretch gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <PCard title="Documents Ready" icon={<Layers size={17} />} sub="Share of the documents that are done for shipments ready to dispatch.">
          <Block s={kpis} h="h-32">
            {d => {
              const total = d.documents.reduce((n, x) => n + x.total, 0);
              const done = d.documents.reduce((n, x) => n + x.done, 0);
              return total ? <Gauge value={Math.round((done / total) * 100)} /> : <Empty>No shipments are ready to dispatch.</Empty>;
            }}
          </Block>
        </PCard>

        <PCard title="Document Status" icon={<ChartColumn size={17} />}>
          <Block s={kpis} h="h-32">
            {d =>
              d.documents.length ? (
                <ul className="space-y-4">
                  {d.documents.map(g => {
                    const pct = g.total ? Math.round((g.done / g.total) * 100) : null;
                    const tone = pct === null ? 'bg-muted text-ink-3' : pct >= 95 ? 'bg-green-soft text-[#128a5c]' : pct >= 75 ? 'bg-amber-soft text-[#b4570d]' : 'bg-red-soft text-red';
                    return (
                      <li key={g.key} className="text-[0.84rem]">
                        <div className="flex items-center gap-2">
                          <FileText size={15} className="shrink-0 text-ink-3" />
                          <span className="min-w-0 flex-1 truncate">{g.label}</span>
                          <span className="text-[0.76rem] text-ink-2">
                            {num(g.done)} / {num(g.total)}
                          </span>
                          <span className={cn('min-w-[44px] rounded-md px-1.5 py-0.5 text-center text-[0.72rem] font-semibold', tone)}>{pct === null ? '—' : `${pct}%`}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 rounded-full bg-track">
                          <div className="h-full rounded-full bg-brand" style={{width: `${pct ?? 0}%`}} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Empty>No shipments are ready to dispatch.</Empty>
              )
            }
          </Block>
        </PCard>

        <PCard title="Pending Checklist" icon={<ClipboardCheck size={17} />} className="lg:col-span-2 xl:col-span-1">
          <Block s={kpis} h="h-32">
            {d => (
              <>
                <ul className="space-y-3">
                  {d.documents.map(c => {
                    const left = Math.max(0, c.total - c.done);
                    return (
                      <li key={c.key} className="flex items-center gap-3 text-[0.84rem]">
                        <span className={cn('grid size-[18px] shrink-0 place-items-center rounded-[5px]', left ? 'border border-line-strong' : 'bg-brand text-white')}>{left ? null : <Check size={12} strokeWidth={3} />}</span>
                        <span className="min-w-0 flex-1">{c.label}</span>
                        {left ? <PTag tone="red">{num(left)} pending</PTag> : <PTag tone="green">{c.total ? 'Complete' : 'Nothing to do'}</PTag>}
                      </li>
                    );
                  })}
                </ul>
                <Link href={DR.ready} className="mt-4 block rounded-xl border border-brand/30 bg-orange-soft p-3 text-center text-[0.82rem] font-semibold text-brand hover:border-brand">
                  Open the ready to dispatch list
                </Link>
              </>
            )}
          </Block>
        </PCard>
      </div>

      <EwayBills warehouseId={warehouseId} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Register warehouseId={warehouseId} />
        <Activity warehouseId={warehouseId} />
      </div>

      <div id="shipments" className="scroll-mt-24">
        <ShipmentPicker href={s => `${DR.invoice}?shipment=${s}`} title="Prepare documents for a shipment" sub="Open a shipment to see its invoice, challan, e-way bill and LR copy." />
      </div>
    </div>
  );
}

/** E-way bills by validity, with the vehicle change and the extension. */
function EwayBills({warehouseId}: {warehouseId: string | undefined}) {
  const may = useCan()('logistics.dispatch_assign');
  const [status, setStatus] = useState('EXPIRING');
  const s = useKeyset((cursor, signal) => qualityRepository.ewayBills({warehouseId, status: status || undefined, cursor, limit: 10}, {signal}), [warehouseId, status]);
  const [pick, setPick] = useState<{bill: EwayBill; mode: 'vehicle' | 'extend'} | null>(null);
  return (
    <PCard
      title="E-way Bills"
      icon={<Zap size={17} />}
      action={
        <select aria-label="E-way bill status" value={status} onChange={e => setStatus(e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-3 text-[0.82rem] outline-none focus:border-brand">
          <option value="EXPIRING">Expiring soon</option>
          <option value="EXPIRED">Expired</option>
          <option value="ACTIVE">Active</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="">All</option>
        </select>
      }>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[760px] text-left text-[0.82rem]">
          <thead className="bg-muted/50 text-[0.7rem] tracking-wide text-ink-2 uppercase">
            <tr>
              {['E-way bill', 'For', 'Vehicle', 'Value', 'Valid until', 'Status', ''].map(h => (
                <th key={h} className="px-3 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Rows s={{status: s.status, error: s.error, retry: s.retry, rows: s.items.length || s.status === 'success' ? s.items : undefined}} cols={7} empty="No e-way bills in this list.">
              {rows =>
                rows.map(b => (
                  <tr key={b.id} className="border-t border-line">
                    <td className="px-3 py-3 font-semibold whitespace-nowrap">{b.ewbNo}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {b.subjectType === 'SHIPMENT' ? (
                        <Link href={`${DR.invoice}?shipment=${b.subjectId}`} className="font-semibold text-brand hover:underline">
                          {b.subjectNo}
                        </Link>
                      ) : (
                        b.subjectNo
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{b.vehicleNo ?? '—'}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{rupees(b.value)}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{dt(b.validUntil)}</td>
                    <td className="px-3 py-3">
                      <PTag tone={STATUS_TONE[b.status] ?? 'grey'}>{words(b.status)}</PTag>
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      {may && b.status !== 'CANCELLED' ? (
                        <span className="inline-flex gap-3 font-semibold text-brand">
                          <button type="button" onClick={() => setPick({bill: b, mode: 'vehicle'})} className="hover:underline">
                            Change vehicle
                          </button>
                          <button type="button" onClick={() => setPick({bill: b, mode: 'extend'})} className="hover:underline">
                            Extend
                          </button>
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))
              }
            </Rows>
          </tbody>
        </table>
      </div>
      <More next={s.next} busy={s.status === 'loading'} onClick={s.loadMore} />
      <EwayDialog bill={pick?.bill ?? null} mode={pick?.mode ?? null} onClose={() => setPick(null)} onSaved={s.reload} />
    </PCard>
  );
}

function Register({warehouseId}: {warehouseId: string | undefined}) {
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const s = useKeyset((cursor, signal) => qualityRepository.documents({warehouseId, docType: type || undefined, q: q || undefined, cursor, limit: 10}, {signal}), [warehouseId, type, q]);
  return (
    <PCard
      title="Recent Documents"
      icon={<FileText size={16} />}
      action={
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <SearchBox value={q} onChange={setQ} placeholder="Document number" className="min-w-0 flex-1 sm:w-[190px]" />
          <select aria-label="Document type" value={type} onChange={e => setType(e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-3 text-[0.82rem] outline-none focus:border-brand">
            {TYPES.map(t => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      }>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-[0.82rem]">
          <thead>
            <tr className="border-b border-line text-left text-[0.68rem] font-semibold tracking-wide text-ink-3 uppercase">
              <th className="py-2 pr-3">Document</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Value</th>
              <th className="py-2 pr-3">Created</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2" aria-label="Open" />
            </tr>
          </thead>
          <tbody>
            <Rows s={{status: s.status, error: s.error, retry: s.retry, rows: s.items.length || s.status === 'success' ? s.items : undefined}} cols={6} empty="No documents found.">
              {rows =>
                rows.map(r => (
                  <tr key={`${r.docType}${r.id}`} className="border-b border-line last:border-0">
                    <td className="py-3 pr-3 font-semibold break-all">{r.refNo}</td>
                    <td className="py-3 pr-3">
                      <PTag tone={TYPE_TONE[r.docType] ?? 'grey'}>{TYPE_LABEL[r.docType] ?? words(r.docType)}</PTag>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">{rupees(r.value)}</td>
                    <td className="py-3 pr-3 whitespace-nowrap text-ink-2">{dt(r.at)}</td>
                    <td className="py-3 pr-3">
                      <PTag tone={STATUS_TONE[r.status] ?? 'blue'}>{words(r.status)}</PTag>
                    </td>
                    <td className="py-3 text-right">
                      {r.link.kind === 'SHIPMENT' ? (
                        <Link href={`${DR.invoice}?shipment=${r.link.id}`} className="font-semibold text-brand hover:underline">
                          Open
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))
              }
            </Rows>
          </tbody>
        </table>
      </div>
      <More next={s.next} busy={s.status === 'loading'} onClick={s.loadMore} />
    </PCard>
  );
}

function Activity({warehouseId}: {warehouseId: string | undefined}) {
  const s = useLoad(sig => repo.activity(warehouseId, 20, sig), [warehouseId]);
  const [all, setAll] = useState(false);
  return (
    <PCard
      title="Dispatch Activity"
      icon={<Zap size={16} />}
      sub="Last 2 days"
      action={
        (s.data?.length ?? 0) > 6 ? (
          <button type="button" onClick={() => setAll(v => !v)} className="text-[0.82rem] font-semibold text-brand hover:underline">
            {all ? 'Show less' : 'Show all'}
          </button>
        ) : undefined
      }>
      <Block s={s} h="h-48">
        {rows =>
          rows.length ? (
            <ol className="relative space-y-4">
              <span className="absolute top-3 bottom-3 left-[7px] w-0.5 bg-brand/60" aria-hidden />
              {(all ? rows : rows.slice(0, 6)).map(a => (
                <li key={a.id} className="relative flex items-start gap-3">
                  <span className="relative mt-0.5 size-4 shrink-0 rounded-full border-2 border-brand bg-surface" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.84rem] font-semibold">{words(a.action)}</span>
                    <span className="block text-[0.76rem] break-words text-ink-2">
                      {a.shipmentNo}
                      {a.note ? ` · ${a.note}` : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-[0.72rem] text-ink-3">{new Date(a.at).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'})}</span>
                </li>
              ))}
            </ol>
          ) : (
            <Empty>No dispatch activity in the last 2 days.</Empty>
          )
        }
      </Block>
    </PCard>
  );
}

const Empty = ({children}: {children: ReactNode}) => <p className="rounded-xl bg-muted px-3 py-6 text-center text-[0.84rem] text-ink-3">{children}</p>;

const More = ({next, busy, onClick}: {next: string | null; busy: boolean; onClick: () => void}) =>
  next ? (
    <div className="mt-3 text-center">
      <button type="button" disabled={busy} onClick={onClick} className={pbtn('white', 'h-9 text-[0.82rem]')}>
        {busy ? 'Loading…' : 'Load more'}
      </button>
    </div>
  ) : null;

function Kpi({icon, tone, label, value, delta}: {icon: ReactNode; tone: string; label: string; value: string; delta?: number | null}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', tone)}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[0.8rem] leading-snug text-ink-2">{label}</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-[1.3rem] font-bold">{value}</span>
          {delta !== null && delta !== undefined ? (
            <span className={cn('inline-flex items-center text-[0.74rem] font-semibold', delta >= 0 ? 'text-[#128a5c]' : 'text-red')} title="Compared with yesterday">
              {delta >= 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
              {Math.abs(delta)}%
            </span>
          ) : null}
        </p>
      </div>
    </div>
  );
}

/** Segmented semicircle gauge. */
function Gauge({value}: {value: number}) {
  const n = 22;
  const lit = Math.round((value / 100) * n);
  return (
    <div className="relative mx-auto w-[180px]">
      <svg viewBox="0 0 160 92" className="w-full" aria-hidden>
        {Array.from({length: n}, (_, i) => {
          const a = Math.PI + (i / (n - 1)) * Math.PI;
          return <line key={i} x1={(80 + 58 * Math.cos(a)).toFixed(2)} y1={(80 + 58 * Math.sin(a)).toFixed(2)} x2={(80 + 74 * Math.cos(a)).toFixed(2)} y2={(80 + 74 * Math.sin(a)).toFixed(2)} strokeWidth={7} strokeLinecap="round" className={i < lit ? 'stroke-brand' : 'stroke-track'} />;
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="text-[1.6rem] leading-none font-bold">{value}%</p>
        <p className="mt-1 text-[0.72rem] text-ink-2">complete</p>
      </div>
    </div>
  );
}
