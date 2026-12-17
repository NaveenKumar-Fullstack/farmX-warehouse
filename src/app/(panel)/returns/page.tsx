'use client';
import {Suspense, useState} from 'react';
import Image from 'next/image';
import {ClipboardCheck, FileText, RefreshCw, RotateCcw, Truck} from 'lucide-react';
import {GFCard, GFKpi, GFPage, GFSteps, GFTabs} from '@/components/flow/GuidedFlowKit';
import {Empty, humanize, nf, paise, RETURNS_FLOW, ReturnRegister, Tabs, useReturns, useRtScope} from '@/components/returns/ReturnsFlow';
import {ApiErrorState, ComingSoon} from '@/components/ui/ApiStates';
import {useLoad} from '@/api/useOp';
import {useWarehouses} from '@/store/shell';
import {returnsRepository as repo, type ReturnAnalytics, type ReturnType} from '@/repositories/returns.repository';

const STATUS_TABS = [
  {key: '', label: 'All'},
  {key: 'EXPECTED,PICKUP_SCHEDULED', label: 'Pickups to plan'},
  {key: 'PICKED_UP', label: 'To receive'},
  {key: 'RECEIVED', label: 'To grade'},
  {key: 'INSPECTED', label: 'Disposition'},
  {key: 'CLOSED', label: 'Closed'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;
type StatusTab = (typeof STATUS_TABS)[number]['key'];

function Analytics({a}: {a: ReturnAnalytics}) {
  const max = Math.max(1, ...a.trend.map(t => t.count));
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div>
        <p className="mb-2 text-[0.76rem] font-semibold text-ink-2">Returns per day</p>
        {a.trend.length ? (
          <div className="flex h-28 items-end gap-0.5" role="img" aria-label="Returns per day">
            {a.trend.map(t => (
              <span key={t.day} title={`${t.day}: ${t.count}`} className="flex-1 rounded-t bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)]" style={{height: `${(t.count / max) * 100}%`}} />
            ))}
          </div>
        ) : (
          <Empty>No returns in this period.</Empty>
        )}
      </div>
      <div>
        <p className="mb-2 text-[0.76rem] font-semibold text-ink-2">Reasons</p>
        {a.reasons.length ? (
          <ul className="space-y-2">
            {a.reasons.slice(0, 6).map(r => (
              <li key={r.reason} className="grid grid-cols-[1fr_90px_44px] items-center gap-2 text-[0.76rem]">
                <span className="truncate">{humanize(r.reason)}</span>
                <span className="h-2 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-brand" style={{width: `${r.pct}%`}} />
                </span>
                <b className="text-right">{r.pct}%</b>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>—</Empty>
        )}
        <p className="mt-2 text-[0.68rem] text-ink-3">Customer returns carry no reason yet; RTOs show the failed-delivery reason.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 self-start">
        {(
          [
            ['Avg cycle time', a.insights.avgCycleDays === null ? '—' : `${a.insights.avgCycleDays} days`],
            ['Return rate', a.insights.returnRatePct === null ? '—' : `${a.insights.returnRatePct}%`],
            ['Damage ratio', a.insights.damageRatioPct === null ? '—' : `${a.insights.damageRatioPct}%`],
            ['Value at risk', paise(a.insights.valueAtRiskPaise)],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
            <p className="text-[0.7rem] text-ink-2">{k}</p>
            <p className="mt-0.5 text-[0.95rem] font-bold">{v}</p>
          </div>
        ))}
        <div className="col-span-2 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
          <p className="text-[0.7rem] text-ink-2">Unit dispositions</p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[0.76rem]">
            {a.dispositions.length
              ? a.dispositions.map(d => (
                  <span key={d.type}>
                    {humanize(d.type)} <b>{nf(d.count)}</b>
                  </span>
                ))
              : '—'}
          </p>
        </div>
      </div>
    </div>
  );
}

function Overview() {
  const {warehouseId, period} = useRtScope();
  const whs = useWarehouses();
  const whName = warehouseId ? (whs.find(w => w.id === warehouseId)?.name ?? 'Warehouse') : 'All warehouses';
  const range = {warehouseId, from: period.from, to: period.to};
  const kpis = useLoad(sig => repo.kpis(range, {signal: sig}), [warehouseId, period.from, period.to]);
  const ana = useLoad(sig => repo.analytics(range, {signal: sig}), [warehouseId, period.from, period.to]);
  const [status, setStatus] = useState<StatusTab>('');
  const [type, setType] = useState<ReturnType | ''>('');
  const [text, setText] = useState('');
  const [qv, setQv] = useState('');
  const list = useReturns({
    warehouseId,
    status: status || undefined,
    type: type || undefined,
    q: qv || undefined,
  });
  const k = kpis.data;
  const chg = k?.delta.changePct.total;

  const hero = (
    <>
      <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1.75fr_1fr]">
        <div className="p-5">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-brand">
            <span className="grid size-3.5 place-items-center rounded-sm bg-green text-[0.5rem] text-white">✓</span> FarmX Warehouse · Returns &amp; Reverse Logistics
          </p>
          <h2 className="mt-1.5 text-[1.7rem] font-bold tracking-tight">Returns &amp; Reverse Logistics</h2>
          <p className="mt-1 text-[0.72rem] text-ink-2">Return request → RTO / reverse pickup → dock receiving → QC → disposition → credit note / RTV.</p>
          <div className="mt-3 flex gap-2 text-[0.72rem] font-semibold">
            <span className="rounded-md bg-muted px-2.5 py-1">{whName}</span>
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-brand">
              {period.from} – {period.to}
            </span>
          </div>
        </div>
        <div className="relative hidden min-h-[150px] md:block">
          <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="420px" className="object-cover" />
          <button type="button" onClick={() => (kpis.retry(), ana.retry(), list.reload())} className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[0.72rem] text-ink-2 backdrop-blur">
            Refresh <RefreshCw size={11} />
          </button>
        </div>
      </section>
      <GFTabs cfg={RETURNS_FLOW} />
      {kpis.status === 'error' ? (
        <ApiErrorState error={kpis.error} onRetry={kpis.retry} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <GFKpi label="Returns in period" value={nf(k?.total)} hint={chg === null || chg === undefined ? 'vs previous period: —' : `${chg > 0 ? '+' : ''}${chg}% vs previous period`} icon={<RotateCcw size={16} />} />
          <GFKpi label="In process" value={nf(k?.inProcess)} hint={`${nf(k?.inTransit)} in transit · ${nf(k?.closed)} closed`} icon={<Truck size={16} />} />
          <GFKpi label="Cancelled" value={nf(k?.rejected)} hint="Cancelled before pickup" icon={<ClipboardCheck size={16} />} />
          <GFKpi
            label="Refund / credit value"
            value={k?.refundCreditPaise === null || k?.refundCreditPaise === undefined ? <ComingSoon /> : paise(k.refundCreditPaise)}
            hint="Credit notes live in order-service"
            icon={<FileText size={16} />}
          />
        </div>
      )}
      <GFCard title="Reverse logistics journey">
        <GFSteps steps={(ana.data?.flow ?? []).map(f => `${humanize(f.stage)} · ${f.count}`)} />
        {ana.status === 'error' ? <ApiErrorState error={ana.error} onRetry={ana.retry} /> : null}
      </GFCard>
      <GFCard title="Returns analytics">{ana.data ? <Analytics a={ana.data} /> : ana.status === 'error' ? null : <Empty>Loading…</Empty>}</GFCard>
    </>
  );
  return (
    <GFPage cfg={RETURNS_FLOW} slug="" hero={hero}>
      <GFCard
        title="Return requests"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select value={type} onChange={e => setType(e.target.value as ReturnType | '')} aria-label="Type" className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]">
              <option value="">All types</option>
              <option value="CUSTOMER_RETURN">Customer returns</option>
              <option value="RTO">RTO</option>
            </select>
            <form onSubmit={e => (e.preventDefault(), setQv(text.trim()))}>
              <input value={text} onChange={e => setText(e.target.value)} maxLength={30} placeholder="Search return / shipment no." aria-label="Search" className="h-8 w-52 rounded-lg border border-line bg-surface px-2 text-[0.76rem]" />
            </form>
          </div>
        }>
        <Tabs tabs={STATUS_TABS} value={status} onChange={setStatus} />
        <ReturnRegister list={list} />
      </GFCard>
    </GFPage>
  );
}

export default function ReturnRequestsPage() {
  return (
    <Suspense>
      <Overview />
    </Suspense>
  );
}
