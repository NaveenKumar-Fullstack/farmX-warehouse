'use client';
import {useState} from 'react';
import {Fingerprint} from 'lucide-react';
import {orangeBtn, Tag} from '@/components/refill/RefillKit';
import {Err, Field, fieldCls, ghostBtn, Sel, TCard, TeamHero, TeamTabs, TModal, TTable, TTd, useQueryFlag, WithTeam} from '@/components/team/TeamKit';
import {cn} from '@/lib/hooks';
import type {Attendance, AttendanceStatus, Staff} from '@/mocks/team.mock';
import {teamRepository} from '@/repositories/team.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const ATT_TONE: Record<AttendanceStatus, StatusTone> = {Present: 'blue', Late: 'orange', Absent: 'red', 'On leave': 'grey'};
const SHIFT_HOURS: Record<Staff['shift'], string> = {Morning: '9–6', Evening: '2–10', Night: '10–6'};

function MarkForm({staff, initial, onClose, onDone}: {staff: Staff[]; initial?: string; onClose: () => void; onDone: () => void}) {
  const [name, setName] = useState(initial ?? staff[0]?.name ?? '');
  const [status, setStatus] = useState<AttendanceStatus>('Present');
  const [checkIn, setCheckIn] = useState('09:00');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const s = staff.find(x => x.name === name);
  const save = async () => {
    if (!s) return;
    setErr('');
    setBusy(true);
    try {
      const a: Attendance = {name: s.name, shift: SHIFT_HOURS[s.shift], checkIn, dept: s.dept, status};
      await teamRepository.markAttendance(a);
      toast.success('Attendance marked', `${s.name} · ${status}`);
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not mark attendance.');
    } finally {
      setBusy(false);
    }
  };
  const needsTime = status === 'Present' || status === 'Late';
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Employee">
          <Sel label="Employee" value={name} options={staff.map(x => x.name)} onChange={setName} />
        </Field>
        <Field label="Status">
          <Sel label="Status" value={status} options={['Present', 'Late', 'Absent', 'On leave']} onChange={v => setStatus(v as AttendanceStatus)} />
        </Field>
        <Field label="Check-in (HH:MM)">
          <input type="time" disabled={!needsTime} value={checkIn} onChange={e => setCheckIn(e.target.value)} className={cn(fieldCls, !needsTime && 'opacity-50')} />
        </Field>
        <Field label="Shift / Department">
          <input readOnly value={s ? `${s.shift} (${SHIFT_HOURS[s.shift]}) · ${s.dept}` : ''} className={cn(fieldCls, 'bg-muted')} />
        </Field>
      </div>
      <Err msg={err} />
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={busy || !s} onClick={save} className={orangeBtn}>
          {busy ? 'Saving…' : 'Mark attendance'}
        </button>
      </div>
    </div>
  );
}

function WeekChart({bars}: {bars: number[][]}) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const max = Math.max(...bars.flat());
  return (
    <div>
      <div className="flex h-[150px] items-end gap-px border-b border-line">
        {bars.flatMap((pair, di) =>
          pair.map((v, k) => (
            <div
              key={`${di}-${k}`}
              title={`${days[di]} · ${k ? 'Target share' : 'Tasks done'}: ${v}`}
              className="min-w-0 flex-1 rounded-t-sm transition hover:brightness-110"
              style={{height: `${(v / max) * 100}%`, background: k ? '#ff9a5c' : '#ff6b1a'}}
            />
          )),
        )}
      </div>
      <div className="mt-2 flex justify-between text-[0.7rem] text-ink-3">
        {days.map(d => (
          <span key={d}>{d}</span>
        ))}
      </div>
    </div>
  );
}

export default function ShiftsPage() {
  const [mark, setMark] = useState<{name?: string} | null>(null);
  useQueryFlag('mark', () => setMark({}));
  return (
    <WithTeam>
      {(d, reload) => {
        const unmarked = d.staff.filter(s => !d.attendance.some(a => a.name === s.name));
        return (
          <>
            <TeamHero title="Shifts & Productivity" subtitle="Shift coverage and attendance for receiving, QA, picking and packing." onRefresh={reload} />
            <TeamTabs active="shifts" />
            <TCard
              title="Attendance roster"
              action={
                <button type="button" onClick={() => setMark({})} className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
                  <Fingerprint size={14} /> Mark attendance
                </button>
              }>
              <TTable head={['Employee', 'Shift', 'Check-in', 'Department', 'Status']}>
                {d.attendance.map(a => (
                  <tr key={a.name}>
                    <TTd>{a.name}</TTd>
                    <TTd>{a.shift}</TTd>
                    <TTd>{a.checkIn}</TTd>
                    <TTd>{a.dept}</TTd>
                    <TTd>
                      <button type="button" onClick={() => setMark({name: a.name})} title="Update attendance" className="rounded-md hover:ring-2 hover:ring-brand/30">
                        <Tag tone={ATT_TONE[a.status]}>{a.status}</Tag>
                      </button>
                    </TTd>
                  </tr>
                ))}
              </TTable>
              {unmarked.length ? (
                <p className="mt-3 text-[0.74rem] text-ink-3">
                  Not marked yet:{' '}
                  {unmarked.map((s, i) => (
                    <span key={s.id}>
                      {i ? ', ' : ''}
                      <button type="button" onClick={() => setMark({name: s.name})} className="font-semibold text-brand hover:underline">
                        {s.name}
                      </button>
                    </span>
                  ))}
                </p>
              ) : null}
            </TCard>

            <TCard title="Team productivity">
              <WeekChart bars={d.weekBars} />
              <div className="mt-5 space-y-3">
                {d.productivityBars.map(b => (
                  <div key={b.label} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 text-[0.74rem]">
                    <span className="text-ink-2">{b.label}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff6b1a,#ff9a5c)]" style={{width: `${b.pct}%`}} />
                    </span>
                    <span className="text-right font-bold">{b.pct}%</span>
                  </div>
                ))}
              </div>
            </TCard>

            <TModal open={!!mark} onClose={() => setMark(null)} title="Mark Attendance" subtitle="Record today’s check-in for a team member. Updates the attendance roster immediately.">
              {mark ? (
                <MarkForm
                  staff={d.staff}
                  initial={mark.name ?? unmarked[0]?.name}
                  onClose={() => setMark(null)}
                  onDone={() => {
                    setMark(null);
                    reload();
                  }}
                />
              ) : null}
            </TModal>
          </>
        );
      }}
    </WithTeam>
  );
}
