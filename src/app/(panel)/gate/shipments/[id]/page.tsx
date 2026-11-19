'use client';
import Link from 'next/link';
import {useParams, useRouter} from 'next/navigation';
import {useState} from 'react';
import {AlarmClock, ArrowLeft, ArrowRight, Check, ChevronRight, ClipboardCheck, Copy, Eye, FileText, Locate, MapPin, Package, Receipt, Truck} from 'lucide-react';
import {GateInModal} from '@/components/gate/GateDialogs';
import {GateStatusChip} from '@/components/gate/GateParts';
import {RouteMapArt} from '@/components/illustrations/scenes';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {GateDoc} from '@/types';

const kb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(1)} MB` : `${n} KB`);

function Info({label, value, sub}: {label: string; value: React.ReactNode; sub?: React.ReactNode}) {
  return (
    <div className="min-w-0 border-b border-line pb-3">
      <p className="text-[0.66rem] font-medium tracking-[0.08em] text-ink-3 uppercase">{label}</p>
      <div className="mt-0.5 font-semibold">{value}</div>
      {sub ? <div className="text-[0.84rem] text-ink-2">{sub}</div> : null}
    </div>
  );
}

export default function ShipmentDetailPage() {
  const {id} = useParams<{id: string}>();
  const router = useRouter();
  const res = useResource(() => warehouseRepository.gate.shipment(id), [id]);
  const [gateIn, setGateIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [doc, setDoc] = useState<GateDoc | null>(null);
  const [mapZoom, setMapZoom] = useState(false);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const {shipment: s, tracking, summary, docSlots, intake} = res.data;
  const kg = s.items.reduce((t, i) => t + i.qty * i.unitKg, 0);
  const units = s.items.reduce((t, i) => t + i.qty, 0);
  const when = new Date(`${s.date}T${s.time}`);
  const docLabel = (slot: string) => docSlots.find(d => d.slot === slot)?.label ?? 'Supporting document';
  const verified = s.docs.filter(d => d.verified).length;
  const plate = s.vehicle.replace(/\s+/g, '-');

  const doGateIn = async () => {
    setBusy(true);
    try {
      await warehouseRepository.gate.setStatus(s.id, 'In Progress');
      router.push(`/gate/weighment?vehicle=${encodeURIComponent(plate)}`);
    } catch (e) {
      toast.error('Gate-in failed', (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="rise space-y-5">
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
        <ArrowLeft size={13} /> Back to dashboard
      </Link>

      <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[1.05rem] font-medium">
              <Truck size={20} className="text-brand" /> Shipment Information
            </p>
            <h1 className="mt-2 text-[clamp(1.6rem,3vw,2.1rem)] font-bold tracking-tight">{s.id}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <GateStatusChip status={s.status} />
            {s.status === 'Expected' || s.status === 'Arrived' ? (
              <Button onClick={() => setGateIn(true)}>
                Gate In <ArrowRight size={16} />
              </Button>
            ) : s.status === 'In Progress' ? (
              <Button href={`/gate/weighment?vehicle=${encodeURIComponent(plate)}`}>
                Go to scale <ArrowRight size={16} />
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
          <h2 className="mb-4 text-[1.1rem] font-semibold">Shipment Details</h2>
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <Info label="Driver name" value={s.driver} sub={`Mobile: +91 ${s.phone.slice(0, 5)} ${s.phone.slice(5)}`} />
            <Info
              label="Purchase order number"
              value={
                <span className="inline-flex items-center gap-1.5">
                  {s.po}
                  <button onClick={() => (navigator.clipboard?.writeText(s.po), toast.success('PO number copied'))} aria-label="Copy PO number" className="text-ink-3 hover:text-brand">
                    <Copy size={14} />
                  </button>
                </span>
              }
              sub={s.purpose.toLowerCase()}
            />
            <Info label="Origin" value={s.recipient} sub={`Farm ID: ${s.farmId}`} />
            <Info label="Destination" value={summary.destination} sub={summary.destinationSub} />
            <Info
              label="Scheduled"
              value={when.toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'})}
              sub={
                <span className="inline-flex items-center gap-1">
                  <AlarmClock size={13} /> {s.source}
                </span>
              }
            />
            <Info
              label="Vehicle"
              value={
                <span className="flex flex-wrap items-center gap-2">
                  {s.vehicle} <span className="rounded bg-muted px-1.5 py-0.5 text-[0.74rem]">{s.transport.split(' (')[0]}</span>
                </span>
              }
              sub="Tare Weight Record Available"
            />
            <Info label="Assigned location" value={`Weighbridge Terminal · ${s.bay}`} sub={intake} />
            <Info label="Load" value={`${fmt(units)} units`} sub={`${(kg / 1000).toFixed(2)} MT weight`} />
          </div>
          <div className="mt-4 rounded-xl bg-surface-2 p-4">
            <p className="text-[0.66rem] font-medium tracking-[0.08em] text-ink-3 uppercase">Warehouse notes</p>
            <p className="mt-2 text-[0.9rem]">{s.blockReason ?? summary.note}</p>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface shadow-card">
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-blue-soft/50 px-5 py-4">
            <ClipboardCheck size={19} className="text-brand" />
            <h2 className="flex-1 text-[1.05rem] font-semibold">Statutory Document Verification Checklist</h2>
            <span className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.76rem] font-semibold text-[#1e3a8a] dark:text-[#9db8ff]">
              {verified} of {docSlots.length} Verified
            </span>
          </div>
          <div className="card-pad">
            <p className="mb-4 text-[0.9rem] text-ink-2">Mandatory digital and transit documentation check for state border &amp; GST compliance before weight assessment.</p>
            <ul className="space-y-3">
              {docSlots.map(slot => {
                const d = s.docs.find(x => x.slot === slot.slot);
                return (
                  <li key={slot.slot} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
                    <span className="grid size-10 place-items-center rounded-lg bg-surface text-brand shadow-card">{slot.slot === 'eway' ? <Receipt size={18} /> : <FileText size={18} />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{slot.label}</span>
                      <span className="block truncate text-[0.8rem] text-ink-2">{d ? `${d.name} • ${kb(d.sizeKb)}` : 'Not uploaded'}</span>
                    </span>
                    <span className={cn('inline-flex items-center gap-1 text-[0.84rem] font-semibold', d ? 'text-green' : 'text-red')}>
                      {d ? <Check size={15} /> : null} {d ? 'Verified' : 'Missing'}
                    </span>
                    <button disabled={!d} onClick={() => setDoc(d ?? null)} aria-label={`Preview ${slot.label}`} className="grid size-9 place-items-center rounded-lg bg-surface text-ink-2 shadow-card disabled:opacity-40">
                      <Eye size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
        <div className="mb-4 flex flex-wrap items-start gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
            <Package size={18} />
          </span>
          <div className="flex-1">
            <h2 className="text-[1.1rem] font-semibold">Products Manifest</h2>
            <p className="text-[0.84rem] text-ink-2">Line items registered in electronic shipping notice</p>
          </div>
          <Link href={`/gate/weighment?vehicle=${encodeURIComponent(plate)}`} className="rounded-full bg-surface-2 px-4 py-2 text-[0.86rem] font-medium underline underline-offset-2 hover:text-brand">
            View weighbridge
          </Link>
        </div>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
              <tr>
                <th className="px-3 py-3.5">Product Desc</th>
                <th className="px-3 py-3.5">SKU Code</th>
                <th className="px-3 py-3.5">Quantity</th>
                <th className="px-3 py-3.5">Packs</th>
                <th className="px-3 py-3.5">Declared Net Wt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {s.items.map(i => (
                <tr key={i.sku}>
                  <td className="px-3 py-4 font-medium">{i.name}</td>
                  <td className="px-3 py-4">
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8rem] font-semibold">{i.sku}</span>
                  </td>
                  <td className="px-3 py-4 text-[1.1rem] font-semibold">{fmt(i.qty)}</td>
                  <td className="px-3 py-4 text-ink-2">{i.pack}</td>
                  <td className="px-3 py-4">
                    <b>{fmt(i.qty * i.unitKg)} kg</b> <span className="text-[0.8rem] text-ink-3">({((i.qty * i.unitKg) / 1000).toFixed(2)} MT)</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[0.9rem] text-ink-2">
          Total Units: <b className="text-[1.05rem] text-ink">{fmt(units)} packages</b> <span className="mx-2">•</span> Estimated Weight: <b className="text-[1.05rem] text-ink">{(kg / 1000).toFixed(2)} MT</b>
        </p>
      </section>

      <section className="grid gap-5 rounded-2xl border border-line bg-surface card-pad shadow-card lg:grid-cols-[1fr_1.3fr]">
        <div>
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="font-semibold">
              {summary.delivered} of {summary.total} delivered
            </p>
            <span className="rounded-md bg-red-soft px-2 py-0.5 text-[0.78rem] font-semibold text-red">Next ETA {summary.nextEta}</span>
          </div>
          <ol className="relative">
            {tracking.map((t, i) => (
              <li key={t.title} className={cn('relative flex gap-4 rounded-xl px-2 py-3', t.state === 'current' && 'bg-orange-soft/60')}>
                {i < tracking.length - 1 ? <span className={cn('absolute top-10 bottom-[-12px] left-[22px] w-0.5', t.state === 'done' ? 'bg-brand' : 'bg-line-strong')} /> : null}
                <span
                  className={cn(
                    'relative z-10 grid size-7 shrink-0 place-items-center rounded-full text-[0.78rem] font-bold',
                    t.state === 'done' ? 'bg-brand text-white' : t.state === 'current' ? 'border-2 border-brand bg-surface text-brand ring-4 ring-brand/15' : 'border-2 border-line-strong bg-surface text-ink-3',
                  )}>
                  {t.state === 'done' ? <Check size={15} strokeWidth={3} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.title}</span>
                  <span className="flex items-center gap-1 text-[0.84rem] text-ink-2">
                    {t.place ? <MapPin size={13} className="text-brand" /> : null}
                    {t.sub}
                    {t.state === 'pending' ? <span className="font-semibold text-amber">· Pending</span> : null}
                  </span>
                </span>
                <span className="self-center text-[0.84rem] text-ink-2">{t.time}</span>
                <ChevronRight size={16} className="self-center text-ink-3" />
              </li>
            ))}
          </ol>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-line">
          <RouteMapArt className="block h-full min-h-64 w-full" />
          <button onClick={() => router.back()} aria-label="Back" className="absolute top-3 left-3 grid size-9 place-items-center rounded-full bg-surface shadow-card">
            <ArrowLeft size={16} />
          </button>
          <p className="absolute top-3 left-1/2 -translate-x-1/2 text-[1.3rem] font-semibold text-[#111318]">Live route</p>
          <button onClick={() => setMapZoom(true)} aria-label="Expand map" className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-surface shadow-card">
            <Locate size={16} />
          </button>
        </div>
      </section>

      <GateInModal shipment={gateIn ? s : null} busy={busy} onClose={() => setGateIn(false)} onToScale={doGateIn} />
      <Modal open={!!doc} onClose={() => setDoc(null)} label="Document preview" className="max-w-md p-5">
        {doc ? (
          <>
            <p className="font-semibold">{docLabel(doc.slot)}</p>
            <p className="text-[0.84rem] text-ink-2">
              {doc.name} · {kb(doc.sizeKb)} · OCR verified
            </p>
            <div className="mt-4 space-y-2 rounded-xl bg-surface-2 p-6">
              {[90, 70, 84, 60, 92, 76].map((w, i) => (
                <div key={i} className="h-2 rounded bg-line-strong" style={{width: `${w}%`}} />
              ))}
            </div>
            <Button className="mt-4 w-full" onClick={() => setDoc(null)}>
              Close
            </Button>
          </>
        ) : null}
      </Modal>
      <Modal open={mapZoom} onClose={() => setMapZoom(false)} label="Live route" className="max-w-4xl">
        <RouteMapArt className="block w-full" />
      </Modal>
    </div>
  );
}
