'use client';
import {useState} from 'react';
import {CalendarPlus, Pencil, Trash2} from 'lucide-react';
import {orangeBtn, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {Field, FieldErr, fieldCls, ghostBtn, humanize, KpiTile, NeedWarehouse, Sel, TCard, TeamHero, TeamTabs, TModal, TTable, TTd, useQueryFlag} from '@/components/team/TeamKit';
import {ApiErrorState, ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {teamRepository as repo, type CutoffType, type DayHours, type Holiday, type Shift, type WarehouseCalendar} from '@/repositories/team.repository';
import {useCan} from '@/store/shell';

const DAY = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CUTOFF_LABEL: Record<CutoffType, string> = {SAME_DAY_STANDARD: 'Same-day standard', SAME_DAY_COLD: 'Same-day cold chain', NEXT_DAY: 'Next-day dispatch'};

type Ctx = {warehouseId: string; cal: WarehouseCalendar; reload: () => void};

function ShiftForm({ctx, shift, onClose}: {ctx: Ctx; shift?: Shift; onClose: () => void}) {
  const w = useWrite();
  const fe = (k: string) => w.fieldErrors[`body.${k}`];
  const [v, setV] = useState({
    name: shift?.name ?? '',
    startsAt: shift?.startsAt ?? '06:00',
    endsAt: shift?.endsAt ?? '14:00',
    overnight: shift?.overnight ?? false,
    breakStartsAt: shift?.breakStartsAt ?? '',
    breakEndsAt: shift?.breakEndsAt ?? '',
    isoDays: shift?.isoDays ?? [1, 2, 3, 4, 5, 6],
    teamName: shift?.teamName ?? '',
    status: (shift?.status as 'ACTIVE' | 'INACTIVE') ?? 'ACTIVE',
  });
  const save = async () => {
    const body = {name: v.name.trim(), startsAt: v.startsAt, endsAt: v.endsAt, overnight: v.overnight, breakStartsAt: v.breakStartsAt || null, breakEndsAt: v.breakEndsAt || null, isoDays: [...v.isoDays].sort(), teamName: v.teamName.trim() || null, status: v.status};
    const r = shift
      ? await w.run(k => repo.updateShift(ctx.warehouseId, shift.id, {...body, expectedVersion: shift.version}, {idempotencyKey: k}), {success: 'Shift saved', reload: ctx.reload})
      : await w.run(k => repo.createShift(ctx.warehouseId, body, {idempotencyKey: k}), {success: 'Shift added', reload: ctx.reload});
    if (r) {
      ctx.reload();
      onClose();
    }
  };
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name *">
          <input value={v.name} onChange={e => setV({...v, name: e.target.value})} maxLength={60} className={fieldCls} />
          <FieldErr msg={fe('name')} />
        </Field>
        <Field label="Team name">
          <input value={v.teamName} onChange={e => setV({...v, teamName: e.target.value})} maxLength={60} className={fieldCls} />
        </Field>
        <Field label="Starts *">
          <input type="time" value={v.startsAt} onChange={e => setV({...v, startsAt: e.target.value})} className={fieldCls} />
          <FieldErr msg={fe('startsAt')} />
        </Field>
        <Field label="Ends *">
          <input type="time" value={v.endsAt} onChange={e => setV({...v, endsAt: e.target.value})} className={fieldCls} />
          <FieldErr msg={fe('endsAt')} />
        </Field>
        <Field label="Break starts">
          <input type="time" value={v.breakStartsAt} onChange={e => setV({...v, breakStartsAt: e.target.value})} className={fieldCls} />
          <FieldErr msg={fe('breakStartsAt')} />
        </Field>
        <Field label="Break ends">
          <input type="time" value={v.breakEndsAt} onChange={e => setV({...v, breakEndsAt: e.target.value})} className={fieldCls} />
          <FieldErr msg={fe('breakEndsAt')} />
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7].map(d => {
          const on = v.isoDays.includes(d);
          return (
            <button key={d} type="button" aria-pressed={on} onClick={() => setV({...v, isoDays: on ? v.isoDays.filter(x => x !== d) : [...v.isoDays, d]})} className={cn('size-10 rounded-lg border text-[0.78rem] font-semibold', on ? 'border-brand bg-orange-soft text-brand' : 'border-line text-ink-2')}>
              {DAY[d]}
            </button>
          );
        })}
        <label className="ml-3 flex items-center gap-1.5 text-[0.8rem]">
          <input type="checkbox" checked={v.overnight} onChange={e => setV({...v, overnight: e.target.checked})} /> Ends next day
        </label>
        {shift ? (
          <label className="ml-3 flex items-center gap-1.5 text-[0.8rem]">
            <input type="checkbox" checked={v.status === 'ACTIVE'} onChange={e => setV({...v, status: e.target.checked ? 'ACTIVE' : 'INACTIVE'})} /> Active
          </label>
        ) : null}
      </div>
      <FieldErr msg={fe('isoDays')} />
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={w.busy || !v.name.trim() || !v.isoDays.length} onClick={save} className={orangeBtn}>
          {w.busy ? 'Saving…' : shift ? 'Save shift' : 'Add shift'}
        </button>
      </div>
    </div>
  );
}

