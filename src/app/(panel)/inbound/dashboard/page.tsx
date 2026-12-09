'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {CalendarDays, FileText, Filter, Package, QrCode, ShieldCheck, Truck, Warehouse} from 'lucide-react';
import {Chip} from '@/components/dashboard/DashKit';
import {DashHero, HeroFilters} from '@/components/dashboard/Hero';
import {ConsignmentCard} from '@/components/inbound/ConsignmentCard';
import {BoxPages} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {Dropdown} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {ShipmentFilter} from '@/mocks/gateflow.mock';
import {gateflowRepository} from '@/repositories/gateflow.repository';

const ICONS = {box: Package, truck: Truck, shield: ShieldCheck, file: FileText, qr: QrCode, warehouse: Warehouse} as const;
const PER_PAGE = 4;
type Window = '7d' | 'today' | '30d';

/** Figma "Inbound Operations" dashboard. */
export default function InboundDashboardPage() {
  const res = useResource(gateflowRepository.inbound);
  const [filter, setFilter] = useState<ShipmentFilter>('all');
  const [wh, setWh] = useState('all');
  const [win, setWin] = useState<Window>('7d');
  const [page, setPage] = useState(1);
  const rows = useMemo(() => (res.data?.shipments ?? []).filter(s => (filter === 'all' || s.filter === filter) && (wh === 'all' || s.warehouse === wh)), [res.data, filter, wh]);

  const hero = (
    <DashHero
      title="Inbound Operations"
      subtitle="Manage inbound shipments from vendor ASN to put-away."
      badge={false}
      art={<AssetImage name="truck" priority sizes="360px" className="hidden h-auto w-full max-w-[360px] justify-self-end md:block" />}>
      <HeroFilters compact />
    </DashHero>
  );
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{hero}<PageSkeleton /></div>;

  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const p = Math.min(page, pages);
  const shown = rows.slice((p - 1) * PER_PAGE, p * PER_PAGE);

  return (
    <div className="space-y-5">
      {hero}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {d.kpis.map(k => {
          const I = ICONS[k.icon];
          return (
            <div key={k.label} className="rise flex items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-[#a24a12] dark:text-orange">
                <I size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[1.6rem] leading-none font-bold">{k.value}</p>
                <p className="mt-1.5 text-[0.74rem] leading-tight font-semibold tracking-[0.08em] text-ink-2">{k.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[1.5rem] font-semibold tracking-tight">All Shipments</h2>
          <Dropdown
            value={win}
            onChange={v => setWin(v)}
            ariaLabel="Arrival window"
            icon={<CalendarDays size={15} />}
            className="rounded-md"
            options={[
              {id: 'today', label: 'Today'},
              {id: '7d', label: 'Next 7 Days'},
              {id: '30d', label: 'Next 30 Days'},
            ]}
          />
          <Dropdown
            value={wh}
            onChange={v => (setWh(v), setPage(1))}
            ariaLabel="Filter by warehouse"
            align="right"
            label={<Filter size={15} className={cn(wh !== 'all' && 'text-brand')} />}
            className="rounded-md"
            options={[
              {id: 'all', label: 'All warehouses'},
              {id: 'Mother WH – Eluru', label: 'Mother WH – Eluru'},
              {id: 'Tanuku C&F', label: 'Tanuku C&F'},
            ]}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5" role="tablist" aria-label="Shipment status">
          {d.filters.map(f => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => (setFilter(f.id), setPage(1))}
              className={cn('h-9 rounded-lg border px-3.5 text-[0.86rem] font-semibold transition', filter === f.id ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink-2 hover:text-ink')}>
              {f.label} ({f.count})
            </button>
          ))}
        </div>
        <div className="thin-scroll mt-4 overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead>
              <tr className="bg-surface-2 text-[0.74rem] font-semibold tracking-[0.08em] text-ink-2 uppercase">
                {['Consignment / PO', 'Vendor & Material', 'Expected Arrival', 'Warehouse', 'Status', 'Action'].map(h => (
                  <th key={h} className="px-3 py-3.5 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map(s => (
                <tr key={s.id} className="border-b border-line text-[0.9rem] last:border-0">
                  <td className="px-3 py-3.5">
                    <p className="font-semibold">{s.id}</p>
                    <p className="text-[0.82rem] text-ink-2">{s.po}</p>
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="font-semibold">{s.vendor}</p>
                    <p className="text-[0.82rem] text-ink-2">{s.material}</p>
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">{s.arrival}</td>
                  <td className="px-3 py-3.5 whitespace-nowrap">{s.warehouse}</td>
                  <td className="px-3 py-3.5">
                    <Chip tone={s.tone} className="!rounded-full !text-[0.76rem] tracking-wide">
                      {s.status}
                    </Chip>
                  </td>
                  <td className="px-3 py-3.5">
                    <Link href={s.href} className="text-[0.86rem] font-semibold whitespace-nowrap text-brand hover:underline">
                      {s.action} →
                    </Link>
                  </td>
                </tr>
              ))}
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-ink-2">
                    No shipments match these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <BoxPages page={p} pages={pages} onPage={setPage} total={rows.length ? `Showing ${(p - 1) * PER_PAGE + 1}–${(p - 1) * PER_PAGE + shown.length} of ${rows.length} shipments` : 'Showing 0 shipments'} />
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr_1.1fr]">
        <ConsignmentCard c={d.consignment} className="rise" />

        <section className="rise rounded-[20px] border border-line bg-surface p-4 shadow-card">
          <p className="text-[0.74rem] font-semibold tracking-[0.1em] text-ink-2 uppercase">Client logic</p>
          <h3 className="mt-1 text-[1.15rem] font-semibold">Non-negotiable rules</h3>
          <ul className="mt-2">
            {d.rules.map(r => (
              <li key={r.title} className="border-b border-line py-3 last:border-0">
                <p className="text-[0.88rem] font-semibold">{r.title}</p>
                <p className="mt-0.5 text-[0.85rem] text-ink-2">{r.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rise rounded-[20px] border border-line bg-surface p-4 shadow-card">
          <h3 className="text-[1.15rem] font-semibold">Inbound Steps</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {d.steps.map(s => {
              const I = ICONS[s.icon];
              return (
                <Link key={s.n} href={s.href} className="group min-h-[100px] rounded-2xl border border-line bg-surface p-3 shadow-card transition hover:border-brand">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[0.95rem] font-bold">{s.n}</span>
                    <I size={16} className="shrink-0 text-[#a24a12] dark:text-orange" />
                  </div>
                  <p className="mt-1 text-[0.74rem] leading-snug font-semibold tracking-[0.06em] text-ink-2">{s.text}</p>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
