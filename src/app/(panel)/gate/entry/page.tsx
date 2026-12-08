'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {Banner, Field, GateHeader, GateSteps, GateTabs, Panel, SampleFooter, StatTile, inputCls} from '@/components/inbound/InboundParts';
import {AssetImage} from '@/components/ui/AssetImage';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {GateEntryForm} from '@/mocks/inbound.mock';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const MOBILE = /^\+91\s?\d{5}\s?\d{5}$/;
const PLATE = /^[A-Z]{2}-?\d{2}-?[A-Z]{1,3}-?\d{3,4}$/;
const norm = (s: string) => s.replace(/[\s-]/g, '').toUpperCase();
const when = (v: string) => {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit'})}, ${d.getDate()} ${d.toLocaleString('en-US', {month: 'short'})} ${d.getFullYear()}`;
};

function validate(f: GateEntryForm) {
  const e: Partial<Record<keyof GateEntryForm, string>> = {};
  if (!PLATE.test(f.vehicle.trim().toUpperCase())) e.vehicle = 'Use the format MH-12-AB-1234.';
  if (f.driver.trim().length < 3) e.driver = 'Enter the driver’s full name.';
  if (!MOBILE.test(f.mobile.trim())) e.mobile = 'Use +91 followed by 10 digits.';
  if (!f.arrival) e.arrival = 'Pick the arrival time.';
  if (!f.po.trim()) e.po = 'Purchase order is required.';
  return e;
}

