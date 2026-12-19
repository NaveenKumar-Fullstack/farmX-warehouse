'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState, type ReactNode} from 'react';
import {Archive, FileText, Truck} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {ChangeVehicle, dtText, EntryStepBar, entryHref, firstError, human, kgText, SelectWarehouse, useEntryParam, useWh} from '@/components/gate/entries/EntryKit';
import {BackLink, FlowHead, gateCrumbs, KV} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {InboundMap} from '@/components/maps/PanelMaps';
import {ApiErrorState, ComingSoon, PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {gateEntriesRepository as repo, VEHICLE_TYPES, type Arrival, type EntryInput, type EntryView, type VehicleType} from '@/repositories/gate-entries.repository';
import {useCan} from '@/store/shell';

const REG = /^[A-Za-z0-9 -]{4,16}$/;
const MOBILE = /^(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/;
const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const inp = 'h-12 w-full rounded-md border border-line bg-surface px-4 text-[1rem] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';

const head = (
  <>
    <BackLink />
    <FlowHead crumbs={gateCrumbs('Vehicle Arrival & Check-in', 'Gate Entry & Dock')} icon={<Archive size={24} />} title="Vehicle Arrival & Check-in" subtitle="Register vehicle arrival, capture details and verify documents for gate entry." />
  </>
);

/** Figma "Vehicle Arrival & Check-in" (W5.05): check-in form, or the entry detail with ?entry=<id>. */
export default function VehicleArrivalPage() {
  return (
    <Suspense fallback={<div className="space-y-5">{head}<PageSkeleton /></div>}>
      <EntryRoute />
    </Suspense>
  );
}

function EntryRoute() {
  const id = useEntryParam();
  return <div className="space-y-5">{head}{id ? <EntryDetail id={id} /> : <CheckIn />}</div>;
}

// ── check-in (POST gate/entries) ──

type Form = {vehicle: string; type: VehicleType; driver: string; mobile: string; licence: string; licenceUntil: string; transporter: string; seal: string; bay: string; arrivedAt: string; temp: string; plateNote: string; verified: boolean; gross: string; scaleId: string; slipNo: string};
const blank: Form = {vehicle: '', type: 'TRUCK', driver: '', mobile: '', licence: '', licenceUntil: '', transporter: '', seal: '', bay: '', arrivedAt: '', temp: '', plateNote: '', verified: false, gross: '', scaleId: '', slipNo: ''};
const fromArrival = (a: Arrival): Form => ({...blank, vehicle: a.vehicleDisplay ?? '', type: a.transportType, driver: a.plannedDriverName ?? '', mobile: a.plannedDriverMobile ?? '', bay: a.bay.dockDoorId ?? ''});

function CheckIn() {
  const router = useRouter();
  const params = useSearchParams();
  const wh = useWh();
  const can = useCan();
  const w = useWrite();
  const [search, setSearch] = useState('');
  const [shipmentId, setShipmentId] = useState(params.get('shipment') ?? '');
  const asn = params.get('asn');
  const [form, setForm] = useState<Form>(blank);
  const [tried, setTried] = useState(false);
  const arrivals = useLoad(sig => (wh ? repo.arrivals({warehouseId: wh, q: search || undefined, limit: 100}, {signal: sig}) : Promise.resolve([])), [wh, search]);
  const bays = useLoad(sig => (wh ? repo.bays(wh, {signal: sig}) : Promise.resolve([])), [wh]);
  const scales = useLoad(sig => (wh ? repo.scales(wh, {signal: sig}) : Promise.resolve([])), [wh]);
  const list = arrivals.data ?? [];
  const a = list.find(x => x.id === shipmentId) ?? null;
  // Prefill the form from the picked shipment.
  useEffect(() => {
    if (a) setForm(fromArrival(a));
  }, [a?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!wh) return <SelectWarehouse />;
  if (arrivals.status === 'error' && !arrivals.data) return <ApiErrorState error={arrivals.error} onRetry={arrivals.retry} />;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm(f => ({...f, [k]: v}));
  const plannedReg = a?.plannedVehicleRegNo ?? null;
  const plateDiffers = !!plannedReg && !!form.vehicle.trim() && norm(form.vehicle) !== plannedReg;
  const errors: Record<string, string> = {
    shipment: a ? '' : 'Pick the expected shipment',
    vehicle: !form.vehicle.trim() ? 'Vehicle number is required' : !REG.test(form.vehicle.trim()) ? 'Enter a vehicle number, e.g. AP 39 VT 8821' : '',
    driver: form.driver.trim().length >= 2 ? '' : 'Driver name is required',
    mobile: MOBILE.test(form.mobile.trim()) ? '' : 'Enter a 10-digit Indian mobile number',
    bay: form.bay ? '' : 'Pick the unloading bay',
    plateNote: plateDiffers && form.plateNote.trim().length < 5 ? 'Record why the vehicle differs from the plan (5+ characters)' : '',
    gross: form.gross && !(Number(form.gross) > 0) ? 'Enter the gross weight in kg' : '',
  };
  const invalid = Object.values(errors).some(Boolean);
  const err = (k: string) => (tried && errors[k] ? <p className="mt-1.5 text-[0.82rem] font-semibold text-red">{errors[k]}</p> : w.fieldErrors[`body.${k}`] ? <p className="mt-1.5 text-[0.82rem] font-semibold text-red">{w.fieldErrors[`body.${k}`]}</p> : null);

  const submit = async () => {
    setTried(true);
    if (invalid || !a) return;
    const body: EntryInput = {
      shipmentId: a.id,
      vehicleRegNo: form.vehicle.trim(),
      vehicleType: form.type,
      driverName: form.driver.trim(),
      driverMobile: form.mobile.trim(),
      driverLicenceNo: form.licence.trim() || null,
      driverLicenceValidUntil: form.licenceUntil || null,
      reeferTempC: form.temp.trim() === '' ? null : Number(form.temp),
      driverVerified: form.verified,
      arrivedAt: form.arrivedAt ? new Date(form.arrivedAt).toISOString() : undefined,
      dockDoorId: form.bay,
      plateNote: plateDiffers ? form.plateNote.trim() : null,
      transporterName: form.transporter.trim() || null,
      sealNo: form.seal.trim() || null,
      gross: form.gross ? {weightKg: Number(form.gross), scaleId: form.scaleId || null, slipNo: form.slipNo.trim() || null} : undefined,
    };
    const r = await w.run(k => repo.create(body, k), {success: 'Gate-In Successful!', reload: arrivals.retry});
    if (r) router.push(entryHref(r.confirmation.next === 'GROSS_WEIGHT' ? '/gate/weighbridge' : '/gate/documents', r.entry.id));
  };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_400px]">
      <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Truck size={22} className="text-brand" />
          <h2 className="flex-1 text-[1.4rem] font-semibold tracking-tight">Arrival Check-in Details</h2>
          {a?.poRef ? <span className="rounded-full border border-line px-3 py-1.5 text-[0.86rem] font-semibold tracking-wide">PO: {a.poRef}</span> : null}
        </div>
        {asn ? <p className="mt-3 rounded-lg bg-blue-soft px-3 py-2 text-[0.86rem] text-blue">Opened from an ASN: pick the shipment created from it below (search by shipment no., vendor or vehicle).</p> : null}
        <div className="mt-5 grid gap-x-6 gap-y-5 md:grid-cols-2">
          <Fld label="Expected shipment" req>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search shipment, vendor, vehicle…" aria-label="Search expected shipments" className={cn(inp, 'mb-2 h-10 text-[0.9rem]')} />
            <select value={shipmentId} onChange={e => setShipmentId(e.target.value)} className={inp} aria-label="Expected shipment">
              <option value="">{arrivals.status === 'loading' ? 'Loading…' : list.length ? 'Choose a shipment…' : 'No shipments expected today'}</option>
              {list.map(x => (
                <option key={x.id} value={x.id} disabled={x.rebookingRequired}>
                  {x.shipmentNo} · {x.vendor.name ?? '—'} · {x.vehicleDisplay ?? 'no vehicle planned'}
                  {x.rebookingRequired ? ' · rebook a dock slot first' : ''}
                </option>
              ))}
            </select>
            {shipmentId && !a && arrivals.status === 'success' ? <p className="mt-1.5 text-[0.82rem] font-semibold text-red">This shipment is not expected at this warehouse today.</p> : err('shipment')}
          </Fld>
          <Fld label="Vehicle Number" req>
            <input value={form.vehicle} onChange={e => set('vehicle', e.target.value.toUpperCase())} className={cn(inp, tried && errors.vehicle && 'border-red')} aria-label="Vehicle Number" aria-invalid={!!errors.vehicle} />
            {plannedReg && !plateDiffers && form.vehicle ? <p className="mt-1.5 text-[0.82rem] font-semibold tracking-wide text-[#0f6b4f] dark:text-green">Matches the planned vehicle</p> : err('vehicle')}
          </Fld>
          {plateDiffers ? (
            <Fld label="Why is the vehicle different?" req>
              <input value={form.plateNote} onChange={e => set('plateNote', e.target.value)} maxLength={300} className={inp} aria-label="Plate note" />
              {err('plateNote')}
            </Fld>
          ) : null}
          <Fld label="Vehicle Type" req>
            <select value={form.type} onChange={e => set('type', e.target.value as VehicleType)} className={inp} aria-label="Vehicle Type">
              {VEHICLE_TYPES.map(t => (
                <option key={t} value={t}>
                  {human(t)}
                </option>
              ))}
            </select>
          </Fld>
          <Fld label="Driver Name" req>
            <input value={form.driver} onChange={e => set('driver', e.target.value)} maxLength={120} className={inp} aria-label="Driver Name" />
            {err('driver')}
          </Fld>
          <Fld label="Driver Mobile" req>
            <input value={form.mobile} onChange={e => set('mobile', e.target.value)} inputMode="tel" className={inp} aria-label="Driver Mobile" />
            {err('mobile')}
          </Fld>
          <Fld label="Driving Licence No.">
            <input value={form.licence} onChange={e => set('licence', e.target.value)} maxLength={30} className={inp} aria-label="Driving licence number" />
          </Fld>
          <Fld label="Licence Valid Until">
            <input type="date" value={form.licenceUntil} onChange={e => set('licenceUntil', e.target.value)} className={inp} aria-label="Licence valid until" />
          </Fld>
          <Fld label="Vendor">
            <div className={cn(inp, 'flex items-center bg-surface-2')}>{a?.vendor.name ?? '—'}</div>
          </Fld>
          <Fld label="Appointment Time">
            <div className={cn(inp, 'flex items-center bg-surface-2')}>{a ? dtText(a.etaAt) : '—'}</div>
          </Fld>
          <Fld label="Actual Arrival Time">
            <input type="datetime-local" value={form.arrivedAt} onChange={e => set('arrivedAt', e.target.value)} className={inp} aria-label="Actual Arrival Time" />
            <p className="mt-1.5 text-[0.8rem] text-ink-3">Leave empty for now (within the last 24 hours).</p>
            {err('arrivedAt')}
          </Fld>
          <Fld label="Unloading Bay" req>
            <select value={form.bay} onChange={e => set('bay', e.target.value)} className={inp} aria-label="Unloading bay">
              <option value="">Choose a bay…</option>
              {(bays.data ?? []).map(b => (
                <option key={b.id} value={b.id}>
                  {b.code}
                  {b.name ? ` · ${b.name}` : ''} · {b.status === 'BUSY' ? `busy${b.currentRef ? ` (${b.currentRef})` : ''}` : 'available'}
                </option>
              ))}
            </select>
            {err('bay') ?? err('dockDoorId')}
          </Fld>
          <Fld label="Transporter">
            <input value={form.transporter} onChange={e => set('transporter', e.target.value)} maxLength={120} className={inp} aria-label="Transporter" />
          </Fld>
          <Fld label="Seal Number">
            <input value={form.seal} onChange={e => set('seal', e.target.value)} maxLength={40} className={inp} aria-label="Seal Number" />
            {err('sealNo')}
          </Fld>
          {form.type === 'REEFER' ? (
            <Fld label="Reefer Temperature (°C)">
              <input value={form.temp} onChange={e => set('temp', e.target.value.replace(/[^\d.-]/g, ''))} inputMode="decimal" className={inp} aria-label="Reefer temperature" />
              <p className="mt-1.5 text-[0.8rem] text-ink-3">Expected 2–8 °C on reefer trucks.</p>
            </Fld>
          ) : null}
          <label className="flex items-center gap-2 self-end pb-3 text-[0.95rem] font-semibold">
            <input type="checkbox" checked={form.verified} onChange={e => set('verified', e.target.checked)} className="size-4 accent-[var(--brand)]" /> Driver identity verified
          </label>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-[1.15rem] font-semibold">Gross weight at arrival (optional)</h3>
          <p className="text-[0.86rem] text-ink-2">Weighed on arrival? Record it now; otherwise capture it on the weighbridge next.</p>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            <Fld label="Gross weight (kg)">
              <input value={form.gross} onChange={e => set('gross', e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" className={inp} aria-label="Gross weight kg" />
              {err('gross')}
            </Fld>
            <Fld label="Scale">
              <select value={form.scaleId} onChange={e => set('scaleId', e.target.value)} className={inp} aria-label="Scale">
                <option value="">—</option>
                {(scales.data ?? []).map(s => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
            </Fld>
            <Fld label="Slip No.">
              <input value={form.slipNo} onChange={e => set('slipNo', e.target.value)} maxLength={40} className={inp} aria-label="Slip number" />
            </Fld>
          </div>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <h3 className="flex items-center gap-2 text-[1.15rem] font-semibold">
            <FileText size={18} className="text-brand" /> Documents
          </h3>
          <p className="mt-1 text-[0.9rem] text-ink-2">The shipment&apos;s documents are checked on the next step (Gate Document Verification) once the vehicle is checked in.</p>
        </div>
      </section>

      <aside className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
        <div className="flex items-center gap-2">
          <Archive size={18} className="text-brand" />
          <h2 className="flex-1 text-[1.3rem] font-semibold">Shipment Summary</h2>
          <span className="rounded-md bg-orange-soft px-2.5 py-1 text-[0.84rem] font-semibold text-[#a24a12] dark:text-orange">Expected</span>
        </div>
        <div className="mt-4 flex gap-4">
          <AssetImage name="truckPhoto" sizes="180px" className="-scale-x-100 h-[110px] w-[175px] shrink-0 rounded-xl object-cover" />
          <div className="min-w-0 text-[0.84rem] font-medium tracking-wide text-ink-2">
            <p className="text-[1.3rem] font-semibold tracking-normal text-ink">{a?.shipmentNo ?? '—'}</p>
            <p>PO No.: {a?.poRef ?? '—'}</p>
            <p>Vendor: {a?.vendor.name ?? '—'}</p>
            <p>Load: {a?.payloadLabel ?? '—'}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {[
            [a?.vehicleDisplay ?? '—', 'Planned vehicle'],
            [a?.bay.code ?? '—', 'Planned bay'],
          ].map(([x, y]) => (
            <div key={y} className="rounded-xl border border-line px-1 py-3 text-center">
              <p className="text-[1.05rem] font-semibold">{x}</p>
              <p className="text-[0.78rem] font-semibold tracking-wide text-ink-2">{y}</p>
            </div>
          ))}
        </div>
        {can('gate.operate') ? (
          <button onClick={submit} disabled={w.busy} className="mt-5 h-12 w-full rounded-lg bg-[linear-gradient(180deg,#ff5a14,#f04b0a)] text-[1.05rem] font-semibold text-white hover:brightness-105 disabled:opacity-60">
            {w.busy ? 'Saving…' : 'Save Entry & Verify →'}
          </button>
        ) : (
          <p className="mt-5 rounded-lg bg-surface-2 px-3 py-2 text-[0.86rem] text-ink-2">Your role can view the gate but not check vehicles in.</p>
        )}
        {tried && firstError(w.fieldErrors) ? <p className="mt-2 text-[0.82rem] font-semibold text-red">{firstError(w.fieldErrors)}</p> : null}
        <div className="mt-4 rounded-xl border border-[#f6dccb] bg-orange-soft/40 px-4 py-3">
          <p className="font-semibold">Next: Weighbridge or Document Verification</p>
          <p className="text-[0.86rem] tracking-wide text-ink-2">Without a gross weight the vehicle goes to the weighbridge first.</p>
        </div>
      </aside>
    </div>
  );
}

// ── entry detail (GET gate/entries/{id}) ──

type Modal = 'edit' | 'cancel' | 'turnAway' | null;

function EntryDetail({id}: {id: string}) {
  const can = useCan();
  const res = useLoad(sig => repo.entry(id, {signal: sig}), [id]);
  const tl = useLoad(sig => repo.timeline(id, {signal: sig}), [id]);
  const rc = useLoad(sig => repo.receipts(id, {signal: sig}), [id]);
  const [modal, setModal] = useState<Modal>(null);
  const e = res.data;
  if (res.status === 'error' && !e) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!e) return <PageSkeleton />;
  const reload = () => (res.retry(), tl.retry());
  const editable = ['ARRIVED', 'WEIGHED_IN', 'BLOCKED'].includes(e.status);
  const turnable = ['ARRIVED', 'WEIGHED_IN', 'BLOCKED', 'APPROVED'].includes(e.status);
  return (
    <>
      <EntryStepBar bar={e.stepBar} entryId={id} />
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_400px]">
        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <Truck size={22} className="text-brand" />
            <h2 className="flex-1 text-[1.4rem] font-semibold tracking-tight">
              {e.vehicleDisplay} · {e.entryNo}
            </h2>
            <span className="rounded-full bg-orange-soft px-3 py-1.5 text-[0.86rem] font-semibold text-[#a24a12] dark:text-orange">{e.statusLabel}</span>
            <ChangeVehicle path="/gate/entry" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            <KV k="Shipment" v={e.shipmentNo || '—'} />
            <KV k="Vendor" v={e.origin?.vendorName ?? '—'} />
            <KV k="Origin" v={e.origin?.location ?? '—'} />
            <KV k="Vehicle type" v={e.vehicleTypeLabel} />
            <KV k="Plate check" v={e.plateMatched ? 'Matches plan' : `Differs · ${e.plateNote ?? '—'}`} />
            <KV k="Arrived" v={dtText(e.arrivedAt)} />
            <KV k="Driver" v={`${e.driver.name}${e.driver.verified ? ' ✓' : ''}`} />
            <KV k="Mobile" v={e.driver.mobile ?? '—'} />
            <KV k="Licence" v={`${e.driver.licenceNo ?? '—'}${e.driver.licenceValidUntil ? ` · until ${e.driver.licenceValidUntil}` : ''}`} />
            <KV k="Transporter" v={e.transporterName ?? '—'} />
            <KV k="Seal" v={`${e.seal.no ?? '—'}${e.seal.condition ? ` · ${human(e.seal.condition)}` : ''}`} />
            <KV k="Bay" v={`${e.bay.code ?? '—'} · class —`} />
            <KV k="Reefer" v={e.reefer ? `${e.reefer.tempC} °C${e.reefer.valid === false ? ' · out of range' : ''}` : '—'} />
            <KV k="Gross" v={kgText(e.weights.grossKg)} />
            <KV k="Estimated net" v={kgText(e.estimatedNetKg)} />
            <KV k="Load" v={e.load ? `${e.load.units} units · ${kgText(e.load.declaredKg)} declared` : '—'} />
            <KV k="Document capture" v={<ComingSoon label="Processed via OCR · soon" />} />
          </div>
          {e.block ? (
            <p className="mt-4 rounded-lg bg-red-soft px-3 py-2 text-[0.88rem] text-red">
              <b>Blocked:</b> {human(e.block.reason)} · {e.block.remarks ?? ''} · {e.block.statusDetail}
            </p>
          ) : null}
          {e.rejection ? (
            <p className="mt-4 rounded-lg bg-red-soft px-3 py-2 text-[0.88rem] text-red">
              <b>Turned away:</b> {e.rejection.reason ?? '—'} · shipment will be {e.rejection.shipmentAction === 'REEXPECT' ? 'expected again' : 'cancelled'} at exit
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap gap-3 border-t border-line pt-4">
            {editable && can('gate.operate') ? (
              <button onClick={() => setModal('edit')} className="h-11 rounded-md border border-line px-5 font-semibold hover:border-brand">
                Edit details
              </button>
            ) : null}
            {e.status === 'ARRIVED' && can('gate.operate') ? (
              <button onClick={() => setModal('cancel')} className="h-11 rounded-md border border-line px-5 font-semibold hover:border-red hover:text-red">
                Cancel entry
              </button>
            ) : null}
            {turnable && can('gate.approve') ? (
              <button onClick={() => setModal('turnAway')} className="h-11 rounded-md border border-[#e2451a] px-5 font-semibold text-[#b42318] hover:bg-red-soft/40">
                Turn away
              </button>
            ) : null}
            <span className="flex-1" />
            <Link href={entryHref('/gate/documents', id)} className="inline-flex h-11 items-center rounded-md bg-orange-soft px-5 font-semibold text-[#b5470f] dark:text-orange">
              Documents →
            </Link>
            <Link href={entryHref('/gate/weighbridge', id)} className="inline-flex h-11 items-center rounded-md bg-orange-soft px-5 font-semibold text-[#b5470f] dark:text-orange">
              Weighbridge →
            </Link>
          </div>
        </section>

        <aside className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <h3 className="text-[1.1rem] font-semibold">Activity Timeline</h3>
          {tl.status === 'error' && !tl.data ? <ApiErrorState error={tl.error} onRetry={tl.retry} /> : null}
          <ol className="mt-2 space-y-3">
            {(tl.data?.items ?? []).map(t => (
              <li key={t.id} className="flex gap-3">
                <p className="min-w-0 flex-1 text-[0.86rem] font-semibold tracking-wide">{t.label}</p>
                <span className="shrink-0 text-[0.82rem] font-medium tracking-wide text-ink-2">{dtText(t.at)}</span>
              </li>
            ))}
          </ol>
          <h3 className="mt-5 text-[1.1rem] font-semibold">Goods receipts (CN)</h3>
          {(rc.data ?? []).length === 0 ? (
            <p className="mt-1 text-[0.86rem] text-ink-2">No goods receipt linked yet.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-[0.86rem]">
              {(rc.data ?? []).map(r => (
                <li key={r.receiptId} className="flex justify-between">
                  <span className="font-semibold">
                    {r.cnNo}
                    {r.finalForGate ? ' · final' : ''}
                  </span>
                  <span className="text-ink-2">{dtText(r.attachedAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
      <section className="rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
        <h3 className="mb-4 text-[1.1rem] font-semibold">Route to the warehouse</h3>
        <InboundMap warehouseId={e.warehouseId} vendorName={e.origin?.vendorName} source={e.origin?.location ?? null} arrived />
      </section>
      {modal === 'edit' ? <EditEntry e={e} onClose={() => setModal(null)} onDone={reload} /> : null}
      {modal === 'cancel' || modal === 'turnAway' ? <ReasonModal kind={modal} e={e} onClose={() => setModal(null)} onDone={reload} /> : null}
    </>
  );
}

function EditEntry({e, onClose, onDone}: {e: EntryView; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const bays = useLoad(sig => repo.bays(e.warehouseId, {signal: sig}), [e.warehouseId]);
  const [f, setF] = useState({vehicle: e.vehicleDisplay, type: e.vehicleType, driver: e.driver.name, mobile: e.driver.mobile ?? '', transporter: e.transporterName ?? '', seal: e.seal.no ?? '', bay: e.bay.dockDoorId ?? '', plateNote: e.plateNote ?? '', verified: e.driver.verified});
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(s => ({...s, [k]: v}));
  const save = () =>
    w
      .run(
        k =>
          repo.patch(
            e.id,
            {
              expectedVersion: e.version,
              ...(norm(f.vehicle) !== e.vehicleRegNo ? {vehicleRegNo: f.vehicle.trim()} : {}),
              ...(f.type !== e.vehicleType ? {vehicleType: f.type} : {}),
              ...(f.driver.trim() !== e.driver.name ? {driverName: f.driver.trim()} : {}),
              ...(f.mobile.trim() && f.mobile.trim() !== (e.driver.mobile ?? '') ? {driverMobile: f.mobile.trim()} : {}),
              ...(f.transporter.trim() !== (e.transporterName ?? '') ? {transporterName: f.transporter.trim() || null} : {}),
              ...(f.seal.trim() !== (e.seal.no ?? '') ? {sealNo: f.seal.trim() || null} : {}),
              ...(f.bay && f.bay !== e.bay.dockDoorId ? {dockDoorId: f.bay} : {}),
              ...(f.plateNote.trim() !== (e.plateNote ?? '') ? {plateNote: f.plateNote.trim() || null} : {}),
              ...(f.verified !== e.driver.verified ? {driverVerified: f.verified} : {}),
            },
            k,
          ),
        {success: 'Entry updated', reload: onDone},
      )
      .then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title="Edit gate entry" sub={`${e.entryNo} · ${e.vehicleDisplay}`} primary="Save changes" onPrimary={save} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Vehicle number">
          <input value={f.vehicle} onChange={x => set('vehicle', x.target.value.toUpperCase())} className={fieldCls} aria-label="Vehicle number" />
        </FlowField>
        <FlowField label="Vehicle type">
          <select value={f.type} onChange={x => set('type', x.target.value as VehicleType)} className={fieldCls} aria-label="Vehicle type">
            {VEHICLE_TYPES.map(t => (
              <option key={t} value={t}>
                {human(t)}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Driver name">
          <input value={f.driver} onChange={x => set('driver', x.target.value)} className={fieldCls} aria-label="Driver name" />
        </FlowField>
        <FlowField label="Driver mobile">
          <input value={f.mobile} onChange={x => set('mobile', x.target.value)} className={fieldCls} aria-label="Driver mobile" />
        </FlowField>
        <FlowField label="Transporter">
          <input value={f.transporter} onChange={x => set('transporter', x.target.value)} className={fieldCls} aria-label="Transporter" />
        </FlowField>
        <FlowField label="Seal number">
          <input value={f.seal} onChange={x => set('seal', x.target.value)} className={fieldCls} aria-label="Seal number" />
        </FlowField>
        <FlowField label="Bay">
          <select value={f.bay} onChange={x => set('bay', x.target.value)} className={fieldCls} aria-label="Bay">
            <option value="">—</option>
            {(bays.data ?? []).map(b => (
              <option key={b.id} value={b.id}>
                {b.code} · {human(b.status)}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Plate note">
          <input value={f.plateNote} onChange={x => set('plateNote', x.target.value)} className={fieldCls} aria-label="Plate note" />
        </FlowField>
      </div>
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={f.verified} onChange={x => set('verified', x.target.checked)} /> Driver identity verified
      </label>
    </FieldModal>
  );
}

function ReasonModal({kind, e, onClose, onDone}: {kind: 'cancel' | 'turnAway'; e: EntryView; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [reason, setReason] = useState('');
  const [action, setAction] = useState<'REEXPECT' | 'CANCEL'>('REEXPECT');
  const go = () =>
    w
      .run(k => (kind === 'cancel' ? repo.cancel(e.id, reason.trim(), k) : repo.turnAway(e.id, {reason: reason.trim(), shipmentAction: action}, k)), {success: kind === 'cancel' ? 'Gate entry cancelled' : 'Vehicle turned away', reload: onDone})
      .then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title={kind === 'cancel' ? 'Cancel gate entry' : 'Turn vehicle away'} sub={`${e.entryNo} · ${e.vehicleDisplay}`} primary={kind === 'cancel' ? 'Cancel entry' : 'Turn away'} tone="red" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={reason.trim().length < 5}>
      <FlowField label="Reason" required>
        <input value={reason} onChange={x => setReason(x.target.value)} maxLength={500} placeholder="At least 5 characters" className={fieldCls} aria-label="Reason" />
      </FlowField>
      {kind === 'turnAway' ? (
        <FlowField label="After the truck leaves" required>
          <select value={action} onChange={x => setAction(x.target.value as 'REEXPECT' | 'CANCEL')} className={fieldCls} aria-label="Shipment action">
            <option value="REEXPECT">Expect the shipment again (re-delivery)</option>
            <option value="CANCEL">Cancel the shipment</option>
          </select>
        </FlowField>
      ) : null}
    </FieldModal>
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
