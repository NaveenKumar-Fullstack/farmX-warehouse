'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {InfoBox, Panel, RecvHeader, outlineBtn} from '@/components/inbound/InboundParts';
import {Badge, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {inboundRepository} from '@/repositories/inbound.repository';
import {MOCK_SCORECARD} from '@/mocks/inbound.mock';

/** Figma W6.13 "Vendor Scorecard": supplier performance from receiving outcomes. */
export default function ScorecardPage() {
  const [vendor, setVendor] = useState(Object.keys(MOCK_SCORECARD.vendors)[0]);
  const [period, setPeriod] = useState(MOCK_SCORECARD.periods[0]);
  const res = useResource(() => inboundRepository.scorecard(vendor, period), [vendor, period]);
  const r = res.data;

  if (res.status === 'error' && !r) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!r) return <PageSkeleton />;
  const {data: d, targets: t} = r;
  const loading = res.status === 'loading';

  // lower-is-better metrics compare the other way round
  const kpis = [
    {label: 'OTIF', value: `${d.otif}%`, target: `Target ${t.otif}%`, met: d.otif >= t.otif},
    {label: 'Receipt variance', value: `${d.variance}%`, target: `Target < ${t.variance}%`, met: d.variance < t.variance},
    {label: 'Rejection', value: `${d.rejection}%`, target: `Target < ${t.rejection}%`, met: d.rejection < t.rejection},
    {label: 'Expiry quality', value: `${d.expiry}%`, target: `Target ${t.expiry}%`, met: d.expiry >= t.expiry},
  ];
  const bars = [
    {label: 'OTIF', value: d.otif, met: d.otif >= t.otif},
    {label: 'Receipt accuracy', value: +(100 - d.variance).toFixed(1), met: d.variance < t.variance},
    {label: 'QC acceptance', value: d.acceptance, met: d.acceptance >= t.acceptance},
    {label: 'Expiry quality', value: d.expiry, met: d.expiry >= t.expiry},
  ];
  const band = d.rating >= 90 ? {label: 'Preferred supplier', tone: 'green' as const} : d.rating >= 80 ? {label: 'Needs improvement', tone: 'orange' as const} : {label: 'At risk', tone: 'red' as const};

  const sel = 'w-full appearance-none bg-transparent pr-6 text-[1rem] outline-none';

  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.13" title="Vendor Scorecard" subtitle="Measure supplier performance using receiving, quality and variance outcomes." />

      <div className="grid gap-3 sm:grid-cols-3 xl:pr-[3%]">
        <InfoBox label="Warehouse">{r.warehouse}</InfoBox>
        <InfoBox label="Period">
          <span className="relative block">
            <select value={period} onChange={e => setPeriod(e.target.value)} aria-label="Period" className={sel}>
              {r.periods.map(p => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 text-ink-3" />
          </span>
        </InfoBox>
        <InfoBox label="Vendor">
          <span className="relative block">
            <select value={vendor} onChange={e => setVendor(e.target.value)} aria-label="Vendor" className={sel}>
              {r.vendors.map(v => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 text-ink-3" />
          </span>
        </InfoBox>
      </div>

      <div className={cn('space-y-5 transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map(k => (
            <div key={k.label} className="rounded-xl border border-line bg-surface px-4 py-4">
              <p className="text-[0.86rem] text-ink-2">{k.label}</p>
              <p className="mt-1 text-[1.6rem] font-semibold tracking-tight">{k.value}</p>
              <p className={cn('mt-0.5 text-[0.82rem]', k.met ? 'text-green' : 'text-orange')}>{k.target}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] lg:items-start [&>*]:min-w-0">
          <Panel>
            <h2 className="text-[1.3rem] font-semibold tracking-tight">Performance vs target</h2>
            <div className="mt-4 space-y-4">
              {bars.map(b => (
                <div key={b.label} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_3.2rem] items-center gap-3 text-[0.92rem]">
                  <span className="truncate">{b.label}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-surface-2">
                    <span className={cn('block h-full rounded-full transition-[width] duration-700', b.met ? 'bg-green' : 'bg-orange')} style={{width: `${b.value}%`}} />
                  </span>
                  <span className="text-right font-medium">{b.value}%</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <h2 className="text-[1.3rem] font-semibold tracking-tight">Overall supplier rating</h2>
            <p className="mt-2 text-[clamp(1.9rem,3vw,2.3rem)] font-semibold tracking-tight">
              {d.rating}
              <span className="text-[1.1rem] font-normal text-ink-2">/100</span>
            </p>
            <Badge tone={band.tone} className="mt-2">
              {band.label}
            </Badge>
            <p className="mt-3 text-[0.95rem] text-ink-2">
              {d.claims} open claim{d.claims === 1 ? '' : 's'} · {d.overdue} overdue debit note{d.overdue === 1 ? '' : 's'}
            </p>
            <Link href="/receiving/debit-note" className={cn(outlineBtn, 'mt-4')}>
              Review debit note
            </Link>
          </Panel>
        </div>

        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Shipments in period</h2>
          <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[520px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
                <tr>
                  <th className="px-3 py-3">Shipment</th>
                  <th className="px-3 py-3">Received</th>
                  <th className="px-3 py-3">Variance</th>
                  <th className="px-3 py-3">QC result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.shipments.map(s => (
                  <tr key={s.id}>
                    <td className="px-3 py-2.5 font-medium">{s.id}</td>
                    <td className="px-3 py-2.5">{s.received}</td>
                    <td className="px-3 py-2.5">{s.variance}</td>
                    <td className="px-3 py-2.5">{s.qc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <div className="flex justify-end">
        <Link href="/receiving" className={outlineBtn}>
          Back to queue
        </Link>
      </div>
    </div>
  );
}
