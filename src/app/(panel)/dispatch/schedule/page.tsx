'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {ArrowLeft, ArrowRight, Box, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Clock, Container, PackageCheck, Pencil, ShieldCheck, Thermometer, Truck, UserRound, Warehouse, Weight} from 'lucide-react';
import {BatchCard, DHeader, DR, DotChip} from '@/components/dispatch/DispatchKit';
import {PTag, pbtn} from '@/components/pickpack/PickKit';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {BATCH_WEIGHT_MT, DOCK_HOURS, DOCK_RESERVATIONS, DOCKS, DRIVERS, LOADING_SLOTS, TRUCK_TYPES, type ScheduleState} from '@/mocks/dispatch-plan.mock';
import {dispatchPlanRepository as repo, type ScheduleData} from '@/repositories/dispatch-plan.repository';

export default function SchedulingPage() {
  const {status, data, error, retry} = useResource(repo.schedule);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Scheduling data={data} />;
}

const hh = (h: number) => `${String(h).padStart(2, '0')}:00`;
const slotLabel = (from: number) => `${hh(from)} – ${hh(from + 2)}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const longDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const reservedAt = (dock: string, h: number) => DOCK_RESERVATIONS.find(r => r.dock === dock && h >= r.from && h < r.to);
const slotFree = (dock: string, from: number) => !DOCK_RESERVATIONS.some(r => r.dock === dock && from < r.to && from + 2 > r.from);
const initials = (n: string) =>
  n
    .split(/\s+/)
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

type EditKind = 'vehicle' | 'driver' | 'dock' | 'time';

function Scheduling({data}: {data: ScheduleData}) {
  const router = useRouter();
  const [s, setS] = useState<ScheduleState>(data.state);
  const [busy, setBusy] = useState<'draft' | 'continue' | null>(null);
  const [edit, setEdit] = useState<EditKind | null>(null);
  const [month, setMonth] = useState(() => {
    const [y, m] = s.date.split('-').map(Number);
    return {y, m: m - 1};
  });
  const set = (p: Partial<ScheduleState>) => setS(v => ({...v, ...p}));

  const truck = TRUCK_TYPES.find(t => t.type === s.truckType) ?? TRUCK_TYPES[0];
  const driver = DRIVERS.find(d => d.name === s.driver) ?? DRIVERS[0];
  const dock = DOCKS.find(d => d.id === s.dock) ?? DOCKS[1];
  const capOk = truck.capacity >= BATCH_WEIGHT_MT;
  const util = (BATCH_WEIGHT_MT / truck.capacity) * 100;
  const dockOk = slotFree(s.dock, s.slot);

  const readiness = [
    {ok: true, text: 'Partner assigned (AgriLogix)'},
    {ok: true, text: `Vehicle selected (${truck.vehicle})`},
    {ok: true, text: `Driver assigned (${driver.name})`},
    {ok: dockOk, text: `Dock & loading time reserved (${s.dock}, ${slotLabel(s.slot)})`},
    {ok: capOk, text: 'Capacity suitability verified'},
  ];
  const ready = Math.round((readiness.filter(r => r.ok).length / readiness.length) * 100);
  const rules = [
    {ok: truck.reefer, text: 'Vehicle type meets cold-chain requirement'},
    {ok: capOk, text: `Vehicle capacity ≥ dispatch weight (${truck.capacity} MT ≥ ${BATCH_WEIGHT_MT} MT)`},
    {ok: true, text: 'Driver is active, trained and eligible'},
    {ok: dockOk, text: 'Loading dock is available in the selected window'},
    {ok: true, text: 'SLA and target delivery are within plan'},
  ];

  const pickCell = (d: string, h: number) => {
    const slot = LOADING_SLOTS.find(x => h >= x.from && h < x.to);
    if (!slot) return;
    if (!slotFree(d, slot.from)) return toast.error('Window unavailable', `Dock ${d} is reserved between ${slotLabel(slot.from)}.`);
    set({dock: d, slot: slot.from});
  };

  const persist = async (confirm: boolean) => {
    setBusy(confirm ? 'continue' : 'draft');
    try {
      await repo.saveSchedule(s, confirm);
      if (confirm) {
        toast.success('Schedule confirmed', `${truck.vehicle} · ${s.dock} · ${longDate(s.date)}, ${slotLabel(s.slot)}`);
        router.push(DR.route);
        return;
      }
      toast.success('Draft saved', `Schedule for DIS-2026-1187 saved as draft.`);
    } catch (e) {
      toast.error('Could not save schedule', (e as Error).message);
    }
    setBusy(null);
  };

  // calendar (Monday-first)
  const first = new Date(month.y, month.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const daysIn = new Date(month.y, month.m + 1, 0).getDate();
  const prevDays = new Date(month.y, month.m, 0).getDate();
  const cells = useMemo(() => {
    const out: {d: number; cur: boolean}[] = [];
    for (let i = lead - 1; i >= 0; i--) out.push({d: prevDays - i, cur: false});
    for (let d = 1; d <= daysIn; d++) out.push({d, cur: true});
    while (out.length % 7) out.push({d: out.length - lead - daysIn + 1, cur: false});
    return out;
  }, [lead, daysIn, prevDays]);
  const shiftMonth = (n: number) => setMonth(({y, m}) => ({y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12}));

  const editOptions: Record<EditKind, {title: string; value: string; options: {value: string; label: string; sub: string; disabled?: boolean}[]; apply: (v: string) => void}> = {
    vehicle: {title: 'Change vehicle', value: truck.type, options: TRUCK_TYPES.map(t => ({value: t.type, label: t.vehicle, sub: `${t.type} • ${t.capacity} MT`})), apply: v => set({truckType: v})},
    driver: {title: 'Change driver', value: driver.name, options: DRIVERS.map(d => ({value: d.name, label: d.name, sub: `DL: ${d.dl} • Exp: ${d.exp}`})), apply: v => set({driver: v})},
    dock: {title: 'Change dock', value: s.dock, options: DOCKS.map(d => ({value: d.id, label: `Dock ${d.id}`, sub: slotFree(d.id, s.slot) ? d.note : `Reserved ${slotLabel(s.slot)}`, disabled: !slotFree(d.id, s.slot)})), apply: v => set({dock: v})},
    time: {title: 'Change loading time', value: String(s.slot), options: LOADING_SLOTS.map(x => ({value: String(x.from), label: slotLabel(x.from), sub: slotFree(s.dock, x.from) ? `${longDate(s.date)} · Dock ${s.dock}` : `Dock ${s.dock} reserved`, disabled: !slotFree(s.dock, x.from)})), apply: v => set({slot: Number(v)})},
  };

  return (
    <div className="space-y-4">
      <DHeader crumbs={[{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.09 Vehicle, Driver & Dock Scheduling'}]} icon={<Truck size={28} className="fill-brand" />} title="Vehicle, Driver & Dock Scheduling" subtitle="Schedule the right vehicle, assign a driver, and reserve a loading dock and time window for this dispatch." />

      <BatchCard chip={<DotChip check>Partner Assigned</DotChip>} tileCls="min-w-[150px] flex-1" />

      {/* Partner / truck strip */}
      <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[18px] border border-line bg-surface px-4 py-3 shadow-card">
        <div className="flex items-center gap-3 border-line pr-6 md:border-r">
          <span className="grid size-10 place-items-center rounded-full bg-[linear-gradient(135deg,#3a4250,#161b24)] text-[0.75rem] font-bold text-white">{initials(data.partner)}</span>
          <div>
            <p className="text-[0.72rem] text-ink-2">Logistics Partner</p>
            <p className="flex items-center gap-2 text-[0.92rem] font-bold">
              {data.partner} <PTag tone="orange" className="px-2 py-0.5 text-[0.66rem]">Selected</PTag>
            </p>
          </div>
        </div>
        <div className="flex min-w-[260px] flex-1 items-center gap-3 border-line pr-6 lg:border-r">
          <span className="grid size-9 place-items-center rounded-lg border border-line text-ink-2">
            <Truck size={17} />
          </span>
          <label className="min-w-0 flex-1">
            <span className="text-[0.72rem] text-ink-2">Assigned Truck Type</span>
            <span className="relative mt-1 flex">
              <select value={s.truckType} onChange={e => set({truckType: e.target.value})} className="h-9 w-full appearance-none rounded-lg border border-line bg-surface pr-8 pl-3 text-[0.84rem] font-semibold outline-none focus:border-brand">
                {TRUCK_TYPES.map(t => (
                  <option key={t.type}>{t.type}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-2" />
            </span>
          </label>
        </div>
        {[
          {icon: <Weight size={15} />, k: 'Capacity', v: `${truck.capacity} MT`},
          {icon: <Clock size={15} />, k: 'Temperature', v: '18 – 22 hrs'},
          {icon: <Thermometer size={15} />, k: 'Requirement', v: 'Cold Chain (Chilled)'},
        ].map(x => (
          <div key={x.k} className="flex items-center gap-2">
            <span className="text-ink-2">{x.icon}</span>
            <div>
              <p className="text-[0.72rem] text-ink-2">{x.k}</p>
              <p className="max-w-[110px] text-[0.84rem] leading-tight font-bold">{x.v}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_228px]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            {/* Dock schedule */}
            <Card icon={<Warehouse size={16} />} title="Dock Schedule" sub={`Real-time dock availability for ${longDate(s.date)}.`}>
              <div className="flex flex-wrap gap-4 text-[0.74rem] text-ink-2">
                <Legend cls="bg-line-strong" label="Available" />
                <Legend cls="bg-[#ffd9b3]" label="Reserved" />
                <Legend cls="bg-brand" label="Selected" />
              </div>
              <div className="mt-4 overflow-x-auto">
                <div className="min-w-[330px]">
                  <div className="relative ml-7 h-4 text-[0.62rem] font-medium text-ink-2">
                    {DOCK_HOURS.map((h, i) => (
                      <span key={h} className="absolute -translate-x-1/2" style={{left: `${(i / (DOCK_HOURS.length - 1)) * 100}%`}}>
                        {hh(h)}
                      </span>
                    ))}
                  </div>
                  {DOCKS.map(d => {
                    const sel = d.id === s.dock;
                    return (
                      <div key={d.id} className="mt-3 flex items-center gap-2">
                        <span className={cn('w-5 text-[0.82rem] font-bold', sel && 'text-brand')}>{d.id}</span>
                        <div className="relative h-8 flex-1 rounded-lg bg-muted/70">
                          <div className="absolute inset-0 flex">
                            {DOCK_HOURS.slice(0, -1).map(h => {
                              const r = reservedAt(d.id, h);
                              const inSlot = LOADING_SLOTS.some(x => h >= x.from && h < x.to);
                              return <button key={h} type="button" disabled={!!r || !inSlot} title={r ? `Reserved (${r.ref})` : inSlot ? `Select ${d.id} ${hh(h)}` : 'No loading slot'} aria-label={`Dock ${d.id} at ${hh(h)}`} onClick={() => pickCell(d.id, h)} className="h-full flex-1 rounded-md transition enabled:hover:bg-orange-soft disabled:cursor-not-allowed" />;
                            })}
                          </div>
                          {DOCK_RESERVATIONS.filter(r => r.dock === d.id).map(r => (
                            <span key={r.ref} className="pointer-events-none absolute top-1 bottom-1 grid place-items-center truncate rounded-md border border-[#f6c56b]/60 bg-[#ffe1c2] px-1 text-[0.64rem] font-bold text-[#8a4b12]" style={{left: `${((r.from - 6) / 9) * 100}%`, width: `${((r.to - r.from) / 9) * 100}%`}}>
                              Reserved ({r.ref})
                            </span>
                          ))}
                          {sel ? (
                            <span className="pointer-events-none absolute top-1 bottom-1 grid place-items-center truncate rounded-md bg-brand px-1 text-[0.62rem] font-bold whitespace-nowrap text-white" style={{left: `${((s.slot - 6) / 9) * 100}%`, width: `${(2 / 9) * 100}%`}}>
                              {slotLabel(s.slot)} (This Dispatch)
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>

            {/* Loading window */}
            <Card icon={<CalendarDays size={16} />} title="Loading Window" sub="Choose a loading date and time slot.">
              <div className="flex gap-2">
                <div className="min-w-0 flex-1 rounded-xl border border-line p-2">
                  <div className="flex items-center justify-between">
                    <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)} className="text-ink-2 hover:text-brand">
                      <ChevronLeft size={13} />
                    </button>
                    <span className="text-[0.8rem] font-bold">
                      {MONTHS[month.m]} {month.y}
                    </span>
                    <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)} className="text-ink-2 hover:text-brand">
                      <ChevronRight size={13} />
                    </button>
                  </div>
                  <div className="mt-1.5 grid grid-cols-7 text-center text-[0.6rem] text-ink-2">
                    {['M', 'T', 'W', 'Th', 'F', 'S', 'S'].map((d, i) => (
                      <span key={i} className={i === 6 ? 'text-brand' : undefined}>
                        {d}
                      </span>
                    ))}
                  </div>
                  <div className="mt-1 grid grid-cols-7 gap-y-1 text-center text-[0.7rem] font-semibold">
                    {cells.map((c, i) => {
                      const id = c.cur ? iso(month.y, month.m, c.d) : '';
                      const on = id === s.date;
                      return (
                        <button key={i} type="button" disabled={!c.cur} onClick={() => set({date: id})} aria-pressed={on} className={cn('mx-auto grid size-[22px] place-items-center rounded-md', on ? 'bg-brand text-white' : c.cur ? 'hover:bg-orange-soft' : 'text-ink-3/60')}>
                          {String(c.d).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex w-[84px] shrink-0 flex-col gap-1.5" role="radiogroup" aria-label="Loading slot">
                  {LOADING_SLOTS.map(x => {
                    const on = x.from === s.slot;
                    const free = slotFree(s.dock, x.from);
                    return (
                      <button key={x.from} type="button" role="radio" aria-checked={on} disabled={!free} onClick={() => set({slot: x.from})} className={cn('flex flex-1 items-center gap-1.5 rounded-lg border px-1.5 py-1.5 text-left text-[0.68rem] leading-tight transition disabled:opacity-40', on ? 'border-brand bg-orange-soft font-bold text-brand' : 'border-line hover:border-brand/50')}>
                        <span className={cn('grid size-3.5 shrink-0 place-items-center rounded-full border', on ? 'border-brand bg-brand text-white' : 'border-line-strong')}>{on ? <Check size={9} strokeWidth={3.5} /> : null}</span>
                        <span>
                          {hh(x.from)} –<br />
                          {hh(x.to)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card icon={<Box size={16} />} title="Vehicle Capacity Match" sub="Check vehicle suitability for this dispatch.">
              <div className="flex items-center gap-3">
                <Donut pct={util} cap={truck.capacity} />
                <dl className="min-w-0 flex-1 space-y-2 text-[0.7rem]">
                  <div className="flex justify-between gap-1">
                    <dt className="text-ink-2">Utilization</dt>
                    <dd className={cn('font-bold', !capOk && 'text-red')}>{util.toFixed(1)}%</dd>
                  </div>
                  <div className="flex justify-between gap-1">
                    <dt className="text-ink-2">Remaining Capacity</dt>
                    <dd className="text-right font-bold">{capOk ? `${(truck.capacity - BATCH_WEIGHT_MT).toFixed(1)} MT` : 'Over'}</dd>
                  </div>
                  <div className="flex justify-between gap-1">
                    <dt className="text-ink-2">Load Type</dt>
                    <dd className="font-bold">Chilled</dd>
                  </div>
                </dl>
              </div>
              <p className="sr-only">
                {BATCH_WEIGHT_MT} MT of {truck.capacity} MT
              </p>
            </Card>

            <Card icon={<ShieldCheck size={16} />} title="Dispatch Readiness" sub="Overall readiness to proceed to route optimization.">
              <div className="flex gap-3">
                <div className="w-14 shrink-0">
                  <p className="text-[1.1rem] font-bold">{ready}%</p>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-track">
                    <span className="block h-full rounded-full bg-brand" style={{width: `${ready}%`}} />
                  </span>
                </div>
                <Checks items={readiness} />
              </div>
            </Card>

            <Card icon={<ClipboardList size={16} />} title="Assignment Rules" sub="Applied rules for vehicle, driver and dock scheduling.">
              <Checks items={rules} />
            </Card>
          </div>
        </div>

        {/* Summary column */}
        <div className="space-y-3">
          <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <h2 className="mb-3 flex items-start gap-2.5 text-[0.98rem] leading-tight font-bold">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
                <PackageCheck size={15} />
              </span>
              Assignment Summary
            </h2>
            <div className="space-y-3">
              <SummaryItem icon={<Truck size={15} />} k="Vehicle (Truck)" v={truck.vehicle} sub={`${truck.type} • ${truck.capacity} MT`} onEdit={() => setEdit('vehicle')} />
              <SummaryItem icon={<UserRound size={15} />} k="Driver" v={driver.name} sub={`DL: ${driver.dl} • Exp: ${driver.exp}`} onEdit={() => setEdit('driver')} />
              <SummaryItem icon={<Container size={15} />} k="Dock" v={`Dock ${dock.id}`} sub={dock.note} onEdit={() => setEdit('dock')} />
              <SummaryItem icon={<CalendarDays size={15} />} k="Loading Time" v={`${longDate(s.date)}, ${slotLabel(s.slot)}`} onEdit={() => setEdit('time')} />
            </div>
          </section>
          <button type="button" disabled={!!busy} onClick={() => persist(true)} className={pbtn('orange', 'h-auto w-full justify-between py-3 text-center text-[0.84rem] leading-tight whitespace-normal')}>
            <span className="flex-1">{busy === 'continue' ? 'Saving…' : 'Continue to Route Optimization'}</span> <ArrowRight size={16} />
          </button>
          <button type="button" disabled={!!busy} onClick={() => persist(false)} className={pbtn('white', 'w-full text-[0.84rem]')}>
            {busy === 'draft' ? 'Saving…' : 'Save Draft'}
          </button>
          <button type="button" onClick={() => router.push(DR.logistics)} className={pbtn('white', 'h-auto w-full py-3 text-[0.84rem] leading-tight whitespace-normal')}>
            <ArrowLeft size={15} /> <span className="flex-1">Back to Partner Assignment</span>
          </button>
        </div>
      </div>

      {edit ? <EditModal key={edit} {...editOptions[edit]} onClose={() => setEdit(null)} /> : null}
    </div>
  );
}

function Card({icon, title, sub, children}: {icon: React.ReactNode; title: string; sub: string; children: React.ReactNode}) {
  return (
    <section className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="mb-4 flex items-start gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">{icon}</span>
        <div className="min-w-0">
          <h2 className="text-[0.96rem] leading-tight font-bold">{title}</h2>
          <p className="mt-0.5 text-[0.74rem] text-ink-2">{sub}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

const Legend = ({cls, label}: {cls: string; label: string}) => (
  <span className="flex items-center gap-1.5">
    <span className={cn('size-2.5 rounded-full', cls)} /> {label}
  </span>
);

function Checks({items}: {items: {ok: boolean; text: string}[]}) {
  return (
    <ul className="min-w-0 flex-1 space-y-2.5 text-[0.74rem] leading-snug">
      {items.map(i => (
        <li key={i.text} className="flex items-start gap-2">
          <span className={cn('mt-px grid size-4 shrink-0 place-items-center rounded-full text-white', i.ok ? 'bg-brand' : 'bg-red')}>{i.ok ? <Check size={10} strokeWidth={3.5} /> : '!'}</span>
          <span className={i.ok ? undefined : 'text-red'}>{i.text}</span>
        </li>
      ))}
    </ul>
  );
}

function Donut({pct, cap}: {pct: number; cap: number}) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const p = Math.min(pct, 100);
  return (
    <div className="relative size-[96px] shrink-0">
      <svg viewBox="0 0 96 96" className="size-full -rotate-90">
        <circle cx="48" cy="48" r={r} fill="none" stroke="var(--color-track)" strokeWidth="8" />
        <circle cx="48" cy="48" r={r} fill="none" stroke={pct > 100 ? 'var(--color-red)' : 'var(--color-brand)'} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} />
      </svg>
      <span className="absolute inset-0 grid place-content-center text-center">
        <b className="text-[0.84rem]">{BATCH_WEIGHT_MT} MT</b>
        <span className="text-[0.6rem] text-ink-2">of {cap} MT</span>
      </span>
    </div>
  );
}

function SummaryItem({icon, k, v, sub, onEdit}: {icon: React.ReactNode; k: string; v: string; sub?: string; onEdit: () => void}) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-line p-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line text-brand">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.7rem] text-ink-2">{k}</p>
        <p className="text-[0.82rem] leading-tight font-bold">{v}</p>
        {sub ? <p className="mt-0.5 text-[0.66rem] text-ink-2">{sub}</p> : null}
      </div>
      <button type="button" aria-label={`Edit ${k}`} onClick={onEdit} className="text-brand hover:text-brand-deep">
        <Pencil size={12} />
      </button>
    </div>
  );
}

function EditModal({title, value, options, apply, onClose}: {title: string; value: string; options: {value: string; label: string; sub: string; disabled?: boolean}[]; apply: (v: string) => void; onClose: () => void}) {
  const [v, setV] = useState(value);
  return (
    <Modal open onClose={onClose} label={title} className="max-w-md p-6">
      <ModalClose onClick={onClose} />
      <h2 className="text-[1.1rem] font-bold">{title}</h2>
      <div className="mt-4 space-y-2" role="radiogroup" aria-label={title}>
        {options.map(o => (
          <button key={o.value} type="button" role="radio" aria-checked={v === o.value} disabled={o.disabled} onClick={() => setV(o.value)} className={cn('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-45', v === o.value ? 'border-brand bg-orange-soft/50' : 'border-line hover:border-brand/50')}>
            <span className={cn('grid size-4 shrink-0 place-items-center rounded-full border', v === o.value ? 'border-brand bg-brand text-white' : 'border-line-strong')}>{v === o.value ? <Check size={10} strokeWidth={3.5} /> : null}</span>
            <span>
              <b className="block text-[0.88rem]">{o.label}</b>
              <span className="text-[0.76rem] text-ink-2">{o.sub}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={pbtn('white')}>
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            apply(v);
            onClose();
          }}
          className={pbtn('orange')}>
          Apply
        </button>
      </div>
    </Modal>
  );
}
