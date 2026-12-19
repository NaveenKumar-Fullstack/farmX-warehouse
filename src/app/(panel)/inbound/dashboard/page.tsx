'use client';
import Link from 'next/link';
import {useState} from 'react';
import {AlertTriangle, CalendarDays, FileText, Package, QrCode, ShieldCheck, Truck, Warehouse} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Chip} from '@/components/dashboard/DashKit';
import {DashHero, HeroFilters} from '@/components/dashboard/Hero';
import {ConsignmentCard} from '@/components/inbound/ConsignmentCard';
import {ApiErrorState, EmptyState, Pager} from '@/components/ui/ApiStates';
import {CardLink, rowLink} from '@/components/ui/CardLink';
import {Dropdown} from '@/components/ui/Dropdown';
import {cn, fmt} from '@/lib/hooks';
import {addDays, istToday} from '@/lib/dateRange';
import {STAGE_TONE, dateTimeOf, gateShipmentsRepository as repo, type ShipmentRow, type ShipmentTab} from '@/repositories/gate-shipments.repository';
import {useCan} from '@/store/shell';
import {useScope} from '@/store';

const ICONS = {box: Package, truck: Truck, shield: ShieldCheck, file: FileText, qr: QrCode, warehouse: Warehouse} as const;
const LIMIT = 10;
type Window = 'today' | '7d' | '30d';
/** D-74 02.114 incoming-shipment tabs (gate/shipments `tab`, badges from gate/shipments/counts). */
const FILTERS: {id: Extract<ShipmentTab, 'all' | 'IN_TRANSIT' | 'AT_DOCK' | 'RECEIVING' | 'RECEIVED'>; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'IN_TRANSIT', label: 'In transit'},
  {id: 'AT_DOCK', label: 'At dock'},
  {id: 'RECEIVING', label: 'Receiving'},
  {id: 'RECEIVED', label: 'Received'},
];
const RULES = [
  {title: 'Vendor owns ASN creation', text: 'Warehouse Manager verifies; no warehouse-side creation'},
  {title: '3PL needs LR copy', text: 'Vendor-uploaded LR is required'},
  {title: 'Goods Received Note (GRN)', text: 'Generated only after quantity, QC and documents are clear'},
];
const STEPS = [
  {n: '1. ASN', text: 'Vendor Shipment (Review & Verify)', icon: 'box', href: '/gate/asn'},
  {n: '2. Gate', text: 'Vehicle Entry & Dock Schedule', icon: 'truck', href: '/gate'},
  {n: '3. QC', text: 'Receiving & Quality Check', icon: 'shield', href: '/receiving/quality'},
  {n: '4. GRN', text: 'Goods Received Note', icon: 'file', href: '/inbound'},
  {n: '5. QR', text: 'Label Generation & Printing', icon: 'qr', href: '/qr-label'},
  {n: '6. Put-away', text: 'Storage & Inventory Update', icon: 'warehouse', href: '/put-away'},
] as const;

const action = (r: ShipmentRow) => (r.stage === 'EXPECTED' ? 'Review' : r.activeEntryId ? 'Track' : 'View');

