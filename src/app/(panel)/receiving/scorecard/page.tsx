'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {InfoBox, Panel, RecvHeader, outlineBtn} from '@/components/inbound/InboundParts';
import {ApiErrorState, EmptyState, Pager} from '@/components/ui/ApiStates';
import {Badge, PageSkeleton, Skeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {dateTime, lastDays, receivingQcRepository as repo, type ScorecardShipment, type ScoreTargets} from '@/repositories/receiving-qc.repository';
import {scopeQuery, useScope} from '@/store';
import {useWarehouses} from '@/store/shell';

const PERIODS = [
  {id: '30', label: 'Last 30 days', days: 30},
  {id: '7', label: 'Last 7 days', days: 7},
  {id: '90', label: 'Last 90 days', days: 90},
] as const;
type PeriodId = (typeof PERIODS)[number]['id'];
/** Fallback when the response carries no targets (backend defaults, receiving.rules.ts DEFAULT_TARGETS). */
const DEFAULT_TARGETS: ScoreTargets = {otifPct: 95, receiptVariancePct: 2, rejectionPct: 1, expiryQualityPct: 90};
const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v}%`);
const BAND: Record<string, {label: string; tone: 'green' | 'blue' | 'orange' | 'red'}> = {
  A: {label: 'Preferred supplier', tone: 'green'},
  B: {label: 'Good', tone: 'blue'},
  C: {label: 'Needs improvement', tone: 'orange'},
  D: {label: 'At risk', tone: 'red'},
};

/** Figma W6.13 "Vendor Scorecard": supplier performance from receiving outcomes. */
export default function ScorecardPage() {
  const warehouse = useScope(s => s.warehouse);
  const warehouses = useWarehouses();
  const [vendor, setVendor] = useState('');
  const [period, setPeriod] = useState<PeriodId>('30');
  const days = PERIODS.find(p => p.id === period)?.days ?? 30;
  const range = lastDays(days);
  const vendors = useLoad(sig => repo.scorecards({...scopeQuery(), ...lastDays(days), page: 1, limit: 100}, {signal: sig}), [warehouse, days]);
  const res = useLoad(sig => repo.scorecard({...scopeQuery(), ...lastDays(days), vendorId: vendor || undefined}, {signal: sig}), [warehouse, days, vendor]);
  const ships = useKeyset<ScorecardShipment>(async (cursor, sig) => (vendor ? repo.scorecardShipments({vendorId: vendor, ...lastDays(days)}, cursor, {signal: sig}) : {items: [], meta: {}}), [vendor, days]);
  const r = res.data;

  if (res.status === 'error' && !r) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!r) return <PageSkeleton />;
  const loading = res.status === 'loading';
  const t = r.targets ?? DEFAULT_TARGETS;
  const whName = warehouse && warehouse !== 'all' ? (warehouses.find(w => w.id === warehouse)?.name ?? '—') : 'All warehouses';
  const vendorRows = vendors.data?.items ?? [];

  const kpis = [
    {label: 'OTIF', value: pct(r.otifPct), target: `Target ${t.otifPct}%`, met: r.otifPct !== null && r.otifPct >= t.otifPct},
    {label: 'Receipt variance', value: pct(r.receiptVariancePct), target: `Target ≤ ${t.receiptVariancePct}%`, met: r.receiptVariancePct !== null && r.receiptVariancePct <= t.receiptVariancePct},
    {label: 'Rejection', value: pct(r.rejectionPct), target: `Target ≤ ${t.rejectionPct}%`, met: r.rejectionPct !== null && r.rejectionPct <= t.rejectionPct},
    {label: 'Expiry quality', value: pct(r.expiryQualityPct), target: `Target ${t.expiryQualityPct}%`, met: r.expiryQualityPct !== null && r.expiryQualityPct >= t.expiryQualityPct},
  ];
  const bars = [
    {label: 'OTIF', value: r.otifPct, target: t.otifPct},
    {label: 'Expiry quality', value: r.expiryQualityPct, target: t.expiryQualityPct},
    {label: 'Acceptance', value: r.acceptancePct, target: Math.round((100 - t.rejectionPct) * 10) / 10},
  ];
  const band = r.rating.band ? BAND[r.rating.band] : undefined;
  const sel = 'w-full min-w-0 appearance-none truncate bg-transparent pr-6 text-[1rem] outline-none';

  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.13" title="Vendor Scorecard" subtitle="Track supplier delivery reliability, variance and quality." />

      <div className="grid gap-3 sm:grid-cols-3 xl:pr-[3%]">
        <InfoBox label="Warehouse">
          <span title={whName}>{whName}</span>
        </InfoBox>
        <InfoBox label="Period">
          <span className="relative block">
            <select value={period} onChange={e => setPeriod(e.target.value as PeriodId)} aria-label="Period" className={sel}>
              {PERIODS.map(p => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 text-ink-3" />
          </span>
        </InfoBox>
        <InfoBox label="Vendor">
          <span className="relative block">
            <select value={vendor} onChange={e => setVendor(e.target.value)} aria-label="Vendor" className={sel}>
              <option value="">All vendors</option>
              {vendorRows.map(v => (
                <option key={v.vendor.id} value={v.vendor.id}>
                  {v.vendor.name ?? v.vendor.code ?? 'Vendor'}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 text-ink-3" />
          </span>
        </InfoBox>
      </div>

      <div className={cn('space-y-5 transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
        <p className="px-1 text-[0.86rem] text-ink-2">
          {fmt(r.receivings)} GRN-posted receiving{r.receivings === 1 ? '' : 's'} · {range.from} to {range.to}
        </p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 [&>*]:min-w-0">
          {kpis.map(k => (
            <div key={k.label} className="rounded-xl border border-line bg-surface px-4 py-4">
              <p className="truncate text-[0.86rem] text-ink-2">{k.label}</p>
              <p className={cn('mt-1 truncate text-[1.6rem] font-semibold tracking-tight', k.value !== '—' && !k.met && 'text-orange')}>{k.value}</p>
              <p className="mt-0.5 truncate text-[0.82rem] text-ink-2" title={k.met ? 'On target' : 'Below target'}>
                {k.target}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] lg:items-start [&>*]:min-w-0">
          <Panel>
            <h2 className="text-[1.3rem] font-semibold tracking-tight">Performance vs target</h2>
            <div className="mt-4 space-y-4">
              {bars.map(b => (
                <div key={b.label}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <span className="text-[1rem]">{b.label}</span>
                    <span className="text-[0.86rem] text-ink-2">
                      {pct(b.value)} · Target {b.target}%
                    </span>
                  </div>
                  <span className="mt-2 block h-2 overflow-hidden rounded-full bg-surface-2">
                    <span className={cn('block h-full rounded-full transition-[width] duration-700', b.value !== null && b.value >= b.target ? 'bg-green' : 'bg-orange')} style={{width: `${Math.min(100, Math.max(0, b.value ?? 0))}%`}} />
                  </span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <h2 className="text-[1.3rem] font-semibold tracking-tight">Overall supplier rating</h2>
            <p className="mt-2 text-[clamp(1.9rem,3vw,2.3rem)] font-semibold tracking-tight">{r.rating.score === null ? '—' : `${r.rating.score} / 100`}</p>
            {band ? (
              <Badge tone={band.tone} className="mt-2">
                Band {r.rating.band} · {band.label}
              </Badge>
            ) : (
              <Badge tone="grey" className="mt-2">
                Not enough GRNs to rate
              </Badge>
            )}
            <p className="mt-3 text-[0.95rem] break-words text-ink-2">
              {r.claims.active} active claim{r.claims.active === 1 ? '' : 's'} · {r.claims.overdueResponses} overdue response{r.claims.overdueResponses === 1 ? '' : 's'}
            </p>
            <Link href="/receiving/debit-note" className={cn(outlineBtn, 'mt-4')}>
              Review debit notes
            </Link>
          </Panel>
        </div>

        {vendor ? (
          <div className="min-w-0 rounded-xl border border-line bg-surface">
            {ships.status === 'error' && ships.items.length === 0 ? (
              <ApiErrorState error={ships.error} onRetry={ships.reload} />
            ) : ships.items.length === 0 ? (
              ships.status === 'loading' ? <Skeleton className="m-3 h-32" /> : <EmptyState title="No shipments" body="No GRN-posted receivings from this vendor in the period." />
            ) : (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-[0.9rem]">
                  <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
                    <tr>
                      <th className="px-3 py-3">Shipment</th>
                      <th className="px-3 py-3">Received</th>
                      <th className="px-3 py-3">Expected / counted</th>
                      <th className="px-3 py-3">Damaged</th>
                      <th className="px-3 py-3">OTIF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {ships.items.map(s => (
                      <tr key={s.id}>
                        <td className="px-3 py-2.5">
                          <p className="font-medium">{s.rcvNo}</p>
                          <p className="text-[0.76rem] text-ink-3">{s.poNo ?? '—'}</p>
                        </td>
                        <td className="px-3 py-2.5">{dateTime(s.receivedAt)}</td>
                        <td className="px-3 py-2.5">
                          {fmt(s.expected)} / {fmt(s.counted)}
                        </td>
                        <td className="px-3 py-2.5">{fmt(s.damaged)}</td>
                        <td className="px-3 py-2.5">
                          <span className="flex flex-wrap gap-1.5">
                            <Badge tone={s.onTime ? 'green' : 'red'}>{s.onTime ? 'On time' : 'Late'}</Badge>
                            <Badge tone={s.inFull ? 'green' : 'amber'}>{s.inFull ? 'In full' : 'Short'}</Badge>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="px-3">
              <Pager meta={ships.data?.meta} page={1} limit={20} onLoadMore={ships.loadMore} loading={ships.status === 'loading'} />
            </div>
          </div>
        ) : (
          <div className="min-w-0 rounded-xl border border-line bg-surface">
            {vendors.status === 'error' && !vendors.data ? (
              <ApiErrorState error={vendors.error} onRetry={vendors.retry} />
            ) : !vendors.data ? (
              <Skeleton className="m-3 h-32" />
            ) : vendorRows.length === 0 ? (
              <EmptyState title="No vendors to score" body="Vendors appear once a GRN is posted for them in the period." />
            ) : (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-[0.9rem]">
                  <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
                    <tr>
                      <th className="px-3 py-3">Vendor</th>
                      <th className="px-3 py-3">GRNs</th>
                      <th className="px-3 py-3">OTIF</th>
                      <th className="px-3 py-3">Variance</th>
                      <th className="px-3 py-3">Rejection</th>
                      <th className="px-3 py-3">Rating</th>
                      <th className="px-3 py-3">Open claims</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {vendorRows.map(v => (
                      <tr key={v.vendor.id} className="cursor-pointer hover:bg-surface-2/60" onClick={() => setVendor(v.vendor.id)}>
                        <td className="max-w-[220px] px-3 py-2.5">
                          <p className="truncate font-medium" title={v.vendor.name ?? undefined}>
                            {v.vendor.name ?? '—'}
                          </p>
                          <p className="truncate text-[0.76rem] text-ink-3">{v.vendor.code ?? '—'}</p>
                        </td>
                        <td className="px-3 py-2.5">{fmt(v.receivings)}</td>
                        <td className="px-3 py-2.5">{pct(v.otifPct)}</td>
                        <td className="px-3 py-2.5">{pct(v.receiptVariancePct)}</td>
                        <td className="px-3 py-2.5">{pct(v.rejectionPct)}</td>
                        <td className="px-3 py-2.5">{v.rating.score === null ? '—' : `${v.rating.score}${v.rating.band ? ` · ${v.rating.band}` : ''}`}</td>
                        <td className="px-3 py-2.5">{fmt(v.openClaims)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {vendors.data?.meta.total !== undefined && vendors.data.meta.total > vendorRows.length ? <p className="px-3 py-2 text-[0.8rem] text-ink-3">Showing the top {vendorRows.length} of {fmt(vendors.data.meta.total)} vendors by receivings.</p> : null}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <Link href="/receiving" className={outlineBtn}>
          Back to queue
        </Link>
      </div>
    </div>
  );
}
