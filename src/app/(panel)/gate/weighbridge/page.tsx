'use client';
import Link from 'next/link';
import {useState} from 'react';
import {Scale} from 'lucide-react';
import {FlowHead, gateCrumbs, KV, Line} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

/** Variances above ±2% (gate tolerance) are shown in red. */
const overTolerance = (text: string) => Math.abs(Number(/\(([+−-]?[\d.]+)%\)/.exec(text)?.[1]?.replace('−', '-') ?? 0)) > 2;

/** Figma "Weighbridge Measurement". */
export default function WeighbridgeMeasurementPage() {
  const res = useResource(gateflowRepository.vehicle);
  const [recorded, setRecorded] = useState(false);

  const head = <FlowHead crumbs={gateCrumbs('Weighbridge Measurement')} icon={<Scale size={24} />} title="Weighbridge Measurement" subtitle="Capture vehicle weight, calculate net load and proceed for gate approval." />;
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  const v = d.vehicle;
  const w = d.weigh;
  const net = w.gross - w.tare;
  const diff = net - w.expected;
  const pct = (diff / w.expected) * 100;
  const sign = diff >= 0 ? '+' : '−';
  const varianceText = `${sign}${fmt(Math.abs(diff))} kg (${sign}${Math.abs(pct).toFixed(1)}%)`;
  const history = recorded ? [{no: 'WB-2026-0048', at: w.time.replace(' |', ','), vehicle: v.vehicle, gross: w.gross, tare: w.tare, net, variance: varianceText, status: 'Captured', op: w.operator}, ...d.history] : d.history;

  return (
    <div className="space-y-5">
      {head}
      <div className="grid items-start gap-5 xl:grid-cols-[360px_1fr]">
        <div className="space-y-5">
          <section className="rise rounded-[22px] border border-line bg-surface p-4 shadow-card">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 text-[1.1rem] font-semibold">Vehicle &amp; ASN Summary</h2>
              <span className="rounded-md bg-orange-soft px-2 py-1 text-[0.76rem] font-semibold text-[#a24a12] dark:text-orange">At Weighbridge</span>
            </div>
            <AssetImage name="truckPhoto" sizes="340px" className="-scale-x-100 mt-3 aspect-[16/7] w-full rounded-xl object-cover" />
            <div className="mt-2">
              <Line k="Vehicle No." v={v.vehicle} className="!border-0 !py-1.5" />
              <Line k="Driver Name" v={v.driver} className="!border-0 !py-1.5" />
              <Line k="Contact No." v={v.contact} className="!border-0 !py-1.5" />
              <Line k="License No." v={v.license} className="!border-0 !py-1.5" />
            </div>
          </section>
          <section className="rise rounded-[22px] border border-line bg-surface p-4 shadow-card">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 text-[1.1rem] font-semibold">ASN / Shipment Details</h2>
              <span className="rounded-md bg-blue-soft px-2 py-1 text-[0.76rem] font-semibold tracking-wide text-blue">{v.asn}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 [&_p:first-child]:normal-case [&_p:first-child]:tracking-normal [&_p:first-child]:font-normal">
              <KV k="PO No." v={v.po} />
              <KV k="Vendor" v={v.vendor} />
              <KV k="Items" v="12" />
              <KV k="Expected Qty." v={v.qty} />
              <KV k="Product Type" v="Feed Supplements" />
              <KV k="Storage" v="Ambient (15–25°C)" />
            </div>
          </section>
        </div>

        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-[1.2rem] font-semibold">Weight Capture</h2>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-green-soft px-2 py-1 text-[0.78rem] font-semibold text-[#0f6b4f] dark:text-green">
              <span className="size-1.5 rounded-full bg-green" /> Scale Connected
            </span>
            <span className="text-[0.78rem] font-semibold tracking-wide text-ink-2">Last Sync: {w.sync}</span>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-[1.25fr_1fr]">
            <div className="relative">
              <AssetImage name="truckPhoto" sizes="420px" className="-scale-x-100 h-full min-h-[240px] w-full rounded-xl object-cover" />
              <span className="absolute top-3 right-3 rounded-lg bg-[#1c1c1c] px-3 py-1.5 font-semibold text-white">{fmt(w.gross)} kg</span>
            </div>
            <div className="grid gap-3">
              {[
                ['Gross Weight', w.gross, 'bg-orange-soft/50 border-[#f6dccb]'],
                ['Tare Weight', w.tare, 'bg-orange-soft/50 border-[#f6dccb]'],
                ['Net Weight', net, 'bg-green-soft/60 border-green/15 text-[#0f6b4f] dark:text-green'],
              ].map(([k, val, cls]) => (
                <div key={k as string} className={cn('rounded-xl border px-4 py-3', cls as string)}>
                  <p className="text-[0.84rem] font-medium">{k}</p>
                  <p className="mt-1 text-[1.7rem] leading-none font-semibold">{fmt(val as number)} kg</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
            <div>
              <p className="text-[0.84rem] text-ink-2">Weighing Time</p>
              <p className="font-semibold">{w.time}</p>
            </div>
            <div>
              <p className="text-[0.84rem] text-ink-2">Operator</p>
              <p className="font-semibold">{w.operator}</p>
            </div>
            <div>
              <p className="text-[0.84rem] text-ink-2">Weighing Status</p>
              <span className="mt-0.5 inline-block rounded-full bg-green-soft px-2.5 py-0.5 text-[0.78rem] font-semibold tracking-wide text-[#0f6b4f] dark:text-green">✓ Weight Captured</span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={() => (recorded ? toast.info('Already recorded', 'WB-2026-0048 is in the measurement history.') : (setRecorded(true), toast.success('Weight recorded', `WB-2026-0048 · Net ${fmt(net)} kg`)))}
              className="h-11 rounded-md bg-[#b5470f] px-5 font-semibold text-white hover:brightness-110">
              {recorded ? 'Weight Recorded ✓' : 'Record Weight'}
            </button>
            <Link href="/gate/variance" className="inline-flex h-11 items-center rounded-md border border-[#e2451a] px-5 font-semibold text-[#b5470f] hover:bg-orange-soft/40 dark:text-orange">
              Report Weight Variance
            </Link>
            <Link href="/gate/approval" className="inline-flex h-11 items-center rounded-md bg-orange-soft px-5 font-semibold text-[#b5470f] hover:brightness-95 dark:text-orange">
              Next: Gate Approval / Decision →
            </Link>
          </div>
          <div className="mt-4 rounded-xl border border-[#f6dccb] bg-orange-soft/40 px-4 py-3">
            <p className="text-[0.92rem] text-[#7a2e0e] dark:text-orange">
              <b>Weight Variance:</b> Net weight is {Math.abs(pct).toFixed(1)}% {diff >= 0 ? 'higher' : 'lower'} than expected (Expected: {fmt(w.expected)} kg | Difference: {sign}
              {fmt(Math.abs(diff))} kg).
            </p>
            <Link href="/gate/variance" className="mt-2 inline-flex h-8 items-center rounded-md border border-line bg-surface px-3 text-[0.84rem] font-semibold hover:border-brand">
              View Details
            </Link>
          </div>
        </section>
      </div>

      <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
        <h2 className="text-[1.2rem] font-semibold">Measurement History</h2>
        <div className="thin-scroll mt-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[1000px] text-left">
            <thead>
              <tr className="bg-surface-2 text-[0.84rem] font-semibold text-ink-2">
                {['Weighing No.', 'Date & Time', 'Vehicle No.', 'Gross Weight', 'Tare Weight', 'Net Weight', 'Variance', 'Status', 'Operator'].map(h => (
                  <th key={h} className="px-3 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.map(h => (
                <tr key={h.no} className="border-t border-line text-[0.88rem]">
                  <td className="px-3 py-3.5 font-bold">{h.no}</td>
                  <td className="px-3 py-3.5">{h.at}</td>
                  <td className="px-3 py-3.5">{h.vehicle}</td>
                  <td className="px-3 py-3.5">{fmt(h.gross)} kg</td>
                  <td className="px-3 py-3.5">{fmt(h.tare)} kg</td>
                  <td className="px-3 py-3.5 font-bold">{fmt(h.net)} kg</td>
                  <td className={cn('px-3 py-3.5', overTolerance(h.variance) ?'text-[#d33a2c]' : 'text-ink-2')}>{h.variance}</td>
                  <td className="px-3 py-3.5">
                    <span className="rounded-full bg-green-soft px-2.5 py-1 text-[0.76rem] font-semibold text-[#0f6b4f] dark:text-green">✓ {h.status}</span>
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">{h.op}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