/** Figma "Inbound Operations" dashboard. */
export default function InboundDashboardPage() {
  const can = useCan();
  const scope = useScope(s => s.warehouse);
  const wh = scope && scope !== 'all' ? scope : '';
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const [win, setWin] = useState<Window>('7d');
  const [page, setPage] = useState(1);
  const today = istToday();
  const range = {from: today, to: win === 'today' ? today : addDays(today, win === '7d' ? 6 : 29)};

  const overview = useLoad(sig => (wh && can('inventory.view') ? repo.receivingOverview(wh, {signal: sig}) : Promise.resolve(null)), [wh]);
  const counts = useLoad(sig => (wh ? repo.counts(wh, range, {signal: sig}) : Promise.resolve(null)), [wh, range.from, range.to]);
  const list = useLoad(sig => (wh ? repo.shipments(wh, {tab: filter, ...range}, page, LIMIT, {signal: sig}) : Promise.resolve(null)), [wh, filter, range.from, range.to, page]);
  const noReceipt = useLoad(sig => (wh ? repo.noReceipt(wh, 5, {signal: sig}) : Promise.resolve(null)), [wh]);

  const hero = (
    <DashHero
      title="Inbound Operations"
      subtitle="Manage inbound shipments from vendor ASN to put-away.">
      <HeroFilters />
    </DashHero>
  );
  if (!wh)
    return (
      <div className="space-y-5">
        {hero}
        <EmptyState title="Select a warehouse" body="Pick a warehouse in the switcher above to see its inbound operations." />
      </div>
    );

  const o = overview.data;
  const n = (v: number | null | undefined) => (v === null || v === undefined ? '—' : fmt(v));
  const kpis = [
    {label: 'EXPECTED TODAY', value: n(o?.expectedConsignments), href: '/inbound/expected', icon: 'box'},
    {label: 'AT GATE', value: n(o?.atGate), href: '/gate', icon: 'truck'},
    {label: 'IN RECEIVING / QC', value: o ? fmt(o.inReceiving + o.awaitingQc) : '—', href: '/receiving', icon: 'shield'},
    {label: 'GRN READY', value: n(o?.grnReady), href: '/inbound/grn-queue', icon: 'file'},
    {label: 'QR PENDING', value: n(o?.qrPending), href: '/qr-label/queue', icon: 'qr'},
    {label: 'PUT-AWAY PENDING', value: n(o?.putawayPending), href: '/put-away', icon: 'warehouse'},
  ] as const;
  const rows = list.data?.items ?? [];
  const first = rows.find(r => r.stage !== 'COMPLETED') ?? rows[0];

  return (
    <div className="space-y-5">
      {hero}

      {overview.status === 'error' && !o ? <ApiErrorState error={overview.error} onRetry={overview.retry} title="Couldn’t load the inbound KPIs" /> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {kpis.map(k => {
          const I = ICONS[k.icon];
          return (
            <CardLink key={k.label} href={k.href} className="flex items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-[#a24a12] dark:text-orange">
                <I size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[1.6rem] leading-none font-bold">{k.value}</p>
                <p className="mt-1.5 text-[0.74rem] leading-tight font-semibold tracking-[0.08em] text-ink-2">{k.label}</p>
              </div>
            </CardLink>
          );
        })}
      </div>

      <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[1.5rem] font-semibold tracking-tight">All Shipments</h2>
          <Dropdown
            value={win}
            onChange={v => (setWin(v), setPage(1))}
            ariaLabel="Arrival window"
            icon={<CalendarDays size={15} />}
            className="rounded-md"
            options={[
              {id: 'today', label: 'Today'},
              {id: '7d', label: 'Next 7 Days'},
              {id: '30d', label: 'Next 30 Days'},
            ]}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5" role="tablist" aria-label="Shipment status">
          {FILTERS.map(f => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => (setFilter(f.id), setPage(1))}
              className={cn('h-9 rounded-lg border px-3.5 text-[0.86rem] font-semibold transition', filter === f.id ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink-2 hover:text-ink')}>
              {f.label}
              {counts.data ? ` (${fmt(counts.data[f.id])})` : ''}
            </button>
          ))}
        </div>
        {list.status === 'error' && !list.data ? (
          <ApiErrorState error={list.error} onRetry={list.retry} className="mt-4" />
        ) : (
          <>
            <div className="thin-scroll mt-4 overflow-x-auto">
              <table className={cn('w-full min-w-[860px] text-left', list.status === 'loading' && 'opacity-60')}>
                <thead>
                  <tr className="bg-surface-2 text-[0.74rem] font-semibold tracking-[0.08em] text-ink-2 uppercase">
                    {['Consignment / PO', 'Vendor & Material', 'Expected Arrival', 'Bay', 'Status', 'Action'].map(h => (
                      <th key={h} className="px-3 py-3.5 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(s => (
                    <tr key={s.id} className="border-b border-line text-[0.9rem] last:border-0">
                      <td className="px-3 py-3.5">
                        <p className="font-semibold">{s.shipmentNo}</p>
                        <p className="text-[0.82rem] text-ink-2">{s.poNo ?? s.poRef ?? '—'}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        <p className="font-semibold">{s.vendor.name ?? '—'}</p>
                        <p className="text-[0.82rem] text-ink-2">{s.payloadLabel || '—'}</p>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">{dateTimeOf(s.etaAt)}</td>
                      <td className="px-3 py-3.5 whitespace-nowrap">{s.bay.code ?? '—'}</td>
                      <td className="px-3 py-3.5">
                        <Chip tone={s.delayed ? 'red' : STAGE_TONE[s.stage]} className="!rounded-full !text-[0.76rem] tracking-wide">
                          {s.delayed ? 'Delayed' : s.stageLabel}
                        </Chip>
                      </td>
                      <td className="px-3 py-3.5">
                        <Link href={`/inbound/shipments/${s.id}`} className="text-[0.86rem] font-semibold whitespace-nowrap text-brand hover:underline">
                          {action(s)} →
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {list.data && rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-ink-2">
                        No shipments match these filters.
                      </td>
                    </tr>
                  ) : null}
                  {!list.data ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-ink-3">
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

      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr_1.1fr]">
        {first ? (
          <ConsignmentCard
            className="rise"
            href={`/inbound/shipments/${first.id}`}
            c={{
              id: first.shipmentNo,
              summary: [first.vendor.name, first.payloadLabel].filter(Boolean).join(' · ') || '—',
              status: first.stageLabel,
              vehicle: first.vehicleDisplay,
              ownership: first.poNo ?? first.poRef,
              carrier: null,
              expected: dateTimeOf(first.etaAt),
            }}
          />
        ) : (
          <section className="rise rounded-[20px] border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.74rem] font-semibold tracking-[0.1em] text-ink-2 uppercase">Active consignment</p>
            <p className="mt-6 text-center text-[0.9rem] text-ink-2">{list.data ? 'No shipments in this window.' : 'Loading…'}</p>
          </section>
        )}

        <section className="rise rounded-[20px] border border-line bg-surface p-4 shadow-card">
          <p className="text-[0.74rem] font-semibold tracking-[0.1em] text-ink-2 uppercase">Exceptions</p>
          <h3 className="mt-1 text-[1.15rem] font-semibold">Needs follow-up</h3>
          <ul className="mt-2">
            <li className="border-b border-line py-1">
              <Link href="/receiving/quality" className={cn(rowLink, 'flex min-h-9 items-center justify-between text-[0.88rem]')}>
                <span className="text-ink-2">QC holds</span> <b>{n(o?.qcHolds)}</b>
              </Link>
            </li>
            <li className="border-b border-line py-1">
              <Link href="/receiving/variances" className={cn(rowLink, 'flex min-h-9 items-center justify-between text-[0.88rem]')}>
                <span className="text-ink-2">Open discrepancies</span> <b>{n(o?.discrepancies)}</b>
              </Link>
            </li>
          </ul>
          <p className="mt-3 text-[0.8rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">Unloaded without goods receipt</p>
          {noReceipt.status === 'error' && !noReceipt.data ? (
            <ApiErrorState error={noReceipt.error} onRetry={noReceipt.retry} className="mt-2" />
          ) : !noReceipt.data ? (
            <p className="py-3 text-[0.86rem] text-ink-3">Loading…</p>
          ) : noReceipt.data.length === 0 ? (
            <p className="py-3 text-[0.86rem] text-ink-2">None — every unloaded truck has a receipt.</p>
          ) : (
            <ul>
              {noReceipt.data.map(e => (
                <li key={e.id} className="border-b border-line py-2.5 last:border-0">
                  <Link href={`/gate/entry?entry=${encodeURIComponent(e.id)}`} className="flex items-start gap-2 hover:text-brand">
                    <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.88rem] font-semibold">
                        {e.vehicleDisplay} · {e.entryNo}
                      </span>
                      <span className="block truncate text-[0.82rem] text-ink-2">
                        {[e.origin?.vendorName, e.shipmentNo, e.receiving.noReceiptReason].filter(Boolean).join(' · ') || e.statusLabel}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-3 border-t border-line pt-1">
            {RULES.map(r => (
              <li key={r.title} className="border-b border-line py-2.5 last:border-0">
                <p className="text-[0.84rem] font-semibold">{r.title}</p>
                <p className="mt-0.5 text-[0.82rem] text-ink-2">{r.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rise rounded-[20px] border border-line bg-surface p-4 shadow-card">
          <h3 className="text-[1.15rem] font-semibold">Inbound Steps</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {STEPS.map(s => {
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
