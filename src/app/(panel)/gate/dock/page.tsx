'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {CellPill, GateHeader, GateTabs, MiniPager, Panel, SampleFooter, StatTile} from '@/components/inbound/InboundParts';
import {Badge, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {DockAppointment, DockStatus} from '@/mocks/inbound.mock';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const PAGE = 3;
const TONE: Record<DockStatus, 'green' | 'blue' | 'amber'> = {Confirmed: 'green', Expected: 'blue', Delayed: 'amber'};
const ampm = (t: string) => {
  const [h = 0, m = 0] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

type Booking = {vendor: string; ref: string; time: string; dock: string};

/** Figma W5.11 "Dock Appointment Scheduling". */
export default function DockSchedulingPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.dock);
  const [page, setPage] = useState(1);
  const [book, setBook] = useState<Booking | null>(null);
  const [view, setView] = useState<DockAppointment | null>(null);
  const [move, setMove] = useState<{apt: DockAppointment; time: string; dock: string} | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const d = res.data;
  const appts = useMemo(() => d?.appointments ?? [], [d]);

  useEffect(() => setError(''), [book, move]);
  const freeDocks = (time: string, except?: string) => (d?.docks ?? []).filter(k => !appts.some(a => a.time === time && a.dock === k.id && a.id !== except));

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const capacity = d.times.length * d.docks.length;
  const confirmed = appts.filter(a => a.status === 'Confirmed').length;
  const booked = appts.filter(a => a.status !== 'Delayed').length;
  const delayed = appts.filter(a => a.status === 'Delayed').length;
  const pages = Math.max(1, Math.ceil(appts.length / PAGE));
  const shown = appts.slice((page - 1) * PAGE, page * PAGE);

  const openBooking = (time?: string) => {
    const t = time && freeDocks(time).length ? time : d.times.find(x => freeDocks(x).length);
    if (!t) return toast.info('No free slots today', 'Every dock is booked for all slots.');
    const v = d.bookable[0]!;
    setBook({vendor: v.vendor, ref: v.refs[0]!, time: t, dock: freeDocks(t)[0]!.id});
  };
  const run = async (fn: () => Promise<DockAppointment>, ok: string, done: () => void) => {
    setBusy(true);
    setError('');
    try {
      const a = await fn();
      toast.success(ok, `${a.vendor} · ${a.time} · ${a.dock}`);
      res.retry();
      done();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const bayStatus = (id: string): {label: string; tone: 'green' | 'amber' | 'blue'} => {
    const at = appts.filter(a => a.dock === id);
    if (at.some(a => a.status === 'Confirmed')) return {label: 'Confirmed', tone: 'blue'};
    if (at.length) return {label: 'Booked', tone: 'amber'};
    return {label: 'Available', tone: 'green'};
  };

  return (
    <div className="rise space-y-5">
      <GateHeader code="W5.11" title="Dock Appointment Scheduling" subtitle="Schedule vendor arrival windows and assign an available inbound dock." />
      <GateTabs />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label="Today slots" value={capacity} hint={`${confirmed} confirmed`} />
        <StatTile label="Booked" value={booked} hint="Vendor appointments" tone="green" />
        <StatTile label="Available" value={capacity - appts.length} hint="Open slot capacity" tone="green" />
        <StatTile label="Delayed" value={delayed} hint="Needs attention" tone="amber" />
      </div>

      <Panel>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[1.3rem] font-semibold tracking-tight">{d.date}</h2>
          <button onClick={() => openBooking()} className="h-11 rounded-lg bg-brand px-7 font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] hover:brightness-105">
            Book appointment
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {d.times.map(t => {
            const at = appts.filter(a => a.time === t);
            const full = !freeDocks(t).length;
            return (
              <button key={t} onClick={() => openBooking(t)} disabled={full} title={full ? 'All docks booked' : `Book ${t}`} className="rounded-xl bg-surface-2 p-3 text-left transition hover:bg-muted disabled:cursor-not-allowed">
                <span className="block text-[1.1rem] font-semibold">{t}</span>
                <Badge tone={at.length ? 'amber' : 'green'} className="mt-2">
                  {at.length ? 'Booked' : 'Available'}
                </Badge>
                <span className="mt-2 block truncate text-[0.88rem] text-ink-2">{at.length ? at.map(a => a.dock).join(', ') : 'Inbound dock'}</span>
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-4 text-[1.2rem] font-semibold">Booked vendor appointments</h2>
        {appts.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[820px] border-separate border-spacing-y-2 text-left">
              <thead>
                <tr className="text-[0.78rem] font-semibold text-ink-2 uppercase [&>th]:bg-blue-soft/80 [&>th]:px-2 [&>th]:py-3 [&>th:first-child]:rounded-l-lg [&>th:last-child]:rounded-r-lg">
                  <th>Time</th>
                  <th>Vendor</th>
                  <th>PO / ASN</th>
                  <th>Dock</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a, i) => (
                  <tr key={a.id} className={cn('[&>td]:border-y [&>td]:border-line [&>td]:px-2 [&>td]:py-2 [&>td:first-child]:rounded-l-lg [&>td:first-child]:border-l [&>td:last-child]:rounded-r-lg [&>td:last-child]:border-r', i % 2 ? '[&>td]:bg-surface-2/60' : '')}>
                    <td>
                      <CellPill>{a.time}</CellPill>
                    </td>
                    <td>
                      <CellPill>{a.vendor}</CellPill>
                    </td>
                    <td>
                      <CellPill>
                        {a.po} / {a.asn}
                      </CellPill>
                    </td>
                    <td>
                      <CellPill>{a.dock}</CellPill>
                    </td>
                    <td>
                      <Badge tone={TONE[a.status]}>{a.status}</Badge>
                    </td>
                    <td>
                      <button
                        onClick={() => (a.status === 'Delayed' ? setMove({apt: a, time: a.time, dock: a.dock}) : setView(a))}
                        className="inline-flex h-10 min-w-[120px] items-center justify-center rounded-[10px] bg-surface-2 px-4 text-[0.92rem] font-semibold transition hover:bg-muted">
                        {a.status === 'Delayed' ? 'Reschedule' : 'View'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-10 text-center text-ink-2">No vendor appointments booked yet. Use Book appointment to reserve a dock.</p>
        )}
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[0.86rem] text-ink-2">Showing {shown.length} records</p>
          <MiniPager page={page} pages={pages} onPage={setPage} />
        </div>
      </Panel>

      <Panel className="grid gap-4 sm:grid-cols-3">
        {d.docks.map(k => {
          const s = bayStatus(k.id);
          return (
            <div key={k.id}>
              <p className="text-[1.15rem] font-semibold">{k.id}</p>
              <Badge tone={s.tone} className="mt-2">
                {s.label}
              </Badge>
              <p className="mt-2 text-[0.92rem] text-ink-2">{k.purpose}</p>
            </div>
          );
        })}
      </Panel>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Link href="/gate/asn" className="inline-flex h-11 items-center px-4 font-semibold hover:text-brand">
          Vendor ASN
        </Link>
        <Link href="/gate?create=1" className="inline-flex h-11 items-center rounded-lg bg-brand px-5 font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] hover:brightness-105">
          Create shipment
        </Link>
      </div>
      <SampleFooter />

      <FieldModal
        open={!!book}
        title="Book dock appointment"
        sub="Select an available time slot and dock door."
        primary="Confirm booking"
        busy={busy}
        error={error}
        onClose={() => setBook(null)}
        onPrimary={() => book && run(() => inboundRepository.bookDock(book), 'Dock booked', () => setBook(null))}>
        {book ? (
          <>
            <FlowField label="Vendor" required>
              <select
                value={book.vendor}
                onChange={e => setBook({...book, vendor: e.target.value, ref: d.bookable.find(v => v.vendor === e.target.value)?.refs[0] ?? ''})}
                aria-label="Vendor"
                className={fieldCls}>
                {d.bookable.map(v => (
                  <option key={v.vendor}>{v.vendor}</option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Purchase order / ASN" required>
              <select value={book.ref} onChange={e => setBook({...book, ref: e.target.value})} aria-label="Purchase order / ASN" className={fieldCls}>
                {(d.bookable.find(v => v.vendor === book.vendor)?.refs ?? []).map(r => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Arrival slot" required>
              <select value={book.time} onChange={e => setBook({...book, time: e.target.value, dock: freeDocks(e.target.value)[0]?.id ?? ''})} aria-label="Arrival slot" className={fieldCls}>
                {d.times
                  .filter(t => freeDocks(t).length)
                  .map(t => (
                    <option key={t} value={t}>
                      {d.day} · {ampm(t)}
                    </option>
                  ))}
              </select>
            </FlowField>
            <FlowField label="Dock door" required>
              <select value={book.dock} onChange={e => setBook({...book, dock: e.target.value})} aria-label="Dock door" className={fieldCls}>
                {freeDocks(book.time).map(k => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={!!view}
        title="Dock appointment"
        sub={view ? `${view.id} · ${view.status}` : ''}
        primary="Create shipment"
        onClose={() => setView(null)}
        onPrimary={() => router.push('/gate?create=1')}>
        {view ? (
          <>
            <FlowField label="Vendor">{view.vendor}</FlowField>
            <FlowField label="Purchase order / ASN">{`${view.po} / ${view.asn}`}</FlowField>
            <FlowField label="Arrival slot">{`${d.day} · ${ampm(view.time)}`}</FlowField>
            <FlowField label="Dock door">{d.docks.find(k => k.id === view.dock)?.label ?? view.dock}</FlowField>
          </>
        ) : null}
      </FieldModal>

      <FieldModal
        open={!!move}
        title="Reschedule appointment"
        sub={move ? `${move.apt.vendor} is delayed. Pick a new slot and dock.` : ''}
        primary="Reschedule"
        busy={busy}
        error={error}
        onClose={() => setMove(null)}
        onPrimary={() => move && run(() => inboundRepository.rescheduleDock(move.apt.id, move.time, move.dock), 'Appointment rescheduled', () => setMove(null))}>
        {move ? (
          <>
            <FlowField label="Purchase order / ASN">{`${move.apt.po} / ${move.apt.asn}`}</FlowField>
            <FlowField label="Arrival slot" required>
              <select value={move.time} onChange={e => setMove({...move, time: e.target.value, dock: freeDocks(e.target.value, move.apt.id)[0]?.id ?? ''})} aria-label="Arrival slot" className={fieldCls}>
                {d.times
                  .filter(t => freeDocks(t, move.apt.id).length)
                  .map(t => (
                    <option key={t} value={t}>
                      {d.day} · {ampm(t)}
                    </option>
                  ))}
              </select>
            </FlowField>
            <FlowField label="Dock door" required>
              <select value={move.dock} onChange={e => setMove({...move, dock: e.target.value})} aria-label="Dock door" className={fieldCls}>
                {freeDocks(move.time, move.apt.id).map(k => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </FlowField>
          </>
        ) : null}
      </FieldModal>
    </div>
  );
}
