'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useState, type ReactNode} from 'react';
import {Box, Check, ChevronDown, Info, Search} from 'lucide-react';
import {PBtn} from '@/components/pickpack/PickKit';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {OrderDetailsModal} from '@/components/dispatch/OrderDetailsModal';
import {Modal} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {dispatchOpsRepository as repo, type AssignData} from '@/repositories/dispatch-ops.repository';

export default function AssignDeliveryPartnerPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Loader />
    </Suspense>
  );
}

function Loader() {
  const order = useSearchParams().get('order');
  const {status, data, error, retry} = useResource(repo.assign);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Assign data={data} order={order} />;
}

const HANDOVER_TIMES = ['10:30 AM', '11:30 AM', '12:30 PM', '02:00 PM', '04:00 PM'];
const kg = (n: number) => `${n.toLocaleString('en-IN')} kg`;

function Field({label, children}: {label: string; children: ReactNode}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[0.84rem] font-semibold">
        {label}
        <span className="text-red">*</span>
      </span>
      {children}
    </label>
  );
}
const ctl = 'h-10 w-full rounded-md border border-line bg-surface px-3 text-[0.84rem] text-ink-2 outline-none focus:border-brand';
function Select({value, options, onChange, label}: {value: string; options: {v: string; l: string}[] | string[]; onChange: (v: string) => void; label: string}) {
  const opts = options.map(o => (typeof o === 'string' ? {v: o, l: o} : o));
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(ctl, 'appearance-none pr-9')}>
        {opts.map(o => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

function Assign({data, order}: {data: AssignData; order: string | null}) {
  const router = useRouter();
  const d = data.defaults;
  const [type, setType] = useState(d.deliveryType);
  const [partner, setPartner] = useState(d.partner);
  const [driverClass, setDriverClass] = useState(d.driverClass);
  const [vehicle, setVehicle] = useState(d.vehicle);
  const [date, setDate] = useState(d.pickupDate);
  const [handover, setHandover] = useState(data.capacity.handover);
  const [driverId, setDriverId] = useState(d.driverId);
  const [find, setFind] = useState('');
  const [searching, setSearching] = useState(false);
  const [review, setReview] = useState(false);
  const [orderOpen, setOrderOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const v = data.vehicles.find(x => x.reg === vehicle) ?? data.vehicles[0];
  const load = data.capacity.loadKg;
  const pct = Math.min(100, (load / v.capacityKg) * 100);
  const eligible = load <= v.capacityKg;
  const driver = data.eligible.find(p => p.id === driverId);
  const capOf = (reg: string) => data.vehicles.find(x => x.reg === reg)?.capacityKg;
  const rows = useMemo(() => {
    const t = find.trim().toLowerCase();
    return t ? data.eligible.filter(p => `${p.name} ${p.vehicle} ${p.type} ${p.status}`.toLowerCase().includes(t)) : data.eligible;
  }, [data.eligible, find]);

  const pickPartner = (id: string) => {
    const p = data.eligible.find(x => x.id === id);
    if (!p || p.status === 'Unavailable') return;
    setDriverId(p.id);
    setVehicle(p.vehicle);
  };
  const openReview = () => {
    if (!driver || driver.status === 'Unavailable') return toast.error('Select an eligible delivery partner', 'Pick an available driver from the list.');
    if (!eligible) return toast.error('Vehicle over capacity', `${v.reg} carries up to ${kg(v.capacityKg)}; load is ${kg(load)}.`);
    if (!date) return toast.error('Planned pickup date is required');
    setReview(true);
  };
  const confirm = async () => {
    setBusy(true);
    try {
      const a = await repo.confirmAssignment({order: order ?? data.review.batch, deliveryType: type, partner, driverId, vehicle, pickupDate: date, handover});
      toast.success('Delivery partner assigned', `${a.driver} • ${a.vehicle} for ${a.batch}, handover ${a.handover}.`);
      router.push(DR.logistics);
    } catch (e) {
      toast.error('Could not assign partner', (e as Error).message);
      setBusy(false);
    }
  };

  const r = data.review;
  const summary: {k: string; v: ReactNode}[] = [
    {k: 'Dispatch Batch', v: r.batch},
    {k: 'Product', v: r.product},
    {k: 'Vehicle', v: vehicle},
    {k: 'Driver', v: driver ? `${driver.short} (${driver.id})` : '—'},
    {k: 'Total Packages', v: r.packages},
    {k: 'Total Weight', v: r.weight},
    {k: 'Seal Number', v: r.seal},
  ];

  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: 'Dispatch', href: DR.dashboard}, {label: 'W11.03'}]}
        title="Assign Delivery Partner"
        subtitle="Choose an eligible driver, vehicle, service and handover time."
        right={
          <div className="flex flex-col items-end gap-2">
            <span className="rounded-md bg-orange-soft px-2 py-1 text-[0.8rem] font-semibold text-[#c2560f]">W11.03</span>
            {order ? (
              <button type="button" onClick={() => setOrderOpen(order)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[0.78rem] font-semibold shadow-card hover:border-brand">
                <Box size={13} className="text-brand" /> Order {order}
              </button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.75fr_1fr]">
        <section className="grid min-w-0 gap-x-3 gap-y-4 rounded-xl border border-line bg-surface p-5 shadow-card sm:grid-cols-2">
          <Field label="Delivery type">
            <Select label="Delivery type" value={type} options={data.options.deliveryTypes} onChange={setType} />
          </Field>
          <Field label="Delivery partner">
            <Select label="Delivery partner" value={partner} options={data.options.partners} onChange={setPartner} />
          </Field>
          <Field label="Driver">
            <Select label="Driver" value={driverClass} options={data.options.driverClasses} onChange={setDriverClass} />
          </Field>
          <Field label="Vehicle">
            <Select label="Vehicle" value={vehicle} options={data.vehicles.map(x => ({v: x.reg, l: `${x.reg} · ${x.model} (${kg(x.capacityKg)})`}))} onChange={setVehicle} />
          </Field>
          <Field label="Planned pickup Date">
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={ctl} />
          </Field>
        </section>

        <section className="min-w-0 rounded-xl border border-line bg-surface p-4 shadow-card">
          <h2 className="text-[1.15rem] font-bold">Capacity check</h2>
          <div className="mt-3 rounded-lg border border-line px-4 py-3">
            <p className="flex items-center justify-between gap-2 text-[0.84rem]">
              <span>Weight utilisation</span>
              <span className={cn('font-semibold', eligible ? 'text-[#128a5c]' : 'text-red')}>
                {load.toLocaleString('en-IN')} / {kg(v.capacityKg)}
              </span>
            </p>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Weight utilisation">
              <span className={cn('block h-full rounded-full', !eligible ? 'bg-red' : pct > 80 ? 'bg-[#f5a524]' : 'bg-[#128a5c]')} style={{width: `${Math.max(pct, 4)}%`}} />
            </span>
          </div>
          <label className="mt-3 block rounded-lg border border-line px-4 py-3">
            <span className="block text-[0.8rem] text-ink-2">Handover time</span>
            <span className="relative mt-1 block">
              <select aria-label="Handover time" value={handover} onChange={e => setHandover(e.target.value)} className="w-full appearance-none bg-transparent pr-6 text-[0.98rem] font-medium outline-none">
                {HANDOVER_TIMES.map(t => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 text-ink-3" />
            </span>
          </label>
          <span className={cn('mt-3 inline-block rounded-md px-2 py-1 text-[0.8rem] font-medium', eligible ? 'bg-green-soft text-[#128a5c]' : 'bg-red-soft text-red')}>{eligible ? 'Eligible' : 'Over capacity'}</span>
        </section>
      </div>

      <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
          <h2 className="flex-1 text-[1.15rem] font-bold">Eligible delivery partners</h2>
          {searching ? (
            <label className="relative">
              <span className="sr-only">Search partners</span>
              <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-3" />
              <input autoFocus value={find} onChange={e => setFind(e.target.value)} onBlur={() => !find && setSearching(false)} placeholder="Driver, vehicle, type…" className="h-8 w-52 rounded-md border border-line bg-surface pr-2 pl-8 text-[0.8rem] outline-none focus:border-brand" />
            </label>
          ) : (
            <button type="button" onClick={() => setSearching(true)} className="mr-8 text-[0.84rem] text-ink-2 hover:text-brand">
              Search / Filter
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[0.86rem]">
            <thead className="bg-muted text-[0.84rem] text-ink-2">
              <tr>
                {['Driver', 'Vehicle', 'Type', 'Load capable', 'Status'].map(h => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(p => {
                const off = p.status === 'Unavailable';
                const on = p.id === driverId;
                const cap = capOf(p.vehicle);
                return (
                  <tr
                    key={p.id}
                    onClick={() => pickPartner(p.id)}
                    onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pickPartner(p.id))}
                    tabIndex={off ? -1 : 0}
                    aria-selected={on}
                    aria-disabled={off}
                    className={cn('outline-none', off ? 'cursor-not-allowed text-ink-3' : 'cursor-pointer hover:bg-muted/50 focus-visible:bg-muted/60', on && 'bg-orange-soft/50')}>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-2">
                        <span className={cn('grid size-4 place-items-center rounded-full border', on ? 'border-brand bg-brand text-white' : 'border-line-strong')}>{on ? <Check size={10} strokeWidth={3} /> : null}</span>
                        {p.name}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">{p.vehicle}</td>
                    <td className="px-4 py-2.5">{p.type}</td>
                    <td className="px-4 py-2.5">{off || !cap ? '—' : kg(cap)}</td>
                    <td className="px-4 py-2.5">{p.status}</td>
                  </tr>
                );
              })}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-ink-2">
                    No partners match “{find}”.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <PBtn href={DR.route} className="h-10 rounded-lg px-4 text-[0.86rem] font-medium">
          Route details
        </PBtn>
        <PBtn href={DR.gatePass} className="h-10 rounded-lg px-4 text-[0.86rem] font-medium">
          Courier option
        </PBtn>
        <PBtn variant="orange" onClick={openReview} className="h-10 rounded-lg px-4 text-[0.86rem]">
          Set delivery window
        </PBtn>
      </div>

      <Modal open={review} onClose={() => !busy && setReview(false)} label="Review" className="w-full max-w-[484px] rounded-xl sm:rounded-xl">
        <div className="max-h-[94vh] overflow-y-auto p-4">
          <h2 className="text-[0.95rem] font-bold">Review</h2>
          <p className="mt-2 text-[0.76rem] text-ink-2">Verify all details before generating the outward gate pass.</p>
          <div className="mt-3 rounded-lg border border-line bg-muted/40 p-3">
            <p className="flex items-center gap-2 text-[0.82rem] font-semibold text-brand">
              <Box size={14} /> Batch Summary
            </p>
            <dl className="mt-2 space-y-2 text-[0.74rem]">
              {summary.map(s => (
                <div key={s.k} className="flex items-start justify-between gap-6">
                  <dt className="text-ink-2">{s.k}</dt>
                  <dd className="max-w-[150px] text-right font-semibold">{s.v}</dd>
                </div>
              ))}
            </dl>
            <dl className="mt-2 space-y-2 border-t border-line pt-2 text-[0.74rem]">
              <div className="flex items-center justify-between gap-6">
                <dt className="w-10 text-ink-2">Scan Status</dt>
                <dd className="inline-flex items-center gap-1 rounded-md bg-green-soft px-2 py-1 text-[0.7rem] font-semibold text-[#128a5c]">
                  <Check size={10} strokeWidth={3} /> {r.scan}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-6">
                <dt className="text-ink-2">Handover Status</dt>
                <dd className="inline-flex items-center gap-1 rounded-md bg-green-soft px-2 py-1 text-[0.7rem] font-semibold text-[#128a5c]">
                  <Check size={10} strokeWidth={3} /> {r.handover}
                </dd>
              </div>
            </dl>
          </div>
          <p className="mt-3 flex items-start gap-2.5 rounded-lg border border-blue/30 bg-blue-soft px-3 py-2.5 text-[0.74rem] leading-relaxed text-[#2f5bd3]">
            <Info size={14} className="mt-1.5 shrink-0" />
            All steps are completed. You can now generate the outward gate pass to release the vehicle from the warehouse.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => setReview(false)} className="h-9 rounded-lg bg-muted px-4 text-[0.82rem] font-semibold text-ink-2 hover:text-ink disabled:opacity-50">
              Back
            </button>
            <PBtn variant="orange" onClick={confirm} disabled={busy} className="h-9 rounded-lg px-4 text-[0.82rem]">
              {busy ? 'Assigning…' : 'Confirm & Assign'}
            </PBtn>
          </div>
        </div>
      </Modal>

      <OrderDetailsModal orderId={orderOpen} onClose={() => setOrderOpen(null)} assignHref={id => `${DR.assign}?order=${encodeURIComponent(id)}`} />
    </div>
  );
}
