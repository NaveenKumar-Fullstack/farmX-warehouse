'use client';
import {useState} from 'react';
import {Search, UserPlus} from 'lucide-react';
import {MiniSelect, orangeBtn, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {Err, Field, fieldCls, ghostBtn, KpiTile, Person, Sel, TCard, TeamHero, TeamTabs, TModal, TTable, TTd, useQueryFlag, WithTeam} from '@/components/team/TeamKit';
import {cn} from '@/lib/hooks';
import {DEPTS, ROLES, SHIFTS, type Staff} from '@/mocks/team.mock';
import {teamRepository} from '@/repositories/team.repository';
import {toast} from '@/store';

function AddForm({onClose, onDone}: {onClose: () => void; onDone: () => void}) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<string>(ROLES[0]);
  const [shift, setShift] = useState<Staff['shift']>('Morning');
  const [dept, setDept] = useState<string>(DEPTS[0]);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async () => {
    setErr('');
    setBusy(true);
    try {
      const s = await teamRepository.addMember({name, role, shift, dept, phone});
      toast.success('Team member added', `${s.name} · ${s.role} · ${s.shift} shift`);
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not add the member.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name">
          <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Lakshmi N" className={fieldCls} />
        </Field>
        <Field label="Phone">
          <input value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" placeholder="+91 98480 00000" className={fieldCls} />
        </Field>
        <Field label="Role">
          <Sel label="Role" value={role} options={ROLES} onChange={setRole} />
        </Field>
        <Field label="Shift">
          <Sel label="Shift" value={shift} options={SHIFTS} onChange={v => setShift(v as Staff['shift'])} />
        </Field>
        <Field label="Department">
          <Sel label="Department" value={dept} options={DEPTS} onChange={setDept} />
        </Field>
      </div>
      <Err msg={err} />
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={busy} onClick={save} className={orangeBtn}>
          {busy ? 'Adding…' : 'Add member'}
        </button>
      </div>
    </div>
  );
}

export default function WarehouseTeamPage() {
  const [add, setAdd] = useState(false);
  const [role, setRole] = useState('All roles');
  const [q, setQ] = useState('');
  useQueryFlag('add', () => setAdd(true));
  return (
    <WithTeam>
      {(d, reload) => {
        const rows = d.staff.filter(s => (role === 'All roles' || s.role === role) && s.name.toLowerCase().includes(q.trim().toLowerCase()));
        return (
          <>
            <TeamHero title="Warehouse Team" subtitle="Team roster, roles, shifts and today’s workload for every staff member." onRefresh={reload} />
            <TeamTabs active="team" />
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <KpiTile label="Total Team" value={d.dash.total} hint="Across all shifts" />
              <KpiTile label="Active Staff" value={d.kpis.active} hint="On duty today" />
              <KpiTile label="On Leave" value={d.staff.filter(s => s.status === 'On leave').length} hint="Roster sample" />
              <KpiTile label="Roles" value={new Set(d.staff.map(s => s.role)).size} hint="Picker, QC, Receiver…" />
            </div>
            <TCard
              title="Team roster"
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <label className="relative">
                    <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
                    <input aria-label="Search staff" value={q} onChange={e => setQ(e.target.value)} placeholder="Search staff" className="h-9 w-[160px] rounded-xl border border-line bg-surface pr-3 pl-8 text-[0.8rem] outline-none focus:border-brand" />
                  </label>
                  <MiniSelect label="Role" value={role} options={['All roles', ...ROLES]} onChange={setRole} className="w-[160px] [&_select]:h-9 [&_select]:text-[0.8rem]" />
                  <button type="button" onClick={() => setAdd(true)} className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
                    <UserPlus size={14} /> Add Team Member
                  </button>
                </div>
              }>
              <TTable head={['Employee', 'Role', 'Shift', 'Department', 'Phone', 'Today', 'Status', 'Action']} minW={820}>
                {rows.map(s => (
                  <tr key={s.id}>
                    <TTd>
                      <Person name={s.name} />
                    </TTd>
                    <TTd>{s.role}</TTd>
                    <TTd>{s.shift}</TTd>
                    <TTd>{s.dept}</TTd>
                    <TTd className="text-ink-2">{s.phone}</TTd>
                    <TTd>
                      {s.completed}/{s.assigned} tasks
                    </TTd>
                    <TTd>
                      <Tag tone={s.status === 'Active' ? 'green' : 'grey'}>{s.status}</Tag>
                    </TTd>
                    <TTd>
                      <SmallBtn href="/team/priorities">Task queue</SmallBtn>
                    </TTd>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={8} className="px-2.5 py-8 text-center text-ink-3">
                      No staff match this filter.
                    </td>
                  </tr>
                ) : null}
              </TTable>
            </TCard>
            <TModal open={add} onClose={() => setAdd(false)} title="Add Team Member" subtitle="New members join today’s roster and can be assigned tasks immediately.">
              {add ? (
                <AddForm
                  onClose={() => setAdd(false)}
                  onDone={() => {
                    setAdd(false);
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