function DeleteShift({ctx, shift}: {ctx: Ctx; shift: Shift}) {
  const w = useWrite();
  return (
    <button
      type="button"
      aria-label={`Delete ${shift.name}`}
      disabled={w.busy}
      onClick={async () => {
        if (!window.confirm(`Delete the ${shift.name} shift?`)) return;
        const r = await w.run(
          async k => {
            await repo.deleteShift(ctx.warehouseId, shift.id, {idempotencyKey: k});
            return true;
          },
          {success: 'Shift deleted', reload: ctx.reload},
        );
        if (r) ctx.reload();
      }}
      className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
      <Trash2 size={14} />
    </button>
  );
}

function HoursEditor({ctx, onClose}: {ctx: Ctx; onClose: () => void}) {
  const w = useWrite();
  const [days, setDays] = useState<DayHours[]>(ctx.cal.operatingHours.map(d => ({...d})));
  const [cut, setCut] = useState(ctx.cal.cutoffs.map(c => ({...c})));
  const set = (i: number, p: Partial<DayHours>) => setDays(ds => ds.map((d, j) => (j === i ? {...d, ...p} : d)));
  return (
    <div className="space-y-5">
      <TTable head={['Day', 'Open', 'Opens', 'Closes']} minW={420}>
        {days.map((d, i) => (
          <tr key={d.isoDay}>
            <TTd className="font-semibold">{DAY[d.isoDay]}</TTd>
            <TTd>
              <input type="checkbox" checked={d.isOpen} onChange={e => set(i, {isOpen: e.target.checked, ...(e.target.checked ? {} : {opensAt: null, closesAt: null})})} aria-label={`${DAY[d.isoDay]} open`} />
            </TTd>
            <TTd>
              <input type="time" disabled={!d.isOpen} value={d.opensAt ?? ''} onChange={e => set(i, {opensAt: e.target.value || null})} className={cn(fieldCls, 'h-9 w-32')} />
            </TTd>
            <TTd>
              <input type="time" disabled={!d.isOpen} value={d.closesAt ?? ''} onChange={e => set(i, {closesAt: e.target.value || null})} className={cn(fieldCls, 'h-9 w-32')} />
            </TTd>
          </tr>
        ))}
      </TTable>
      <FieldErr msg={w.fieldErrors['body.days']} />
      <div className="flex justify-end">
        <button
          type="button"
          disabled={w.busy}
          onClick={async () => {
            const r = await w.run(k => repo.setHours(ctx.warehouseId, days, {idempotencyKey: k}), {success: 'Working hours saved', reload: ctx.reload});
            if (r) ctx.reload();
          }}
          className={orangeBtn}>
          {w.busy ? 'Saving…' : 'Save hours'}
        </button>
      </div>
      <div className="border-t border-line pt-4">
        <p className="mb-2 text-[0.84rem] font-bold">Order cut-off times</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {cut.map((c, i) => (
            <Field key={c.type} label={CUTOFF_LABEL[c.type]}>
              <input type="time" value={c.cutoffTime ?? ''} onChange={e => setCut(cs => cs.map((x, j) => (j === i ? {...x, cutoffTime: e.target.value || null} : x)))} className={fieldCls} />
            </Field>
          ))}
        </div>
        <p className="mt-1 text-[0.7rem] text-ink-3">Clear a time to remove that cut-off.</p>
        <div className="mt-3 flex justify-between">
          <button type="button" onClick={onClose} className={ghostBtn}>
            Close
          </button>
          <CutoffSave ctx={ctx} cut={cut} />
        </div>
      </div>
    </div>
  );
}
function CutoffSave({ctx, cut}: {ctx: Ctx; cut: WarehouseCalendar['cutoffs']}) {
  const w = useWrite();
  return (
    <button
      type="button"
      disabled={w.busy}
      onClick={async () => {
        const r = await w.run(k => repo.setCutoffs(ctx.warehouseId, cut, {idempotencyKey: k}), {success: 'Cut-offs saved', reload: ctx.reload});
        if (r) ctx.reload();
      }}
      className={orangeBtn}>
      {w.busy ? 'Saving…' : 'Save cut-offs'}
    </button>
  );
}

