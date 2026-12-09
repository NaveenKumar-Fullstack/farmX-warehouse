'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {AlertTriangle, ArrowRight, Ban, BadgeCheck, CircleCheck, ClipboardList, FileText, Lock, Scale, Warehouse} from 'lucide-react';
import {Card, FlowChecks, FlowHead, FormModal, gateCrumbs, KV} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

const LIMIT_PCT = 2;
const badge = (tone: 'green' | 'red', text: string) => <span className={cn('rounded-md px-2 py-1 text-[0.76rem] font-semibold', tone === 'green' ? 'bg-green-soft text-[#0f6b4f] dark:text-green' : 'bg-red-soft text-[#d33a2c]')}>{text}</span>;

/** Figma "Gate Approval / Decision". */
export default function GateApprovalPage() {
  const router = useRouter();
  const res = useResource(gateflowRepository.vehicle);
  const [decision, setDecision] = useState<'approved' | 'held' | null>(null);
  const [hold, setHold] = useState(false);

  const head = <FlowHead crumbs={gateCrumbs('Gate Approval / Decision')} icon={<Warehouse size={24} />} title="Gate Approval / Decision" subtitle="Review vehicle, documents, weighbridge and compliance, then take gate decision." right={<FlowChecks current={3} />} />;
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  const v = d.vehicle;
  const a = d.approval;
  const net = a.gross - a.tare;
  const diff = net - a.expected;
  const pct = (diff / a.expected) * 100;
  const within = Math.abs(pct) <= LIMIT_PCT;

  return (
    <div className="space-y-5">
      {head}

      <section className="rise flex flex-wrap items-center gap-x-10 gap-y-3 rounded-[22px] border border-line bg-surface p-4 shadow-card">
        <AssetImage name="truckPhoto" sizes="120px" className="-scale-x-100 h-[68px] w-[112px] rounded-lg object-cover" />
        <KV k="Vehicle No." v={v.vehicle} className="[&_p:first-child]:normal-case" />
        <KV k="Vendor" v={a.vendor} className="[&_p:first-child]:normal-case" />
        <KV k="ASN No." v={v.asn} className="[&_p:first-child]:normal-case" />
        <KV k="PO No." v={v.po} className="[&_p:first-child]:normal-case" />
        <KV k="Consignment" v={a.consignment} className="[&_p:first-child]:normal-case" />
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Card title="Document Verification" icon={<FileText size={18} />} badge={badge('green', 'Verified')} className="rise">
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="flex bg-surface-2 px-3 py-2.5 text-[0.84rem] font-medium text-ink-2">
                <span className="flex-1">Document</span>
                <span className="w-24">Status</span>
              </div>
              {a.docs.map(doc => (
                <div key={doc} className="flex border-t border-line px-3 py-3 text-[0.86rem]">
                  <span className="flex-1">{doc}</span>
                  <span className="inline-flex w-24 items-center gap-1 font-medium text-[#0f6b4f] dark:text-green">
                    <CircleCheck size={14} /> Verified
                  </span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Seal Condition" icon={<Lock size={18} />} badge={badge('green', a.seal.condition)} className="rise">
            <div className="flex gap-4">
              <div className="grid h-[110px] w-[120px] shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-ink-3">
                <Lock size={28} />
              </div>
              <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[0.86rem]">
                <dt className="text-ink-2">Seal No.</dt>
                <dd className="text-right font-bold">{a.seal.no}</dd>
                <dt className="text-ink-2">Condition</dt>
                <dd className="text-right font-bold text-[#0f6b4f] dark:text-green">{a.seal.condition}</dd>
                <dt className="text-ink-2">Verified By</dt>
                <dd className="text-right font-bold">{a.seal.by}</dd>
                <dt className="text-ink-2">Verified At</dt>
                <dd className="text-right font-bold">{a.seal.at}</dd>
              </dl>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Weighbridge Result" icon={<Scale size={18} />} badge={badge(within ? 'green' : 'red', within ? 'Within Limit' : 'Over Limit')} className="rise">
            <div className="grid grid-cols-3 gap-2.5">
              {[
                ['Gross Weight', a.gross, ''],
                ['Tare Weight', a.tare, ''],
                ['Net Weight', net, 'border-[#f6dccb] bg-orange-soft/60 text-[#b4430d] dark:text-orange'],
              ].map(([k, val, cls]) => (
                <div key={k as string} className={cn('rounded-xl border border-line p-3', cls as string)}>
                  <p className="text-[0.76rem] font-semibold tracking-wide text-ink-2">{k}</p>
                  <p className="mt-1 text-[1.2rem] leading-tight font-semibold">{fmt(val as number)} kg</p>
                </div>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-line p-3">
                <p className="text-[0.76rem] font-semibold tracking-wide text-ink-2">Expected Weight</p>
                <p className="mt-1 text-[1.15rem] font-semibold">{fmt(a.expected)} kg</p>
              </div>
              <div className={cn('rounded-xl border p-3', within ? 'border-green/15 bg-green-soft/60 text-[#0f6b4f] dark:text-green' : 'border-[#f3b8ad] bg-red-soft/60 text-[#b42318]')}>
                <p className="text-[0.76rem] font-semibold tracking-wide">Variance</p>
                <p className="mt-1 text-[1.15rem] font-semibold">
                  {diff >= 0 ? '+' : '−'}
                  {fmt(Math.abs(diff))} kg ({diff >= 0 ? '+' : '−'}
                  {Math.abs(pct).toFixed(2)}%)
                </p>
              </div>
            </div>
          </Card>
          <Card title="Compliance Checklist" icon={<ClipboardList size={18} />} badge={badge('green', `${a.checks.length} / ${a.checks.length} Compliant`)} className="rise">
            <ul>
              {a.checks.map(c => (
                <li key={c} className="flex items-center gap-2.5 border-b border-line py-2.5 text-[0.88rem] last:border-0">
                  <CircleCheck size={15} className="shrink-0 text-[#0f6b4f] dark:text-green" /> {c}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <section className="rise space-y-3 rounded-[22px] border border-line bg-surface p-4 shadow-card">
          <div className="rounded-xl border border-green/15 bg-green-soft/60 p-4">
            <p className="flex items-center gap-2 text-[1.15rem] font-semibold text-[#0f6b4f] dark:text-green">
              <BadgeCheck size={22} /> {decision === 'approved' ? 'Gate Entry Approved' : decision === 'held' ? 'Vehicle on Hold' : 'Ready for Gate Approval'}
            </p>
            <p className="mt-1 pl-8 text-[0.86rem] text-ink-2">{decision === 'approved' ? 'Assign a dock to send the vehicle for unloading.' : 'All mandatory checks are complete. Take a decision to proceed.'}</p>
          </div>
          <button
            disabled={decision === 'approved'}
            onClick={() => (setDecision('approved'), toast.success('Gate entry approved', `${v.vehicle} · assign a dock next`))}
            className="flex w-full items-center gap-2 bg-[linear-gradient(180deg,#ff5a14,#e2451a)] px-4 py-3 text-left font-semibold text-white hover:brightness-105 disabled:opacity-70">
            <CircleCheck size={17} /> <span className="flex-1">{decision === 'approved' ? 'Gate Entry Approved' : 'Approve Gate Entry'}</span> <ArrowRight size={16} />
          </button>
          <button onClick={() => setHold(true)} className="flex w-full items-center gap-2 border border-[#e2451a] px-4 py-3 text-left font-semibold text-[#b42318] hover:bg-red-soft/40">
            <Ban size={17} /> <span className="flex-1">Reject / Hold Vehicle</span> <ArrowRight size={16} />
          </button>
          <button onClick={() => router.push('/gate/dock')} className="flex w-full items-center gap-2 border border-line px-4 py-3 text-left font-semibold hover:border-brand">
            <Warehouse size={17} /> <span className="flex-1">Assign Dock</span> <ArrowRight size={16} />
          </button>
          <div className="rounded-xl border border-[#f6dccb] bg-orange-soft/40 p-4">
            <p className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={17} /> Exception Alert
            </p>
            <p className="mt-1 pl-7 text-[0.84rem] text-ink-2">
              Weight variance exceeds allowed limit (≥{LIMIT_PCT}%) or required documents are missing.
            </p>
          </div>
          <p className="border-t border-line pt-3 text-[0.86rem] text-ink-2">Approved Path (Next Step)</p>
          <div className="flex items-center gap-3">
            <span className="flex-1 rounded-md bg-green-soft/70 px-3 py-2 text-center text-[0.86rem] font-semibold text-[#0f6b4f] dark:text-green">After Approval</span>
            <ArrowRight size={16} className="text-brand" />
            <Link href="/gate/dock" className="flex-1 rounded-md bg-orange-soft/70 px-3 py-2 text-center text-[0.86rem] font-medium text-ink-2 hover:text-brand">
              Dock Scheduling Board
            </Link>
          </div>
        </section>
      </div>

      <FormModal
        open={hold}
        onClose={() => setHold(false)}
        title="Reject / hold vehicle"
        desc="Stop the vehicle at the gate and record why. The vendor and transporter are informed."
        fields={[
          {label: 'Vehicle', value: `${v.vehicle} · ${v.asn}`},
          {label: 'Decision', value: 'Hold at gate', edit: ['Hold at gate', 'Reject entry']},
          {label: 'Reason', value: '', required: true, edit: true},
          {label: 'Notes', value: '', edit: true},
        ]}
        primary="Confirm decision"
        onPrimary={vals => (setHold(false), setDecision('held'), toast.success(vals[1], `${v.vehicle}: ${vals[2]}`))}
      />
    </div>
  );
}