/** Figma W5.05 "Gate Entry" (step 03 · Gross weight). */
export default function GateEntryPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.gateEntry);
  const [f, setF] = useState<GateEntryForm | null>(null);
  const [touched, setTouched] = useState(false);
  const [net, setNet] = useState<{netKg: number; tareKg: number} | null>(null);
  const [busy, setBusy] = useState<'net' | 'save' | null>(null);
  const d = res.data;
  useEffect(() => {
    if (d && !f) {
      setF(d.entry.form);
      if (d.entry.netKg !== null) setNet({netKg: d.entry.netKg, tareKg: d.scale.grossKg - d.entry.netKg});
    }
  }, [d, f]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !f) {
    return (
      <div className="space-y-5">
        <GateHeader code="W5.05" title="Gate Entry" subtitle="Identify the arriving vehicle, driver and loaded weight before document verification." />
        <PageSkeleton />
      </div>
    );
  }

  const errors = touched ? validate(f) : {};
  const set = <K extends keyof GateEntryForm>(k: K, v: GateEntryForm[K]) => setF(x => (x ? {...x, [k]: v} : x));
  const shipment = d.shipments.find(s => s.id === f.shipment);
  const plateOk = !!shipment && norm(shipment.vehicle) === norm(f.vehicle);
  const docsOk = d.docs.filter(x => x.required && x.status === 'Verified').length;
  const docsReq = d.docs.filter(x => x.required).length;

  const save = async () => {
    setTouched(true);
    const e = validate(f);
    if (Object.keys(e).length) return toast.error('Check the highlighted fields', Object.values(e)[0]);
    if (!plateOk) return toast.error('Plate does not match', `Expected ${shipment?.vehicle ?? 'a registered vehicle'} for ${f.shipment}.`);
    setBusy('save');
    try {
      await inboundRepository.saveEntry(f);
      toast.success('Gate entry saved', `${d.scale.entryId} · ${f.vehicle}`);
      router.push('/gate/documents');
    } catch (err) {
      toast.error('Could not save entry', (err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const calc = async () => {
    setBusy('net');
    try {
      setNet(await inboundRepository.calculateNet(f.vehicleType));
    } catch (err) {
      toast.error('Could not calculate net', (err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const err = (k: keyof GateEntryForm) => (errors[k] ? <p className="mt-1 text-[0.78rem] text-red">{errors[k]}</p> : null);
  const ic = (k: keyof GateEntryForm) => cn(inputCls, errors[k] && '!border-red');

  return (
    <div className="space-y-5">
      <GateHeader code="W5.05" title="Gate Entry" subtitle="Identify the arriving vehicle, driver and loaded weight before document verification." />
      <GateTabs />
      <GateSteps current={2} />

      <div className="rise grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label="Arrival queue" value={d.arrivalQueue} hint="Vehicles waiting" />
        <StatTile label="Active bay" value={f.bay.replace(/\D/g, '').padStart(2, '0')} hint="Inbound weighbridge" />
        <StatTile label="Gross weight" value={`${fmt(d.scale.grossKg)} kg`} hint="Stable reading" tone="green" />
        <StatTile label="Documents" value={`${docsOk} / ${docsReq}`} hint="Awaiting verification" tone="amber" />
      </div>

      <Panel className="rise">
        <h2 className="text-[1.25rem] font-semibold">Vehicle and driver details</h2>
        <p className="mt-0.5 text-[0.9rem] text-ink-2">Match the physical vehicle to the expected inbound shipment.</p>
        <div className="mt-4 grid gap-x-4 gap-y-4 md:grid-cols-2">
          <Field label="Shipment ID" required htmlFor="ge-shp">
            <select
              id="ge-shp"
              className={inputCls}
              value={f.shipment}
              onChange={e => {
                const s = d.shipments.find(x => x.id === e.target.value);
                setF(x => (x && s ? {...x, shipment: s.id, po: s.po} : x));
              }}>
              {d.shipments.map(s => (
                <option key={s.id}>{s.id}</option>
              ))}
            </select>
          </Field>
          <Field label="Purchase order" required htmlFor="ge-po">
            <input id="ge-po" className={ic('po')} value={f.po} onChange={e => set('po', e.target.value)} />
            {err('po')}
          </Field>
          <Field label="Vehicle registration" required htmlFor="ge-veh">
            <input id="ge-veh" className={ic('vehicle')} value={f.vehicle} onChange={e => set('vehicle', e.target.value.toUpperCase())} />
            {err('vehicle')}
          </Field>
          <Field label="Vehicle type" required htmlFor="ge-type">
            <select id="ge-type" className={inputCls} value={f.vehicleType} onChange={e => (set('vehicleType', e.target.value), setNet(null))}>
              {d.vehicleTypes.map(v => (
                <option key={v.id}>{v.id}</option>
              ))}
            </select>
          </Field>
          <Field label="Driver name" required htmlFor="ge-drv">
            <input id="ge-drv" className={ic('driver')} value={f.driver} onChange={e => set('driver', e.target.value)} />
            {err('driver')}
          </Field>
          <Field label="Driver mobile" required htmlFor="ge-mob">
            <input id="ge-mob" inputMode="tel" className={ic('mobile')} value={f.mobile} onChange={e => set('mobile', e.target.value)} />
            {err('mobile')}
          </Field>
          <Field label="Arrival date & time" required htmlFor="ge-arr">
            <input id="ge-arr" type="datetime-local" className={ic('arrival')} value={f.arrival} onChange={e => set('arrival', e.target.value)} />
            {err('arrival')}
          </Field>
          <Field label="Assigned bay" required htmlFor="ge-bay">
            <select id="ge-bay" className={inputCls} value={f.bay} onChange={e => set('bay', e.target.value)}>
              {d.bays.map(b => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-4">
          {plateOk ? (
            <Banner tone="green" title="Plate match confirmed">
              Driver identity recorded. Capture gross weight before clearance.
            </Banner>
          ) : (
            <Banner tone="amber" title="Plate does not match the shipment">
              {f.shipment} expects {shipment?.vehicle}. Check the vehicle or pick the right shipment.
            </Banner>
          )}
        </div>
      </Panel>

      <div className="rise grid gap-5 lg:grid-cols-[1fr_0.97fr] lg:items-start">
        <Panel>
          <div className="flex items-center gap-3">
            <span className="grid size-6 place-items-center rounded-full bg-brand text-[0.74rem] font-bold text-white">2</span>
            <h2 className="flex-1 text-[1.2rem] font-semibold">Second Weight (Gross)</h2>
            <span className="rounded-md bg-orange-soft px-2 py-0.5 text-[0.7rem] font-bold tracking-wide text-[#c2410c] uppercase">Loaded</span>
          </div>
          <div className="mt-6 grid items-center gap-3 rounded-2xl bg-surface-2 p-3 sm:grid-cols-[1fr_1.05fr]">
            <div className="py-3 text-center">
              <p className="text-[0.72rem] leading-relaxed font-semibold tracking-wider text-ink-2 uppercase">
                Live scale beam
                <br />
                readout
              </p>
              <p className="mt-2 text-[2.6rem] leading-none font-semibold tracking-tight text-[#b42318] dark:text-red">
                {fmt(d.scale.grossKg)} <span className="text-[1.1rem] font-normal text-ink-2">kg</span>
              </p>
            </div>
            <AssetImage name="truckPhoto" sizes="(max-width: 640px) 90vw, 240px" className="h-auto w-full rounded-lg object-cover" />
          </div>
          <dl className="mt-6 text-[0.9rem]">
            <div className="flex justify-between gap-3 border-b border-line py-2.5">
              <dt className="text-ink-2">Vehicle No.</dt>
              <dd className="font-semibold">{f.vehicle}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-ink-2">Timestamp</dt>
              <dd>{when(f.arrival)}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2.5">
              <dt className="text-ink-2">Driver Verified</dt>
              <dd className={plateOk ? 'text-green' : 'text-amber'}>
                {f.driver} ({plateOk ? 'DL Valid' : 'Check plate'})
              </dd>
            </div>
            {net ? (
              <div className="mt-1 flex justify-between gap-3 rounded-lg bg-green-soft/60 px-3 py-2.5">
                <dt className="text-ink-2">Provisional net (gross − {fmt(net.tareKg)} kg typical tare)</dt>
                <dd className="font-bold text-green">{fmt(net.netKg)} kg</dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button className="!rounded-full" loading={busy === 'net'} onClick={calc}>
              Calculate Net
            </Button>
            <Button variant="soft" className="!rounded-full !bg-blue-soft !text-ink-2" onClick={() => router.push('/gate')}>
              Cancel
            </Button>
          </div>
        </Panel>

        <Panel>
          <h2 className="text-[1.3rem] font-semibold">Scale {d.scale.id}</h2>
          <span className={cn('mt-3 inline-flex rounded-md px-4 py-1 text-[0.8rem] font-semibold', d.scale.online ? 'bg-green-soft text-green' : 'bg-red-soft text-red')}>{d.scale.online ? 'Online' : 'Offline'}</span>
          <dl className="mt-3 space-y-2.5 text-[0.9rem]">
            {[
              ['Calibration', d.scale.calibration],
              ['Capture method', d.scale.method],
              ['Entry ID', d.scale.entryId],
              ['Gate status', d.entry.saved ? 'Verification in progress' : 'Awaiting verification'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-ink-2">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 flex flex-col items-start gap-3">
            <Link href="/gate/weighment" className="inline-flex h-10 items-center rounded-lg bg-surface-2 px-8 text-[0.9rem] font-semibold transition hover:bg-muted">
              View weighbridge
            </Link>
            <Button className="!rounded-md px-10" loading={busy === 'save'} onClick={save}>
              Save entry &amp; verify
            </Button>
          </div>
        </Panel>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button variant="ghost" className="!text-ink" onClick={() => router.push('/gate')}>
          Cancel
        </Button>
        <Button className="!rounded-lg" loading={busy === 'save'} onClick={save}>
          Save entry &amp; verify
        </Button>
      </div>
      <SampleFooter />
    </div>
  );
}
