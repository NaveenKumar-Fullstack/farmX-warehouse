'use client';
import Link from 'next/link';
import {useEffect, useMemo, useState} from 'react';
import {ArrowRight, CalendarDays, ChevronLeft, ChevronRight, CircleStop, Clock, Plus, Truck, Warehouse} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Chip} from '@/components/dashboard/DashKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FlowHead, gateCrumbs} from '@/components/inbound/GateKit';
import {ApiErrorState, EmptyState, PageSkeleton, Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {
  PRIORITIES,
  STORAGE_CLASSES,
  gateYardRepository as repo,
  isoDay,
  type ApptRow,
  type ApptSlots,
  type ApptStatus,
  type AsnOption,
  type Bay,
  type BayStatus,
  type PoOption,
  type Priority,
  type StorageClass,
} from '@/repositories/gate-yard.repository';
import {useScope} from '@/store';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const KPI_TONE = {
  orange: 'bg-orange-soft/50 border-[#f6dccb] [&_.ic]:text-[#c2410c]',
  green: 'bg-green-soft/50 border-green/15 [&_.ic]:text-[#0f6b4f]',
  red: 'bg-red-soft/50 border-[#f3cfc8] [&_.ic]:text-[#d33a2c]',
  blue: 'bg-blue-soft/50 border-blue/15 [&_.ic]:text-blue',
} as const;
const BAY_TONE: Record<BayStatus, StatusTone> = {IN_USE: 'blue', BOOKED: 'orange', CONFIRMED: 'orange', AVAILABLE: 'green'};
const APPT_TONE: Record<ApptStatus, StatusTone> = {CONFIRMED: 'green', EXPECTED: 'blue', DELAYED: 'red', IN_USE: 'purple', DONE: 'grey', CANCELLED: 'grey'};
const PRIORITY_TONE: Record<Priority, StatusTone> = {HIGH: 'red', NORMAL: 'blue', LOW: 'grey'};
const OPEN: readonly ApptStatus[] = ['CONFIRMED', 'EXPECTED', 'DELAYED'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const sel = 'h-10 w-full rounded-md border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-brand';
const dash = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : String(v));
const dt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');

/** Figma "Dock Scheduling Board" (W5.11). */
export default function DockBoardPage() {
  const can = useCan();
  const scope = useScope(s => s.warehouse);
  const wid = scope && scope !== 'all' ? scope : undefined;
  const today = new Date();
  const [month, setMonth] = useState({y: today.getFullYear(), m: today.getMonth()});
  const [date, setDate] = useState(isoDay(today));
  const [bayId, setBayId] = useState<string | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [book, setBook] = useState<{slotStart?: string; dockDoorId?: string} | null>(null);
  const [resched, setResched] = useState<ApptRow | null>(null);
  const [cancelling, setCancelling] = useState<ApptRow | null>(null);
  const confirmW = useWrite();

  const board = useLoad(
    async sig => (wid ? Promise.all([repo.apptSummary(wid, date, {signal: sig}), repo.bays(wid, date, {signal: sig}), repo.apptSlots(wid, date, {signal: sig})]) : null),
    [wid, date],
  );
  const list = useLoad(async sig => (wid ? repo.appointments({warehouseId: wid, date, page, limit}, {signal: sig}) : null), [wid, date, page, limit]);
  const monthFrom = isoDay(new Date(month.y, month.m, 1));
  const monthTo = isoDay(new Date(month.y, month.m + 1, 0));
  const cal = useLoad(async sig => (wid ? repo.appointmentsInRange(wid, monthFrom, monthTo, {signal: sig}) : null), [wid, monthFrom, monthTo]);

  const rows = useMemo(() => list.data?.items ?? [], [list.data]);
  const current = rows.find(r => r.id === selId) ?? rows[0];
  const detail = useLoad(async sig => (wid && current ? repo.appointment(current.id, wid, {signal: sig}) : null), [wid, current?.id]);
  const perDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of cal.data ?? []) if (r.status !== 'CANCELLED') m.set(isoDay(new Date(r.plannedStart)), (m.get(isoDay(new Date(r.plannedStart))) ?? 0) + 1);
    return m;
  }, [cal.data]);

  const reload = () => {
    board.retry();
    list.retry();
    cal.retry();
    detail.retry();
  };

  const head = (
    <FlowHead
      crumbs={gateCrumbs('Dock Scheduling Board')}
      icon={<Warehouse size={24} />}
      title="Dock Scheduling Board"
      subtitle="Plan and manage vehicle docking, unloading and receiving."
      right={
        wid && can('gate.operate') ? (
          <button onClick={() => setBook({dockDoorId: bayId ?? undefined})} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-4 text-[0.9rem] font-semibold text-white shadow-[0_8px_18px_-10px_#ff5a14] hover:brightness-105">
            <Plus size={15} /> Book appointment
          </button>
        ) : undefined
      }
    />
  );
  if (!wid)
    return (
      <div className="space-y-5">
        {head}
        <EmptyState title="Select a warehouse" body="Dock appointments are planned per warehouse. Choose one in the top bar." />
      </div>
    );
  if (board.status === 'error' && !board.data) return <div className="space-y-5">{head}<ApiErrorState error={board.error} onRetry={board.retry} /></div>;
  if (!board.data) return <div className="space-y-5">{head}<PageSkeleton /></div>;
  const [summary, bays, slots] = board.data;

  const first = new Date(month.y, month.m, 1).getDay();
  const len = new Date(month.y, month.m + 1, 0).getDate();
  const prevLen = new Date(month.y, month.m, 0).getDate();
  const cells = Array.from({length: 35 >= first + len ? 35 : 42}, (_, i) => {
    const n = i - first + 1;
    return n < 1 ? {n: prevLen + n, out: true} : n > len ? {n: n - len, out: true} : {n, out: false};
  });
  const shift = (by: number) => setMonth(({y, m}) => ({y: y + Math.floor((m + by) / 12), m: (((m + by) % 12) + 12) % 12}));
  const pick = (d: string) => (setDate(d), setPage(1), setSelId(null));
  const kpis = [
    {title: "Today's slots", value: summary.todaySlots.value, hint: `${summary.todaySlots.confirmed} confirmed`, icon: CalendarDays, tone: 'orange' as const},
    {title: 'Booked', value: summary.booked.value, hint: summary.booked.caption, icon: Truck, tone: 'blue' as const},
    {title: 'Available', value: summary.available.value, hint: summary.available.caption, icon: Warehouse, tone: 'green' as const},
    {title: 'Delayed', value: summary.delayed.value, hint: summary.delayed.caption, icon: CircleStop, tone: 'red' as const},
  ];
  const confirm = (r: ApptRow) => confirmW.run(key => repo.confirm(r.id, wid, key), {success: 'Appointment confirmed', reload}).then(x => x && reload());

  return (
    <div className="space-y-5">
      {head}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(k => (
          <div key={k.title} className={cn('rise flex items-center gap-3 rounded-[18px] border p-4', KPI_TONE[k.tone])}>
            <span className="ic grid size-11 shrink-0 place-items-center rounded-xl bg-surface shadow-card">
              <k.icon size={19} />
            </span>
            <div className="min-w-0">
              <p className="text-[1.5rem] leading-none font-semibold">{k.value}</p>
              <p className="mt-1 font-semibold">{k.title}</p>
              <p className="truncate text-[0.78rem] font-medium tracking-wide text-ink-2">{k.hint}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[1.6fr_1fr_1.1fr]">
        <div className="grid grid-cols-2 gap-3" role="listbox" aria-label="Docks">
          {bays.map(k => (
            <button
              key={k.id}
              role="option"
              aria-selected={bayId === k.id}
              onClick={() => setBayId(bayId === k.id ? null : k.id)}
              className={cn('rise min-h-[110px] rounded-[18px] border p-4 text-left shadow-card transition', bayId === k.id ? 'border-[#f5a46a] bg-orange-soft/40' : 'border-line bg-surface hover:border-line-strong')}>
              <div className="flex items-center gap-3">
                <span className="text-[1.2rem] font-bold">{k.code}</span>
                <Chip tone={BAY_TONE[k.status]} className="!text-[0.74rem]">
                  {k.statusLabel}
                </Chip>
              </div>
              <p className="mt-3 truncate text-[0.86rem] text-ink-2">{dash(k.description)}</p>
              <p className="text-[0.8rem] text-ink-3">{k.bookingsToday} booking{k.bookingsToday === 1 ? '' : 's'} on this day</p>
            </button>
          ))}
          {bays.length === 0 ? <p className="col-span-2 rounded-[18px] border border-line bg-surface p-6 text-center text-ink-2">No inbound dock doors are set up for this warehouse.</p> : null}
        </div>

        <div className="space-y-4">
          <section className="rise rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <h2 className="flex items-center gap-2 text-[1.1rem] font-semibold">
              <CalendarDays size={17} className="text-brand" /> Dock Calendar
            </h2>
            <div className="mt-3 flex items-center justify-between">
              <button aria-label="Previous month" onClick={() => shift(-1)} className="grid size-8 place-items-center rounded-md hover:bg-muted">
                <ChevronLeft size={16} />
              </button>
              <p className="font-semibold">
                {MONTHS[month.m]} {month.y}
              </p>
              <button aria-label="Next month" onClick={() => shift(1)} className="grid size-8 place-items-center rounded-md hover:bg-muted">
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-7 gap-y-1 text-center text-[0.8rem]">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(w => (
                <span key={w} className="py-1 font-medium text-ink-2">
                  {w}
                </span>
              ))}
              {cells.map((c, i) => {
                const d = c.out ? '' : isoDay(new Date(month.y, month.m, c.n));
                const n = d ? (perDay.get(d) ?? 0) : 0;
                return (
                  <button
                    key={i}
                    disabled={c.out}
                    onClick={() => pick(d)}
                    aria-pressed={!c.out && d === date}
                    title={n ? `${n} appointment${n === 1 ? '' : 's'}` : undefined}
                    className={cn('relative mx-auto grid size-8 place-items-center rounded-full', c.out ? 'text-ink-3' : d === date ? 'bg-[#b5470f] font-semibold text-white' : 'hover:bg-muted')}>
                    {c.n}
                    {n ? <span className={cn('absolute bottom-0.5 size-1 rounded-full', d === date ? 'bg-white' : 'bg-[#e2451a]')} /> : null}
                  </button>
                );
              })}
            </div>
            {cal.status === 'error' ? <p className="mt-2 text-[0.78rem] text-red">Could not load the month’s bookings.</p> : null}
          </section>
          <section className="rise rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <h2 className="flex items-center gap-2 text-[1.1rem] font-semibold">
              <Clock size={16} className="text-brand" /> Time slots · {date}
            </h2>
            <div className="thin-scroll mt-3 max-h-[260px] space-y-1.5 overflow-y-auto">
              {slots.slots.map(s => {
                const free = s.status === 'AVAILABLE';
                const door = (bayId && s.doors.find(x => x.dockDoorId === bayId && x.status === 'AVAILABLE')) || s.doors.find(x => x.status === 'AVAILABLE');
                return (
                  <button
                    key={s.start}
                    disabled={!free || !can('gate.operate')}
                    onClick={() => setBook({slotStart: s.start, dockDoorId: door?.dockDoorId})}
                    className={cn('flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-[0.86rem]', free ? 'border-green/25 bg-green-soft/40 hover:border-green' : 'border-line bg-surface-2 text-ink-2')}>
                    <span className="w-14 font-semibold">{s.time}</span>
                    <span className="min-w-0 flex-1 truncate">{s.label}</span>
                    <span className="text-[0.78rem]">{free ? `${s.freeDoors} free` : 'Booked'}</span>
                  </button>
                );
              })}
              {slots.slots.length === 0 ? <p className="py-4 text-center text-[0.86rem] text-ink-2">The warehouse is closed on this day.</p> : null}
            </div>
          </section>
        </div>

        <section className="rise rounded-[18px] border border-line bg-surface p-4 shadow-card">
          {current ? (
            <>
              <div className="flex items-start gap-2">
                <Truck size={18} className="mt-1 text-[#c2410c]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[1.1rem] font-semibold">{current.vehicleDisplay ?? 'Vehicle not known yet'}</p>
                  <p className="text-[0.76rem] font-semibold tracking-wide text-ink-2">
                    ASN: {dash(current.asnRef)} · Ref: {current.ref}
                  </p>
                </div>
                <Chip tone={APPT_TONE[current.status]} className="!text-[0.74rem]">
                  {current.statusLabel}
                </Chip>
              </div>
              <dl className="mt-3 border-t border-line pt-2">
                {(
                  [
                    ['Vendor', current.vendor?.name ?? current.vendor?.code ?? '—'],
                    ['Arrival', `${current.time} · ${date}`],
                    ['Assigned Dock', `Dock ${current.dock.code}`],
                    ['SKUs', dash(current.skuCount)],
                    ['Units', dash(current.units)],
                    ['Unload time', `${current.unloadMinutes} min`],
                    ['Storage class', dash(current.storageClass)],
                    ['Vendor confirmed', detail.data?.id === current.id ? dt(detail.data.confirmedAt) : '…'],
                  ] as const
                ).map(([k, val]) => (
                  <div key={k} className="flex justify-between gap-3 py-1.5 text-[0.88rem]">
                    <dt className="text-ink-2">{k}</dt>
                    <dd className="text-right font-semibold">{val}</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-3 py-1.5 text-[0.88rem]">
                  <dt className="text-ink-2">Priority</dt>
                  <dd>
                    <Chip tone={PRIORITY_TONE[current.priority]} className="!text-[0.74rem]">
                      {current.priority}
                    </Chip>
                  </dd>
                </div>
              </dl>
              {can('gate.operate') && OPEN.includes(current.status) ? (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {current.status !== 'CONFIRMED' ? (
                    <button disabled={confirmW.busy} onClick={() => confirm(current)} className="h-10 rounded-lg border border-green/40 text-[0.86rem] font-semibold text-[#0f6b4f] hover:bg-green-soft/40 disabled:opacity-50">
                      Confirm
                    </button>
                  ) : null}
                  <button onClick={() => setResched(current)} className="h-10 rounded-lg border border-[#e2451a] text-[0.86rem] font-semibold text-[#b5470f] hover:bg-orange-soft/40 dark:text-orange">
                    Reschedule
                  </button>
                  <button onClick={() => setCancelling(current)} className="h-10 rounded-lg border border-line text-[0.86rem] font-semibold text-red hover:bg-red-soft/40">
                    Cancel
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <p className="py-6 text-center text-ink-2">No appointment selected. Book one from a free slot.</p>
          )}
          <div className="mt-3 rounded-xl border border-[#f6dccb] bg-orange-soft/40 p-3">
            <p className="text-[0.8rem] text-ink-2">Next Step</p>
            <p className="font-semibold">Send to Receiving</p>
            <p className="mt-1 text-[0.84rem] text-ink-2">Move unloaded items to the receiving &amp; QC area.</p>
          </div>
          <Link href="/receiving" className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 bg-[#b5470f] font-semibold text-white hover:brightness-110">
            <ArrowRight size={16} /> Go to Receiving
          </Link>
          <p className="mt-3 rounded-lg border border-line py-2.5 text-center text-[0.88rem]">
            Destination: <b className="text-[#b5470f] dark:text-orange">Receiving &amp; QC</b>
          </p>
        </section>
      </div>

      <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[1.1rem] font-semibold">Dock allocation · {date}</h2>
          <Link href="/receiving" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-4 text-[0.9rem] font-semibold text-white shadow-[0_8px_18px_-10px_#ff5a14] hover:brightness-105">
            Go to Receiving <ArrowRight size={15} />
          </Link>
        </div>
        {list.status === 'error' ? (
          <ApiErrorState className="mt-3" error={list.error} onRetry={list.retry} />
        ) : (
          <>
            <div className="thin-scroll mt-3 overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="bg-surface-2 text-[0.74rem] font-semibold text-ink-2">
                    {['ASN / Ref', 'Vendor', 'Vehicle', 'Load', 'Arrival', 'Dock', 'Status', 'Action'].map(h => (
                      <th key={h} className="px-3 py-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.id} onClick={() => setSelId(r.id)} className={cn('cursor-pointer border-b border-line text-[0.86rem] last:border-0', current?.id === r.id && 'bg-orange-soft/20')}>
                      <td className="px-3 py-3.5">
                        <p className="font-semibold">{dash(r.asnRef)}</p>
                        <p className="text-[0.78rem] text-ink-3">{r.ref}</p>
                      </td>
                      <td className="px-3 py-3.5">{r.vendor?.name ?? r.vendor?.code ?? '—'}</td>
                      <td className="px-3 py-3.5 font-mono text-[0.82rem]">{dash(r.vehicleDisplay)}</td>
                      <td className="px-3 py-3.5">
                        {r.units === null ? '—' : `${r.units} units`}
                        <p className="text-[0.78rem] text-ink-3">{r.skuCount === null ? '' : `${r.skuCount} SKUs`}</p>
                      </td>
                      <td className="px-3 py-3.5">{r.time}</td>
                      <td className="px-3 py-3.5">{r.dock.code}</td>
                      <td className="px-3 py-3.5">
                        <Chip tone={APPT_TONE[r.status]} className="!text-[0.76rem]">
                          {r.statusLabel}
                        </Chip>
                      </td>
                      <td className="px-3 py-3.5">
                        {r.action === 'RESCHEDULE' && can('gate.operate') ? (
                          <button onClick={e => (e.stopPropagation(), setResched(r))} className="inline-flex h-8 items-center rounded-md border border-[#e2451a] bg-surface px-3 text-[0.8rem] font-semibold text-[#b5470f] shadow-card">
                            Reschedule
                          </button>
                        ) : (
                          <button onClick={e => (e.stopPropagation(), setSelId(r.id))} aria-label={`View ${r.ref}`} className="inline-flex h-8 items-center rounded-md border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand hover:text-brand">
                            View
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && list.data ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-ink-2">
                        No dock appointments on this day.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <Pager meta={list.data?.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} loading={list.status === 'loading'} rowsShown={rows.length} />
          </>
        )}
      </section>

      {book ? <BookModal warehouseId={wid} date={date} bays={bays} slots={slots} preset={book} onClose={() => setBook(null)} onDone={id => (setBook(null), setSelId(id), reload())} /> : null}
      {resched ? <RescheduleModal warehouseId={wid} appt={resched} bays={bays} onClose={() => setResched(null)} onDone={() => (setResched(null), reload())} /> : null}
      {cancelling ? <CancelModal warehouseId={wid} appt={cancelling} onClose={() => setCancelling(null)} onDone={() => (setCancelling(null), reload())} /> : null}
    </div>
  );
}

/** Free slots of one door (start ISO + label). */
function freeSlots(slots: ApptSlots | null | undefined, doorId: string) {
  return (slots?.slots ?? []).filter(s => s.doors.some(d => d.dockDoorId === doorId && d.status === 'AVAILABLE'));
}

function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

/** W5.11a Book a dock appointment: vendor + ASN or PO, dock door and a free slot. */
function BookModal({warehouseId, date, bays, slots, preset, onClose, onDone}: {warehouseId: string; date: string; bays: Bay[]; slots: ApptSlots; preset: {slotStart?: string; dockDoorId?: string}; onClose: () => void; onDone: (id: string) => void}) {
  const w = useWrite();
  const [mode, setMode] = useState<'ASN' | 'PO'>('ASN');
  const [tab, setTab] = useState<'EXPECTED' | 'VERIFIED'>('VERIFIED');
  const [term, setTerm] = useState('');
  const qd = useDebounced(term.trim());
  const [asn, setAsn] = useState<AsnOption | null>(null);
  const [po, setPo] = useState<PoOption | null>(null);
  const [door, setDoor] = useState(preset.dockDoorId ?? bays[0]?.id ?? '');
  const [slot, setSlot] = useState(preset.slotStart ?? '');
  const [unload, setUnload] = useState('');
  const [loadQty, setLoadQty] = useState('');
  const [storage, setStorage] = useState<StorageClass | ''>('');
  const [priority, setPriority] = useState<Priority>('NORMAL');

  const asns = useLoad(async sig => (mode === 'ASN' ? (await repo.asns({warehouseId, tab, q: qd || undefined, limit: 20}, {signal: sig})).items : []), [mode, tab, qd, warehouseId]);
  const pos = useLoad(async sig => (mode === 'PO' ? repo.purchaseOrders({warehouseId, q: qd || undefined, limit: 20}, {signal: sig}) : []), [mode, qd, warehouseId]);
  const free = freeSlots(slots, door);
  const slotOk = free.some(s => s.start === slot);
  const vendorId = mode === 'ASN' ? asn?.vendor.id : (po?.vendor?.id ?? undefined);
  const ready = !!vendorId && !!door && slotOk && (mode === 'ASN' ? !!asn : !!po);

  const go = () =>
    vendorId &&
    w
      .run(
        key =>
          repo.book(
            {
              warehouseId,
              vendorId,
              asnId: mode === 'ASN' ? asn?.id : null,
              restockRequestId: mode === 'ASN' ? asn?.restockRequestId : po?.id,
              slotStart: slot,
              dockDoorId: door,
              loadQty: loadQty ? Number(loadQty) : null,
              unloadMinutes: unload ? Number(unload) : null,
              storageClass: storage || null,
              priority,
            },
            key,
          ),
        {success: 'Dock appointment booked'},
      )
      .then(r => r && onDone(r.id));

  const opt = (on: boolean) => cn('w-full rounded-lg border px-3 py-2 text-left text-[0.88rem]', on ? 'border-brand bg-orange-soft/40' : 'border-line hover:border-line-strong');
  return (
    <FieldModal open title="Book dock appointment" sub={`${date} · the booked window is one slot (${slots.slotMinutes} min)`} primary="Book appointment" onPrimary={go} onClose={onClose} busy={w.busy} disabled={!ready} error={Object.values(w.fieldErrors)[0]}>
      <FlowField label="Link to" required>
        <div className="flex gap-2">
          {(['ASN', 'PO'] as const).map(m => (
            <button key={m} onClick={() => (setMode(m), setAsn(null), setPo(null))} className={cn('h-10 flex-1 rounded-lg border font-semibold', mode === m ? 'border-brand bg-orange-soft/40 text-[#b5470f]' : 'border-line')}>
              {m === 'ASN' ? 'Vendor ASN' : 'Purchase order'}
            </button>
          ))}
        </div>
      </FlowField>
      <div className="flex gap-2">
        <input value={term} onChange={e => setTerm(e.target.value)} placeholder={mode === 'ASN' ? 'Search ASN, vendor or PO…' : 'Search PO number…'} aria-label="Search" className={cn(fieldCls, 'flex-1')} />
        {mode === 'ASN' ? (
          <select value={tab} onChange={e => setTab(e.target.value as 'EXPECTED' | 'VERIFIED')} className={cn(sel, 'h-11 w-40')} aria-label="ASN state">
            <option value="VERIFIED">Verified</option>
            <option value="EXPECTED">Expected</option>
          </select>
        ) : null}
      </div>
      <div className="thin-scroll max-h-52 space-y-1.5 overflow-y-auto">
        {mode === 'ASN'
          ? (asns.data ?? []).map(a => (
              <button key={a.id} onClick={() => setAsn(a)} className={opt(asn?.id === a.id)}>
                <span className="font-semibold">{a.asnRef}</span> · {a.vendor.name ?? '—'} · PO {dash(a.poRef)}
                <span className="block text-[0.78rem] text-ink-3">
                  {a.expectedUnits} units · ETA {a.arrivalWindow} · {a.statusLabel}
                  {a.dockBookingId ? ' · already has a dock booking' : ''}
                </span>
              </button>
            ))
          : (pos.data ?? []).map(p => (
              <button key={p.id} onClick={() => setPo(p)} disabled={!p.vendor} className={cn(opt(po?.id === p.id), !p.vendor && 'opacity-50')}>
                <span className="font-semibold">{p.poNo ?? p.requestNo}</span> · {p.vendor?.name ?? 'No vendor on this PO'}
                <span className="block text-[0.78rem] text-ink-3">
                  {p.remainingQty} units open · required by {p.requiredBy}
                </span>
              </button>
            ))}
        {(mode === 'ASN' ? asns : pos).status === 'loading' ? <p className="py-2 text-center text-[0.84rem] text-ink-3">Loading…</p> : null}
        {(mode === 'ASN' ? asns : pos).status === 'error' ? <ApiErrorState error={(mode === 'ASN' ? asns : pos).error} onRetry={(mode === 'ASN' ? asns : pos).retry} /> : null}
        {(mode === 'ASN' ? asns.data : pos.data)?.length === 0 ? <p className="py-2 text-center text-[0.84rem] text-ink-3">Nothing found.</p> : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Dock door" required>
          <select value={door} onChange={e => setDoor(e.target.value)} className={cn(sel, 'h-11')}>
            {bays.map(b => (
              <option key={b.id} value={b.id}>
                {b.code} · {b.statusLabel}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Slot" required>
          <select value={slotOk ? slot : ''} onChange={e => setSlot(e.target.value)} className={cn(sel, 'h-11')}>
            <option value="">{free.length ? 'Choose a free slot' : 'No free slot on this door'}</option>
            {free.map(s => (
              <option key={s.start} value={s.start}>
                {s.time}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Unload time (min)">
          <input type="number" min={5} max={720} value={unload} onChange={e => setUnload(e.target.value)} className={fieldCls} />
        </FlowField>
        <FlowField label="Load quantity">
          <input type="number" min={1} value={loadQty} onChange={e => setLoadQty(e.target.value)} className={fieldCls} />
        </FlowField>
        <FlowField label="Storage class">
          <select value={storage} onChange={e => setStorage(e.target.value as StorageClass | '')} className={cn(sel, 'h-11')}>
            <option value="">—</option>
            {STORAGE_CLASSES.map(s => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Priority">
          <select value={priority} onChange={e => setPriority(e.target.value as Priority)} className={cn(sel, 'h-11')}>
            {PRIORITIES.map(p => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </FlowField>
      </div>
    </FieldModal>
  );
}

function RescheduleModal({warehouseId, appt, bays, onClose, onDone}: {warehouseId: string; appt: ApptRow; bays: Bay[]; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [day, setDay] = useState(isoDay(new Date(appt.plannedStart)));
  const [door, setDoor] = useState(appt.dock.id);
  const [slot, setSlot] = useState('');
  const slots = useLoad(async sig => (day ? repo.apptSlots(warehouseId, day, {signal: sig}) : null), [warehouseId, day]);
  const free = freeSlots(slots.data, door);
  const ok = free.some(s => s.start === slot);
  const go = () => w.run(key => repo.reschedule(appt.id, {warehouseId, slotStart: slot, dockDoorId: door}, key), {success: 'Appointment rescheduled'}).then(r => r && onDone());
  return (
    <FieldModal open title="Reschedule appointment" sub={`${appt.ref} · now ${appt.time} at dock ${appt.dock.code}`} primary="Reschedule" onPrimary={go} onClose={onClose} busy={w.busy} disabled={!ok} error={Object.values(w.fieldErrors)[0]}>
      <FlowField label="Date" required>
        <input type="date" value={day} onChange={e => (setDay(e.target.value), setSlot(''))} className={fieldCls} />
      </FlowField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Dock door" required>
          <select value={door} onChange={e => (setDoor(e.target.value), setSlot(''))} className={cn(sel, 'h-11')}>
            {bays.map(b => (
              <option key={b.id} value={b.id}>
                {b.code}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Slot" required>
          <select value={ok ? slot : ''} onChange={e => setSlot(e.target.value)} className={cn(sel, 'h-11')} disabled={slots.status === 'loading'}>
            <option value="">{slots.status === 'loading' ? 'Loading…' : free.length ? 'Choose a free slot' : 'No free slot'}</option>
            {free.map(s => (
              <option key={s.start} value={s.start}>
                {s.time}
              </option>
            ))}
          </select>
        </FlowField>
      </div>
      {slots.status === 'error' ? <ApiErrorState error={slots.error} onRetry={slots.retry} /> : null}
    </FieldModal>
  );
}

function CancelModal({warehouseId, appt, onClose, onDone}: {warehouseId: string; appt: ApptRow; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [reason, setReason] = useState('');
  const go = () => w.run(key => repo.cancel(appt.id, warehouseId, reason.trim(), key), {success: 'Appointment cancelled'}).then(r => r && onDone());
  return (
    <FieldModal open tone="red" title="Cancel appointment" sub={`${appt.ref} · ${appt.time} at dock ${appt.dock.code}`} primary="Cancel appointment" onPrimary={go} onClose={onClose} busy={w.busy} disabled={reason.trim().length < 5} error={w.fieldErrors.reason ?? Object.values(w.fieldErrors)[0]}>
      <FlowField label="Reason" required>
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} placeholder="At least 5 characters" className={cn(fieldCls, 'py-2')} />
      </FlowField>
    </FieldModal>
  );
}