function HolidayForm({ctx, h, onClose}: {ctx: Ctx; h?: Holiday; onClose: () => void}) {
  const w = useWrite();
  const fe = (k: string) => w.fieldErrors[`body.${k}`];
  const [v, setV] = useState({date: h?.date ?? '', name: h?.name ?? '', reason: h?.reason ?? '', mode: h?.mode ?? ('CLOSED' as Holiday['mode']), limitedFrom: h?.limitedFrom ?? '', limitedTo: h?.limitedTo ?? ''});
  const save = async () => {
    const body = {date: v.date, name: v.name.trim(), reason: v.reason.trim() || null, mode: v.mode, limitedFrom: v.mode === 'LIMITED' ? v.limitedFrom || null : null, limitedTo: v.mode === 'LIMITED' ? v.limitedTo || null : null};
    const r = h ? await w.run(k => repo.updateHoliday(ctx.warehouseId, h.id, body, {idempotencyKey: k}), {success: 'Holiday saved', reload: ctx.reload}) : await w.run(k => repo.createHoliday(ctx.warehouseId, body, {idempotencyKey: k}), {success: 'Holiday added', reload: ctx.reload});
    if (r) {
      ctx.reload();
      onClose();
    }
  };
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date *">
          <input type="date" value={v.date} onChange={e => setV({...v, date: e.target.value})} className={fieldCls} />
          <FieldErr msg={fe('date')} />
        </Field>
        <Field label="Name *">
          <input value={v.name} onChange={e => setV({...v, name: e.target.value})} maxLength={80} className={fieldCls} />
          <FieldErr msg={fe('name')} />
        </Field>
        <Field label="Mode">
          <Sel
            label="Mode"
            value={v.mode}
            options={[
              {v: 'CLOSED', l: 'Closed'},
              {v: 'LIMITED', l: 'Limited hours'},
            ]}
            onChange={m => setV({...v, mode: m as Holiday['mode']})}
          />
        </Field>
        <Field label="Reason">
          <input value={v.reason} onChange={e => setV({...v, reason: e.target.value})} maxLength={200} className={fieldCls} />
        </Field>
        {v.mode === 'LIMITED' ? (
          <>
            <Field label="Works from">
              <input type="time" value={v.limitedFrom} onChange={e => setV({...v, limitedFrom: e.target.value})} className={fieldCls} />
              <FieldErr msg={fe('limitedFrom')} />
            </Field>
            <Field label="Works until">
              <input type="time" value={v.limitedTo} onChange={e => setV({...v, limitedTo: e.target.value})} className={fieldCls} />
              <FieldErr msg={fe('limitedTo')} />
            </Field>
          </>
        ) : null}
      </div>
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={w.busy || !v.date || !v.name.trim()} onClick={save} className={orangeBtn}>
          {w.busy ? 'Saving…' : h ? 'Save holiday' : 'Add holiday'}
        </button>
      </div>
    </div>
  );
}

