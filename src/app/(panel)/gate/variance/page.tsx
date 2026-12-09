'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {AlertCircle, AlertTriangle, Info} from 'lucide-react';
import {FlowChecks, FlowHead, gateCrumbs, Line} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {VARIANCE_REASONS, VARIANCE_TYPES} from '@/mocks/gateflow.mock';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

const sel = 'h-11 w-full rounded-md border border-line bg-surface px-3 text-[0.92rem] outline-none focus:border-brand';

/** Figma "Gate Variance". */
export default function GateVariancePage() {
  const router = useRouter();
  const res = useResource(gateflowRepository.vehicle);
  const [type, setType] = useState<string>(VARIANCE_TYPES[0]);
  const [reason, setReason] = useState<string>(VARIANCE_REASONS[0]);
  const [remarks, setRemarks] = useState('Heavy-duty wooden pallets used on shipment; seal FX-784563 remains intact. Escalating to gate approval for conditional clearance.');
  const [tried, setTried] = useState(false);

  const head = (
    <FlowHead
      crumbs={gateCrumbs('Gate Variance')}
      tone="soft"
      icon={<AlertTriangle size={24} />}
      title="Gate Variance"
      subtitle="Review and take action for weight or document variances before gate approval."
      right={<FlowChecks current={3} />}
    />
  );
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  const v = d.vehicle;
  const x = d.variance;
  const diff = x.net - x.expected;
  const pct = (diff / x.expected) * 100;
  const allowed = Math.round((x.expected * x.tolerancePct) / 100);
  const exceeded = Math.abs(diff) > allowed;
  const badRemarks = tried && !remarks.trim();

  return (
    <div className="space-y-5">
      {head}
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[1.15rem] font-semibold">Vehicle &amp; Weight Details</h2>
            <span className="rounded-md bg-orange-soft px-2 py-1 text-[0.76rem] font-semibold text-[#a24a12] dark:text-orange">Variance Flag</span>
          </div>
          <AssetImage name="truckPhoto" sizes="320px" className="-scale-x-100 mt-3 aspect-[16/9] w-full rounded-xl object-cover" />
          <div className="mt-2">
            <Line k="ASN No." v={v.asn} />
            <Line k="Vehicle No." v={v.vehicle} />
            <Line k="Vendor" v={x.vendor} />
            <Line k="Gross Weight" v={`${fmt(x.gross)} kg`} />
            <Line k="Tare Weight" v={`${fmt(x.tare)} kg`} />
            <Line k="Actual Net Weight" v={`${fmt(x.net)} kg`} />
          </div>
        </section>

        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[1.15rem] font-semibold">Variance Details</h2>
            <span className={cn('rounded-md px-2 py-1 text-[0.76rem] font-semibold', exceeded ? 'bg-red-soft text-[#d33a2c]' : 'bg-green-soft text-green')}>{exceeded ? 'Tolerance Exceeded' : 'Within Tolerance'}</span>
          </div>
          <div className="mt-4 rounded-xl border border-[#f3b8ad] bg-red-soft/50 p-4">
            <p className="flex items-center gap-2 font-semibold text-[#b42318]">
              <AlertCircle size={16} /> Weight Variance Detected
            </p>
            <Line k="Expected Weight" v={`${fmt(x.expected)} kg`} className="!border-[#f3cfc8]" />
            <Line k="Actual Weight" v={`${fmt(x.net)} kg`} className="!border-[#f3cfc8]" />
            <div className="flex items-center justify-between pt-3">
              <span className="font-semibold">Variance</span>
              <span className="text-[1.15rem] font-bold text-[#b42318]">
                {diff >= 0 ? '+' : '−'}
                {fmt(Math.abs(diff))} kg ({diff >= 0 ? '+' : '−'}
                {Math.abs(pct).toFixed(2)}%)
              </span>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-line bg-surface-2/60 p-4">
            <p className="font-semibold">Tolerance Policy Check</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-line bg-surface p-3">
                <p className="text-[0.84rem] text-ink-2">Allowed Tolerance</p>
                <p className="mt-0.5 font-semibold">
                  ±{x.tolerancePct.toFixed(2)}% (±{fmt(allowed)} kg)
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-3">
                <p className="text-[0.84rem] text-ink-2">Supervisor Review</p>
                <p className="mt-0.5 font-semibold text-[#9a3412] dark:text-orange">{exceeded ? 'Required Before Dock' : 'Not required'}</p>
              </div>
            </div>
          </div>
          <p className="mt-4 flex gap-2 rounded-xl border border-[#f6dccb] bg-orange-soft/40 p-3 text-[0.86rem] text-[#7a2e0e] dark:text-orange">
            <Info size={16} className="mt-0.5 shrink-0" /> Recording a variance logs an exception entry against {v.asn} and routes the vehicle to Gate Approval with the documented reason.
          </p>
        </section>

        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <h2 className="text-[1.15rem] font-semibold">Variance Resolution</h2>
          <label className="mt-4 block text-[0.9rem] font-semibold">
            Variance Type <span className="text-red">*</span>
            <select value={type} onChange={e => setType(e.target.value)} className={cn(sel, 'mt-1.5 font-normal')}>
              {VARIANCE_TYPES.map(t => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-[0.9rem] font-semibold">
            Reason <span className="text-red">*</span>
            <select value={reason} onChange={e => setReason(e.target.value)} className={cn(sel, 'mt-1.5 font-normal')}>
              {VARIANCE_REASONS.map(t => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-[0.9rem] font-semibold">
            Remarks
            <textarea value={remarks} onChange={e => setRemarks(e.target.value)} rows={5} aria-invalid={badRemarks || undefined} className={cn('mt-1.5 w-full rounded-md border border-line bg-surface px-3 py-2 text-[0.92rem] font-normal outline-none focus:border-brand', badRemarks && 'border-red')} />
          </label>
          {badRemarks ? <p className="text-[0.8rem] text-red">Add remarks for the approver.</p> : null}
          <div className="mt-4 flex justify-end gap-3 border-t border-line pt-4">
            <Link href="/gate/weighbridge" className="inline-flex h-11 items-center rounded-md border border-line px-6 font-semibold hover:border-brand">
              Back
            </Link>
            <button
              onClick={() => {
                setTried(true);
                if (!remarks.trim()) return;
                toast.success('Variance submitted', `${type} · ${reason}`);
                router.push('/gate/approval');
              }}
              className="h-11 rounded-md bg-[linear-gradient(180deg,#ff5a14,#e2451a)] px-5 font-semibold text-white hover:brightness-105">
              Submit Variance →
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
