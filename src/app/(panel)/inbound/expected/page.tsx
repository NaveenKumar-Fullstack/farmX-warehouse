'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {BellRing, PauseCircle, Search, Truck} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Chip} from '@/components/dashboard/DashKit';
import {DashHero, HeroFilters} from '@/components/dashboard/Hero';
import {FormModal, InboundTabs} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ApiErrorState, EmptyState, Pager} from '@/components/ui/ApiStates';
import {cn, fmt} from '@/lib/hooks';
import {addDays, istToday} from '@/lib/dateRange';
import {STAGE_TONE, dateTimeOf, gateShipmentsRepository as repo, type ShipmentRow} from '@/repositories/gate-shipments.repository';
import {useCan} from '@/store/shell';
import {useScope} from '@/store';

const LIMIT = 10;
/** "Yet to receive" = every tab before completion (server filter). */
const YET = 'expected,arrived,inProgress,blocked';

/** Figma "Expected Shipments" (gate/shipments, next 30 days). */
export default function ExpectedShipmentsPage() {
  const router = useRouter();
  const can = useCan();
  const scope = useScope(s => s.warehouse);
  const wh = scope && scope !== 'all' ? scope : '';
  const [tab, setTab] = useState<'expected' | 'yet'>('expected');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [arrive, setArrive] = useState<ShipmentRow | null>(null);
  const today = istToday();
  const range = {from: today, to: addDays(today, 29)};

  useEffect(() => {
    const t = setTimeout(() => (setQ(text.trim()), setPage(1)), 350);
    return () => clearTimeout(t);
  }, [text]);

  const counts = useLoad(sig => (wh ? repo.counts(wh, range, {signal: sig}) : Promise.resolve(null)), [wh, range.from, range.to]);
  const list = useLoad(
    sig => (wh ? repo.shipments(wh, {...range, q: q || undefined, ...(tab === 'expected' ? {tab: 'expected' as const} : {tab: 'all' as const, statuses: YET})}, page, LIMIT, {signal: sig}) : Promise.resolve(null)),
    [wh, range.from, range.to, q, tab, page],
  );

  const hero = (
    <DashHero title="Expected Shipments" subtitle="Vendor-created shipments due at the warehouse, from ASN to gate arrival." badge={false} art={<AssetImage name="truck" priority sizes="360px" className="hidden h-auto w-full max-w-[360px] justify-self-end md:block" />}>
      <HeroFilters compact />
    </DashHero>
  );
  if (!wh)
    return (
      <div className="space-y-5">
        {hero}
        <InboundTabs />
        <EmptyState title="Select a warehouse" body="Pick a warehouse in the switcher above to see its expected shipments." />
      </div>
    );

  const c = counts.data;
  const kpis = [
    {label: 'Expected', value: c?.expected, hint: 'Next 30 days'},
    {label: 'At Gate / Dock', value: c?.AT_DOCK, hint: 'Pending checks'},
    {label: 'Receiving', value: c?.RECEIVING, hint: 'Unloading'},
    {label: 'Blocked / Held', value: c?.blocked, hint: 'Need attention'},
  ];
  const rows = list.data?.items ?? [];
  const operate = can('gate.operate');
  const act = (r: ShipmentRow) => (r.stage === 'EXPECTED' && operate ? setArrive(r) : router.push(`/inbound/shipments/${r.id}`));

  return (
    <div className="space-y-5">
      {hero}
      <InboundTabs />

      {counts.status === 'error' && !c ? <ApiErrorState error={counts.error} onRetry={counts.retry} title="Couldn’t load the counts" /> : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(k => (
          <div key={k.label} className="rise rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.95rem] font-semibold text-ink-2">{k.label}</p>
            <p className="mt-2 flex items-baseline gap-3">
              <span className="text-[1.8rem] leading-none font-bold">{typeof k.value === 'number' ? fmt(k.value) : '—'}</span>
              <span className="text-[0.9rem] text-ink-2">{k.hint}</span>
            </p>
          </div>
        ))}
      </div>

      <section className="rise rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[1.3rem] font-semibold">Vendor shipments</h2>
          <label className="flex h-10 w-full items-center gap-2 rounded-md border border-line px-3 text-ink-3 focus-within:border-brand sm:w-[240px]">
            <Search size={14} />
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Search shipment, vendor, PO, vehicle" aria-label="Search shipments" className="min-w-0 flex-1 bg-transparent text-[0.84rem] text-ink outline-none placeholder:text-ink-3" />
          </label>
          <div role="tablist" aria-label="Shipment list" className="grid grid-cols-2 rounded-xl bg-surface-2 p-1">
            {(
              [
                ['expected', 'Expected shipments'],
                ['yet', 'Yet to receive'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => (setTab(id), setPage(1))} className={cn('h-10 rounded-lg px-5 text-[0.92rem] font-semibold', tab === id ? 'bg-[linear-gradient(180deg,#e2451a,#b8320d)] text-white' : 'text-ink-2 hover:text-ink')}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {list.status === 'error' && !list.data ? (
          <ApiErrorState error={list.error} onRetry={list.retry} className="mt-4" />
        ) : (
          <>
            <div className="thin-scroll mt-4 overflow-x-auto">
              <table className={cn('w-full min-w-[820px] text-left', list.status === 'loading' && 'opacity-60')}>
                <thead>
                  <tr className="bg-surface-2 text-[0.9rem] font-semibold">
                    {['Shipment', 'PO', 'Vendor', 'ETA', 'Quantity', 'State', 'Action'].map(h => (
                      <th key={h} className={cn('px-3 py-3', h === 'State' || h === 'Action' ? 'text-center' : '')}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.id} className="border-b border-line text-[0.92rem] text-ink-2 last:border-0">
                      <td className="px-3 py-3.5 font-medium text-ink">{r.shipmentNo}</td>
                      <td className="px-3 py-3.5">{r.poNo ?? r.poRef ?? '—'}</td>
                      <td className="px-3 py-3.5">{r.vendor.name ?? '—'}</td>
                      <td className="px-3 py-3.5 whitespace-nowrap">{dateTimeOf(r.etaAt)}</td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        {fmt(r.totalUnits)} units{r.payloadLabel ? <span className="block text-[0.8rem] text-ink-3">{r.payloadLabel}</span> : null}
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <Chip tone={r.delayed ? 'red' : STAGE_TONE[r.stage]} className="min-w-[120px] justify-center !rounded-xl !py-2">
                          {r.delayed ? 'Overdue' : r.stageLabel}
                        </Chip>
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <button onClick={() => act(r)} className="h-8 min-w-[72px] rounded-md bg-[linear-gradient(180deg,#e2451a,#b8320d)] px-3 text-[0.86rem] font-semibold text-white hover:brightness-110">
                          {r.stage === 'EXPECTED' && operate ? 'Gate' : 'View'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {list.data && rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-ink-2">
                        {q ? 'No shipments match.' : 'No shipments due in the next 30 days.'}
                      </td>
                    </tr>
                  ) : null}
                  {!list.data ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-ink-3">
                        Loading…
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <Pager meta={list.data?.meta} page={page} limit={LIMIT} onPage={setPage} loading={list.status === 'loading'} rowsShown={rows.length} />
          </>
        )}
      </section>

      <section className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-surface px-4 py-3 shadow-card">
        <p className="flex-1 text-[0.92rem] font-semibold text-ink-2">Related actions</p>
        <Link href="/gate/asn" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-[0.9rem] font-semibold hover:border-brand hover:text-brand">
          <BellRing size={15} /> Send ASN reminder
        </Link>
        <Link href="/gate/asn" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-[0.9rem] font-semibold hover:border-brand hover:text-brand">
          <PauseCircle size={15} /> Place ASN on hold
        </Link>
        {operate ? (
          <Link href="/gate/entry" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-[0.9rem] font-semibold text-white hover:brightness-105">
            <Truck size={15} /> Record arrival
          </Link>
        ) : null}
      </section>

      <FormModal
        open={!!arrive}
        onClose={() => setArrive(null)}
        title="Ready for gate arrival"
        desc="Expected shipment: record the vehicle arrival at the gate."
        fields={[
          {label: 'Shipment', value: arrive?.shipmentNo ?? ''},
          {label: 'Vendor', value: arrive?.vendor.name ?? '—'},
          {label: 'PO', value: arrive?.poNo ?? arrive?.poRef ?? '—'},
          {label: 'Status', value: arrive ? `${arrive.stageLabel} · ETA ${dateTimeOf(arrive.etaAt)}` : ''},
        ]}
        primary="Record arrival"
        onPrimary={() => {
          const id = arrive?.id;
          setArrive(null);
          if (id) router.push(`/gate/entry?shipment=${encodeURIComponent(id)}`);
        }}
      />
    </div>
  );
}