function DeleteHoliday({ctx, h}: {ctx: Ctx; h: Holiday}) {
  const w = useWrite();
  return (
    <button
      type="button"
      aria-label={`Delete ${h.name}`}
      disabled={w.busy}
      onClick={async () => {
        if (!window.confirm(`Delete ${h.name} (${h.date})?`)) return;
        const r = await w.run(
          async k => {
            await repo.deleteHoliday(ctx.warehouseId, h.id, {idempotencyKey: k});
            return true;
          },
          {success: 'Holiday deleted', reload: ctx.reload},
        );
        if (r) ctx.reload();
      }}
      className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
      <Trash2 size={14} />
    </button>
  );
}

type Dlg = {k: 'shift'; s?: Shift} | {k: 'hours'} | {k: 'holiday'; h?: Holiday} | null;

function Body({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const conf = can('warehouse.configure');
  const [dlg, setDlg] = useState<Dlg>(null);
  useQueryFlag('add', () => conf && setDlg({k: 'shift'}));
  const res = useLoad(sig => repo.calendar(warehouseId, {signal: sig}), [warehouseId]);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const cal = res.data;
  const ctx: Ctx = {warehouseId, cal, reload: res.retry};
  const today = cal.today;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Today" value={today.isOpen ? `${today.opensAt ?? '—'}–${today.closesAt ?? '—'}` : 'Closed'} hint={today.holiday ? `${today.holiday.name} (${humanize(today.holiday.mode)})` : DAY[today.isoDay]} />
        <KpiTile label="Shifts working today" value={today.activeShifts} hint={today.shiftNames.join(', ') || '—'} />
        <KpiTile label="Shifts set up" value={cal.shifts.length} />
        <KpiTile label="Upcoming holidays" value={cal.upcomingHolidays.count} hint={cal.upcomingHolidays.next ? `${cal.upcomingHolidays.next.name} · ${cal.upcomingHolidays.next.date}` : '—'} />
      </div>

      <TCard
        title="Shifts"
        action={
          conf ? (
            <button type="button" onClick={() => setDlg({k: 'shift'})} className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
              <CalendarPlus size={14} /> Add shift
            </button>
          ) : null
        }>
        <TTable head={['Shift', 'Hours', 'Break', 'Days', 'Team', 'Status', '']} minW={760}>
          {cal.shifts.map(s => (
            <tr key={s.id}>
              <TTd className="font-semibold">{s.name}</TTd>
              <TTd>
                {s.startsAt}–{s.endsAt}
                {s.overnight ? ' (+1)' : ''}
              </TTd>
              <TTd>{s.breakStartsAt ? `${s.breakStartsAt}–${s.breakEndsAt}` : '—'}</TTd>
              <TTd>{s.isoDays.map(d => DAY[d]).join(' ')}</TTd>
              <TTd>{s.teamName ?? '—'}</TTd>
              <TTd>
                <Tag tone={s.status === 'ACTIVE' ? 'green' : 'grey'}>{humanize(s.status)}</Tag>
              </TTd>
              <TTd>
                {conf ? (
                  <div className="flex gap-1">
                    <button type="button" aria-label={`Edit ${s.name}`} onClick={() => setDlg({k: 'shift', s})} className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-brand">
                      <Pencil size={14} />
                    </button>
                    <DeleteShift ctx={ctx} shift={s} />
                  </div>
                ) : null}
              </TTd>
            </tr>
          ))}
          {!cal.shifts.length ? (
            <tr>
              <td colSpan={7} className="py-8 text-center text-ink-3">
                No shifts yet.
              </td>
            </tr>
          ) : null}
        </TTable>
      </TCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <TCard title="Warehouse calendar" action={conf ? <SmallBtn onClick={() => setDlg({k: 'hours'})}>Edit hours & cut-offs</SmallBtn> : null}>
          <TTable head={['Day', 'Hours']} minW={300}>
            {cal.operatingHours.map(d => (
              <tr key={d.isoDay}>
                <TTd className="font-semibold">{DAY[d.isoDay]}</TTd>
                <TTd>{d.isOpen ? `${d.opensAt ?? '—'}–${d.closesAt ?? '—'}` : 'Closed'}</TTd>
              </tr>
            ))}
          </TTable>
          <p className="mt-3 text-[0.76rem] text-ink-2">
            Cut-offs: {cal.cutoffs.map(c => `${CUTOFF_LABEL[c.type]} ${c.cutoffTime ?? '—'}`).join(' · ')} ({cal.timezone})
          </p>
        </TCard>
        <TCard title="Holidays" action={conf ? <SmallBtn onClick={() => setDlg({k: 'holiday'})}>Add holiday</SmallBtn> : null}>
          <TTable head={['Date', 'Holiday', 'Mode', '']} minW={380}>
            {cal.holidays.map(h => (
              <tr key={h.id}>
                <TTd>{h.date}</TTd>
                <TTd>
                  {h.name}
                  {h.reason ? <p className="text-[0.7rem] text-ink-3">{h.reason}</p> : null}
                </TTd>
                <TTd>{h.mode === 'LIMITED' ? `Limited ${h.limitedFrom ?? ''}–${h.limitedTo ?? ''}` : 'Closed'}</TTd>
                <TTd>
                  {conf ? (
                    <div className="flex gap-1">
                      <button type="button" aria-label={`Edit ${h.name}`} onClick={() => setDlg({k: 'holiday', h})} className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-brand">
                        <Pencil size={14} />
                      </button>
                      <DeleteHoliday ctx={ctx} h={h} />
                    </div>
                  ) : null}
                </TTd>
              </tr>
            ))}
            {!cal.holidays.length ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-ink-3">
                  No holidays from today on.
                </td>
              </tr>
            ) : null}
          </TTable>
        </TCard>
      </div>

      <TModal open={dlg?.k === 'shift'} onClose={() => setDlg(null)} title={dlg?.k === 'shift' && dlg.s ? `Edit ${dlg.s.name}` : 'Add shift'} subtitle="The break must fall inside the shift; an overnight shift ends the next day." wide>
        {dlg?.k === 'shift' ? <ShiftForm key={dlg.s?.id ?? 'new'} ctx={ctx} shift={dlg.s} onClose={() => setDlg(null)} /> : null}
      </TModal>
      <TModal open={dlg?.k === 'hours'} onClose={() => setDlg(null)} title="Working hours & cut-offs" subtitle="All 7 days; an open day needs an opening before closing." wide>
        {dlg?.k === 'hours' ? <HoursEditor ctx={ctx} onClose={() => setDlg(null)} /> : null}
      </TModal>
      <TModal open={dlg?.k === 'holiday'} onClose={() => setDlg(null)} title={dlg?.k === 'holiday' && dlg.h ? `Edit ${dlg.h.name}` : 'Add holiday'} subtitle="Closed, or limited with the hours it still works. One per date.">
        {dlg?.k === 'holiday' ? <HolidayForm key={dlg.h?.id ?? 'new'} ctx={ctx} h={dlg.h} onClose={() => setDlg(null)} /> : null}
      </TModal>
    </>
  );
}

function FutureCard({title, text}: {title: string; text: string}) {
  return (
    <TCard title={title}>
      <div className="grid min-h-[140px] place-items-center text-center">
        <div>
          <ComingSoon />
          <p className="mt-2 text-[0.78rem] text-ink-2">{text}</p>
        </div>
      </div>
    </TCard>
  );
}

export default function ShiftsPage() {
  return (
    <div className="min-w-0 space-y-5">
      <TeamHero title="Shifts & Productivity" subtitle="Shifts, working hours, cut-offs and holidays for this warehouse." />
      <TeamTabs active="shifts" />
      <NeedWarehouse what="Shifts and the warehouse calendar">{id => <Body warehouseId={id} />}</NeedWarehouse>
      <div className="grid gap-4 lg:grid-cols-2">
        <FutureCard title="Attendance roster" text="Check-in and attendance marking have no route yet." />
        <FutureCard title="Team productivity" text="Tasks per hour and weekly team trends have no route yet." />
      </div>
    </div>
  );
}
