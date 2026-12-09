'use client';
import {useRouter} from 'next/navigation';
import {useRef, useState, type ReactNode} from 'react';
import {Archive, CircleCheck, CloudUpload, FileText, Truck, X} from 'lucide-react';
import {BackLink, FlowHead, gateCrumbs} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

const ASNS = {'ASN-03872': 'PO-10421', 'ASN-03871': 'PO-10418', 'ASN-03870': 'PO-10415'} as const;
type AsnId = keyof typeof ASNS;
const VENDORS = ['FreshFields Foods', 'GreenHarvest Co.', 'NatureFresh Ltd.', 'ABC Pharma'];
const TRANSPORTERS = ['Sri Venkateswara Logistics', 'Blue Dart', 'VRL Logistics', 'Vendor own vehicle'];
const PLATE = /^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{3,4}$/i;
const MAX_MB = 10;

const inp = 'h-12 w-full rounded-md border border-line bg-surface px-4 text-[1rem] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';

/** Figma "Vehicle Arrival & Check-in". */
export default function VehicleArrivalPage() {
  const router = useRouter();
  const res = useResource(gateflowRepository.vehicle);
  const v = res.data?.vehicle;
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [files, setFiles] = useState<{name: string; size: string}[] | null>(null);
  const [tried, setTried] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const head = (
    <>
      <BackLink />
      <FlowHead crumbs={gateCrumbs('Vehicle Arrival & Check-in', 'Gate Entry & Dock')} icon={<Archive size={24} />} title="Vehicle Arrival & Check-in" subtitle="Register vehicle arrival, capture details and verify documents for gate entry." />
    </>
  );
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!v || !res.data) return <div className="space-y-5">{head}<PageSkeleton /></div>;

  const f = form ?? {asn: v.asn, vehicle: v.vehicle, driver: v.driver, vendor: v.vendor, appointment: v.appointment, actual: v.actual, transporter: v.transporter, seal: v.seal};
  const docs = files ?? res.data.files;
  const set = (k: string, val: string) => setForm({...f, [k]: val});
  const po = ASNS[f.asn as AsnId];
  const plateOk = PLATE.test(f.vehicle.trim());
  const errors = {
    vehicle: !f.vehicle.trim() ? 'Vehicle number is required' : !plateOk ? 'Enter a valid number, e.g. AP 39 VT 8821' : '',
    driver: f.driver.trim() ? '' : 'Driver name is required',
    appointment: f.appointment.trim() ? '' : 'Appointment time is required',
    actual: f.actual.trim() ? '' : 'Actual arrival time is required',
  };
  const invalid = Object.values(errors).some(Boolean) || docs.length === 0;

  const addFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const ok = [...list].filter(x => /\.(pdf|jpe?g|png)$/i.test(x.name) && x.size <= MAX_MB * 1024 * 1024);
    if (ok.length < list.length) toast.error('Some files were skipped', `Only PDF, JPG or PNG up to ${MAX_MB} MB.`);
    if (ok.length) setFiles([...docs, ...ok.map(x => ({name: x.name, size: `${(x.size / 1024 / 1024).toFixed(1)} MB`}))]);
  };

  const err = (k: keyof typeof errors) => (tried && errors[k] ? <p className="mt-1.5 text-[0.82rem] font-semibold text-red">{errors[k]}</p> : null);

  return (
    <div className="space-y-5">
      {head}
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_400px]">
        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <Truck size={22} className="text-brand" />
            <h2 className="flex-1 text-[1.4rem] font-semibold tracking-tight">Arrival Check-in Details</h2>
            <span className="rounded-full bg-green-soft px-3 py-1.5 text-[0.86rem] font-semibold tracking-wide text-[#0f6b4f] dark:text-green">ASN Verified ✓</span>
            <span className="rounded-full border border-line px-3 py-1.5 text-[0.86rem] font-semibold tracking-wide">PO: {po}</span>
          </div>
          <div className="mt-5 grid gap-x-6 gap-y-5 md:grid-cols-2">
            <Fld label="ASN Reference" req>
              <select value={f.asn} onChange={e => set('asn', e.target.value)} className={inp} aria-label="ASN Reference">
                {Object.keys(ASNS).map(a => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <p className="mt-1.5 text-[0.82rem] font-semibold tracking-wide text-[#0f6b4f] dark:text-green">Valid ASN. Linked to {po}</p>
            </Fld>
            <Fld label="Vehicle Number" req>
              <input value={f.vehicle} onChange={e => set('vehicle', e.target.value.toUpperCase())} className={cn(inp, tried && errors.vehicle && 'border-red')} aria-label="Vehicle Number" aria-invalid={!!errors.vehicle} />
              {plateOk ? <p className="mt-1.5 text-[0.82rem] font-semibold tracking-wide text-[#0f6b4f] dark:text-green">Vehicle number is valid</p> : err('vehicle')}
            </Fld>
            <Fld label="Driver Name" req>
              <input value={f.driver} onChange={e => set('driver', e.target.value)} className={inp} aria-label="Driver Name" />
              {err('driver')}
            </Fld>
            <Fld label="Vendor" req>
              <select value={f.vendor} onChange={e => set('vendor', e.target.value)} className={inp} aria-label="Vendor">
                {VENDORS.map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Fld>
            <Fld label="Appointment Time" req>
              <input value={f.appointment} onChange={e => set('appointment', e.target.value)} className={inp} aria-label="Appointment Time" />
              {err('appointment')}
            </Fld>
            <Fld label="Actual Arrival Time" req>
              <input value={f.actual} onChange={e => set('actual', e.target.value)} className={inp} aria-label="Actual Arrival Time" />
              {err('actual')}
            </Fld>
            <Fld label="Transporter" req>
              <select value={f.transporter} onChange={e => set('transporter', e.target.value)} className={inp} aria-label="Transporter">
                {TRANSPORTERS.map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Fld>
            <Fld label="Seal Number">
              <input value={f.seal} onChange={e => set('seal', e.target.value)} className={inp} aria-label="Seal Number" />
            </Fld>
          </div>

          <div className="mt-6 border-t border-line pt-5">
            <h3 className="flex items-center gap-2 text-[1.15rem] font-semibold">
              <FileText size={18} className="text-brand" /> Documents <span className="text-[#c2410c] dark:text-orange">(Required)</span>
            </h3>
            <div className="mt-4 grid gap-4 md:grid-cols-[0.9fr_1.1fr]">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={e => (e.preventDefault(), setDrag(true))}
                onDragLeave={() => setDrag(false)}
                onDrop={e => (e.preventDefault(), setDrag(false), addFiles(e.dataTransfer.files))}
                className={cn('flex min-h-[170px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 text-center transition', drag ? 'border-brand bg-orange-soft/40' : 'border-line hover:border-brand')}>
                <CloudUpload size={28} className="text-brand" />
                <span className="text-[0.98rem]">
                  Drag &amp; drop files here, or <b className="text-[#c2410c] dark:text-orange">Browse Files</b>
                </span>
                <span className="text-[0.8rem] font-semibold tracking-wide text-ink-2">Supported: PDF, JPG, PNG | Max {MAX_MB} MB per file</span>
              </button>
              <input ref={fileRef} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={e => (addFiles(e.target.files), (e.target.value = ''))} />
              <ul className="space-y-2.5">
                {docs.map((x, i) => (
                  <li key={x.name + i} className="flex items-center gap-3 rounded-md border border-line px-3 py-3">
                    <FileText size={18} className="shrink-0 text-red" />
                    <span className="min-w-0 flex-1 truncate text-[0.9rem]" title={x.name}>
                      {x.name} ({x.size})
                    </span>
                    <CircleCheck size={18} className="shrink-0 text-green" />
                    <button aria-label={`Remove ${x.name}`} onClick={() => setFiles(docs.filter((_, j) => j !== i))} className="text-ink-3 hover:text-red">
                      <X size={15} />
                    </button>
                  </li>
                ))}
                {docs.length === 0 ? <li className="rounded-md bg-red-soft px-3 py-3 text-[0.88rem] font-semibold text-red">Attach at least one document.</li> : null}
              </ul>
            </div>
          </div>
        </section>

        <aside className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center gap-2">
            <Archive size={18} className="text-brand" />
            <h2 className="flex-1 text-[1.3rem] font-semibold">Shipment Summary</h2>
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-[0.84rem] font-semibold text-[#a24a12] dark:text-orange">At Gate</span>
          </div>
          <div className="mt-4 flex gap-4">
            <AssetImage name="truckPhoto" sizes="180px" className="-scale-x-100 h-[110px] w-[175px] shrink-0 rounded-xl object-cover" />
            <div className="min-w-0 text-[0.84rem] font-medium tracking-wide text-ink-2">
              <p className="text-[1.3rem] font-semibold tracking-normal text-ink">{f.asn}</p>
              <p>PO No.: {po}</p>
              <p>Vendor: {f.vendor}</p>
              <p>
                Items: 12 | Qty: {v.qty}
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {[
              ['1,200', 'Cases'],
              ['12', 'SKUs'],
              ['2–8°C', 'Cold Chain'],
              ['Eluru', 'Mother WH'],
            ].map(([a, b]) => (
              <div key={b} className="rounded-xl border border-line px-1 py-3 text-center">
                <p className="text-[1.05rem] font-semibold">{a}</p>
                <p className="text-[0.78rem] font-semibold tracking-wide text-ink-2">{b}</p>
              </div>
            ))}
          </div>
          <h3 className="mt-5 text-[1.1rem] font-semibold">Activity Timeline</h3>
          <ol className="mt-2 space-y-3">
            {res.data.timeline.map(t => (
              <li key={t.title} className="flex gap-3">
                <div className="min-w-0 flex-1">
                  <p className={cn('text-[0.86rem] font-semibold tracking-wide', 'current' in t && t.current ? 'text-[#e2451a]' : '')}>{t.title}</p>
                  <p className="text-[0.82rem] tracking-wide text-ink-2">{t.sub}</p>
                </div>
                {'at' in t ? <span className="shrink-0 text-[0.82rem] font-medium tracking-wide text-ink-2">{t.at}</span> : null}
              </li>
            ))}
          </ol>
          <button
            onClick={() => {
              setTried(true);
              if (invalid) return toast.error('Check the highlighted fields', 'Fill every required field and attach the documents.');
              toast.success('Arrival saved', `${f.vehicle} · ${f.asn}`);
              router.push('/gate/documents');
            }}
            className="mt-5 h-12 w-full rounded-lg bg-[linear-gradient(180deg,#ff5a14,#f04b0a)] text-[1.05rem] font-semibold text-white hover:brightness-105">
            Save Entry &amp; Verify →
          </button>
          <div className="mt-4 rounded-xl border border-[#f6dccb] bg-orange-soft/40 px-4 py-3">
            <p className="font-semibold">Next: Gate Document Verification</p>
            <p className="text-[0.86rem] tracking-wide text-ink-2">Verify shipment documents and approve gate entry.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Fld({label, req, children}: {label: string; req?: boolean; children: ReactNode}) {
  return (
    <div>
      <p className="mb-1.5 text-[0.95rem] font-semibold">
        {label}
        {req ? ' *' : ''}
      </p>
      {children}
    </div>
  );
}
