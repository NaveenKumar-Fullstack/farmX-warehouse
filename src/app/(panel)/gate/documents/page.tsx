'use client';
import {useRouter} from 'next/navigation';
import {useRef, useState} from 'react';
import {CheckCheck, ClipboardCheck, FileText, ShieldCheck, Truck} from 'lucide-react';
import {FlowHead, FormModal, gateCrumbs, KV} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {GateDocRow} from '@/mocks/gateflow.mock';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

/** Figma "Gate Document Verification". */
export default function GateDocumentsPage() {
  const router = useRouter();
  const res = useResource(gateflowRepository.vehicle);
  const [docs, setDocs] = useState<GateDocRow[] | null>(null);
  const [dialog, setDialog] = useState<'request' | 'hold' | null>(null);
  const [held, setHeld] = useState(false);
  const upRef = useRef<HTMLInputElement>(null);
  const [upFor, setUpFor] = useState<string | null>(null);

  const head = <FlowHead crumbs={gateCrumbs('Gate Document Verification')} icon={<ClipboardCheck size={24} />} title="Gate Document Verification" subtitle="Verify and validate vehicle and shipment documents before weighment." />;
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  const v = d.vehicle;
  const list = docs ?? d.docs;
  const ok = list.filter(x => x.ok).length;
  const missing = list.filter(x => !x.ok);

  return (
    <div className="space-y-5">
      {head}
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
            <h2 className="flex items-center gap-2 text-[1.15rem] font-semibold">
              <Truck size={18} className="text-brand" /> Vehicle &amp; ASN Summary
            </h2>
            <div className="mt-4 flex flex-wrap gap-5">
              <AssetImage name="truckPhoto" sizes="240px" className="-scale-x-100 h-[136px] w-[210px] rounded-xl object-cover" />
              <div className="grid min-w-[300px] flex-1 grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-[repeat(3,auto)] [&_p:last-child]:text-[0.88rem] [&_p:last-child]:whitespace-nowrap">
                <KV k="Vehicle No." v={v.vehicle} />
                <KV k="ASN No." v={v.asn} />
                <KV k="Expected Qty" v={v.qty} />
                <KV k="Driver Name" v={v.driver} />
                <KV k="PO No." v={v.po} />
                <KV k="Items" v={v.items} />
                <KV k="Transporter" v={v.transporterShort} />
                <KV k="Vendor" v={v.vendor} />
              </div>
            </div>
          </section>

          <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex flex-1 items-center gap-2 text-[1.15rem] font-semibold">
                <FileText size={18} className="text-brand" /> Document Verification
              </h2>
              <span className="rounded-full border border-line px-2.5 py-1 text-[0.78rem] font-semibold">{list.length} Documents</span>
              <span className="rounded-full bg-green-soft px-2.5 py-1 text-[0.78rem] font-semibold text-green">{ok} Verified</span>
              {missing.length ? <span className="rounded-full bg-red-soft px-2.5 py-1 text-[0.78rem] font-semibold text-red">{missing.length} Missing</span> : null}
            </div>
            <ul className="mt-4 space-y-2.5">
              {list.map(x => (
                <li key={x.name} className={cn('flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-2.5', x.ok ? 'border-line' : 'border-[#f5a46a] bg-orange-soft/50')}>
                  <div className="min-w-[200px] flex-1">
                    <p className="font-semibold">{x.name}</p>
                    <p className="text-[0.76rem] font-medium tracking-wide text-ink-2">{x.ref}</p>
                  </div>
                  <span className="min-w-[200px] flex-1 text-[0.84rem] text-ink-2">{x.file}</span>
                  {x.ok ? (
                    <span className="rounded-full bg-green-soft px-3 py-1 text-[0.78rem] font-semibold text-[#0f6b4f] dark:text-green">✓ Verified</span>
                  ) : (
                    <>
                      <span className="rounded-full bg-red-soft px-3 py-1 text-[0.78rem] font-semibold text-red">Missing</span>
                      <button onClick={() => (setUpFor(x.name), upRef.current?.click())} className="h-8 rounded-md border border-line bg-surface px-3 text-[0.84rem] font-semibold hover:border-brand hover:text-brand">
                        Upload
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <input
              ref={upRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file || !upFor) return;
                setDocs(list.map(x => (x.name === upFor ? {...x, ok: true, file: `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`} : x)));
                toast.success('Document verified', `${upFor} · ${file.name}`);
                setUpFor(null);
              }}
            />
          </section>
        </div>

        <aside className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[1.15rem] font-semibold">
            <ShieldCheck size={18} className="text-brand" /> Verification Decision
          </h2>
          <div className="mt-4 rounded-xl border border-green/15 bg-green-soft/70 px-4 py-3">
            <p className="flex items-center gap-2 font-semibold text-[#0f6b4f] dark:text-green">
              <CheckCheck size={17} /> {ok} of {list.length} Documents Verified
            </p>
            <p className="mt-0.5 pl-6 text-[0.8rem] font-medium text-[#0f6b4f] dark:text-green">Vehicle can proceed if all mandatory documents are available.</p>
          </div>
          {missing.length ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#f6cdb5] bg-orange-soft/60 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#d33a2c]">Missing Document</p>
                {missing.map(m => (
                  <p key={m.name} className="text-[0.82rem] text-[#d33a2c]">
                    • {m.name}
                  </p>
                ))}
              </div>
              <span className="rounded-full bg-surface px-2 py-0.5 text-[0.74rem] font-semibold text-[#d33a2c]">Required</span>
            </div>
          ) : null}
          {held ? <p className="mt-3 rounded-xl bg-red-soft px-4 py-2.5 text-[0.86rem] font-semibold text-red">Vehicle on hold at gate (pending documents).</p> : null}
          <p className="mt-4 font-semibold">Choose Next Action</p>
          <div className="mt-2 space-y-2.5">
            <button
              onClick={() => (missing.length ? toast.error('Mandatory document missing', `Upload ${missing[0].name} or request it from the vendor.`) : router.push('/gate/weighbridge'))}
              className={cn('w-full rounded-xl bg-[linear-gradient(180deg,#ff5a14,#e2451a)] px-3 py-2.5 text-left text-white transition hover:brightness-105', missing.length > 0 && 'opacity-60')}>
              <span className="block text-[0.9rem] font-semibold">Continue to Weighbridge →</span>
              <span className="block text-[0.78rem] opacity-90">Next Step: Record Vehicle Weight (Weighbridge)</span>
            </button>
            <button onClick={() => setDialog('request')} className="w-full rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand">
              <span className="block text-[0.88rem] font-semibold">Request Missing Documents →</span>
              <span className="block text-[0.76rem] text-ink-2">Next Step: Send request to transporter/vendor</span>
            </button>
            <button onClick={() => setDialog('hold')} className="w-full rounded-xl border border-[#f3b8ad] bg-red-soft/50 px-3 py-2.5 text-left hover:border-red">
              <span className="block text-[0.88rem] font-semibold text-[#d33a2c]">Place Vehicle on Hold →</span>
              <span className="block text-[0.76rem] text-ink-2">Next Step: Hold at Gate (Pending Documents)</span>
            </button>
          </div>
        </aside>
      </div>

      <FormModal
        open={dialog === 'request'}
        onClose={() => setDialog(null)}
        title="Request missing documents"
        desc="Select missing mandatory documents and notify the transporter / vendor."
        fields={[
          {label: 'Vehicle', value: `${v.vehicle} · ${v.asn}`},
          {label: 'Vendor', value: v.vendor},
          {label: 'Missing document', value: missing[0]?.name ?? list[0].name, required: true, edit: list.map(x => x.name)},
          {label: 'Message', value: `Upload the document for ${v.vehicle} before weighment.`, edit: true},
        ]}
        primary="Send request"
        onPrimary={vals => (setDialog(null), toast.success('Request sent', `${vals[2]} · ${v.transporterShort} (prototype)`))}
      />
      <FormModal
        open={dialog === 'hold'}
        onClose={() => setDialog(null)}
        title="Place vehicle on hold"
        desc="Hold the vehicle at the gate until the pending documents are received."
        fields={[
          {label: 'Vehicle', value: v.vehicle},
          {label: 'ASN', value: v.asn},
          {label: 'Hold reason', value: missing.length ? `${missing[0].name} missing` : '', required: true, edit: true},
          {label: 'Reviewer notes', value: 'Vehicle parked at holding bay; weighment blocked.', edit: true},
        ]}
        primary="Confirm hold"
        onPrimary={vals => (setDialog(null), setHeld(true), toast.success('Vehicle on hold', `${v.vehicle}: ${vals[2]}`))}
      />
    </div>
  );
}
