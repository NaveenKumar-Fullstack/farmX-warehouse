'use client';
import {useState} from 'react';
import {FileText, Search, UserPlus} from 'lucide-react';
import {orangeBtn, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {Field, FieldErr, fieldCls, ghostBtn, humanize, KpiTile, NeedWarehouse, Person, Sel, TCard, TeamHero, TeamTabs, TModal, TTable, TTd, useQueryFlag} from '@/components/team/TeamKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {DOC_TYPES, teamRepository as repo, WORK_AREAS, type RoleTemplate, type Shift, type StaffDocType, type TeamMember} from '@/repositories/team.repository';
import {useCan, useMe} from '@/store/shell';

const ACCOUNT_TONE = {INVITED: 'amber', ACTIVE: 'green', SUSPENDED: 'red', UNKNOWN: 'grey'} as const;
const DOC_LABEL: Record<string, string> = {ID_PROOF: 'ID proof', ADDRESS_PROOF: 'Address proof', PHOTO: 'Photo'};

type Ctx = {warehouseId: string; roles: RoleTemplate[]; shifts: Shift[]; reload: () => void};

function AreasPicker({value, onChange}: {value: string[]; onChange: (v: string[]) => void}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {WORK_AREAS.map(a => {
        const on = value.includes(a);
        return (
          <button key={a} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter(x => x !== a) : [...value, a])} className={cn('rounded-lg border px-3 py-1.5 text-[0.78rem] font-semibold', on ? 'border-brand bg-orange-soft text-brand' : 'border-line text-ink-2')}>
            {humanize(a)}
          </button>
        );
      })}
      <span className="self-center text-[0.7rem] text-ink-3">{value.length ? '' : 'None picked = all areas'}</span>
    </div>
  );
}

/** Invite (no member) or edit (member). */
function MemberForm({ctx, member, onClose}: {ctx: Ctx; member?: TeamMember; onClose: () => void}) {
  const w = useWrite();
  const fe = (k: string) => w.fieldErrors[`body.${k}`];
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState(member?.phone?.replace(/^\+91/, '') ?? '');
  const [roleId, setRoleId] = useState(member?.roles[0]?.roleId ?? ctx.roles[0]?.id ?? '');
  const [areas, setAreas] = useState<string[]>(member?.workAreas ?? []);
  const [shiftId, setShiftId] = useState(member?.shiftId ?? '');
  const [jobTitle, setJobTitle] = useState(member?.jobTitle ?? '');
  const [reason, setReason] = useState('');
  const save = async () => {
    const common = {phone: phone.trim() || null, workAreas: areas, shiftId: shiftId || null, jobTitle: jobTitle.trim() || null};
    const r = member
      ? await w.run(k => repo.updateMember(ctx.warehouseId, member.userId, {...common, ...(roleId !== member.roles[0]?.roleId ? {roleId} : {}), ...(reason.trim() ? {reason: reason.trim()} : {})}, {idempotencyKey: k}), {success: 'Member updated', reload: ctx.reload})
      : await w.run(k => repo.addMember(ctx.warehouseId, {fullName: fullName.trim(), email: email.trim(), roleId, ...common}, {idempotencyKey: k}), {success: 'Invitation sent', reload: ctx.reload});
    if (r) {
      ctx.reload();
      onClose();
    }
  };
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        {member ? null : (
          <>
            <Field label="Full name *">
              <input autoFocus value={fullName} onChange={e => setFullName(e.target.value)} maxLength={120} className={fieldCls} />
              <FieldErr msg={fe('fullName')} />
            </Field>
            <Field label="Email *">
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={254} className={fieldCls} />
              <FieldErr msg={fe('email')} />
            </Field>
          </>
        )}
        <Field label="Mobile">
          <input value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" placeholder="10-digit mobile" className={fieldCls} />
          <FieldErr msg={fe('phone')} />
        </Field>
        <Field label="Role *">
          <Sel label="Role" value={roleId} options={ctx.roles.map(r => ({v: r.id, l: r.name}))} onChange={setRoleId} />
          <FieldErr msg={fe('roleId')} />
        </Field>
        <Field label="Shift">
          <Sel label="Shift" value={shiftId} options={[{v: '', l: 'No shift'}, ...ctx.shifts.map(s => ({v: s.id, l: `${s.name} (${s.startsAt}–${s.endsAt})`}))]} onChange={setShiftId} />
          <FieldErr msg={fe('shiftId')} />
        </Field>
        <Field label="Job title">
          <input value={jobTitle} onChange={e => setJobTitle(e.target.value)} maxLength={80} className={fieldCls} />
          <FieldErr msg={fe('jobTitle')} />
        </Field>
      </div>
      <div className="mt-4">
        <span className="mb-1.5 block text-[0.76rem] font-semibold">Work areas</span>
        <AreasPicker value={areas} onChange={setAreas} />
        <FieldErr msg={fe('workAreas')} />
      </div>
      {member ? (
        <div className="mt-4">
          <Field label="Reason (audited)">
            <input value={reason} onChange={e => setReason(e.target.value)} maxLength={500} className={fieldCls} />
            <FieldErr msg={fe('reason')} />
          </Field>
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-muted px-3 py-2.5 text-[0.76rem] text-ink-2">The person gets an email with a 48-hour invitation code. The role can grant nothing you don’t hold here.</p>
      )}
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={w.busy || !roleId || (!member && (!fullName.trim() || !email.trim()))} onClick={save} className={orangeBtn}>
          {w.busy ? 'Saving…' : member ? 'Save changes' : 'Send invitation'}
        </button>
      </div>
    </div>
  );
}

function RemoveForm({ctx, member, onClose}: {ctx: Ctx; member: TeamMember; onClose: () => void}) {
  const w = useWrite();
  const [reason, setReason] = useState('');
  return (
    <div>
      <p className="text-[0.84rem] text-ink-2">Removes every role {member.fullName ?? 'this person'} has at this warehouse and signs them out. The row stays as inactive.</p>
      <Field label="Reason *">
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={500} className={cn(fieldCls, 'mt-3 h-auto py-2')} />
        <FieldErr msg={w.fieldErrors['body.reason']} />
      </Field>
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button
          type="button"
          disabled={w.busy || reason.trim().length < 5}
          onClick={async () => {
            const r = await w.run(k => repo.removeMember(ctx.warehouseId, member.userId, reason.trim(), {idempotencyKey: k}), {success: 'Member removed', reload: ctx.reload});
            if (r) {
              ctx.reload();
              onClose();
            }
          }}
          className={cn(orangeBtn, 'bg-red')}>
          {w.busy ? 'Removing…' : 'Remove member'}
        </button>
      </div>
    </div>
  );
}

function DocumentsPanel({ctx, member, canManage}: {ctx: Ctx; member: TeamMember; canManage: boolean}) {
  const res = useLoad(sig => (canManage ? repo.memberDocuments(ctx.warehouseId, member.userId, {signal: sig}) : Promise.resolve(null)), [ctx.warehouseId, member.userId, canManage]);
  const w = useWrite();
  const [docType, setDocType] = useState<StaffDocType>('ID_PROOF');
  const [file, setFile] = useState<File | null>(null);
  const docs = res.data ?? [];
  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {DOC_TYPES.map(t => {
          const have = docs.find(d => d.docType === t) ?? member.documents.find(d => d.docType === t);
          const url = docs.find(d => d.docType === t)?.url;
          return (
            <li key={t} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-[0.84rem]">
              <FileText size={15} className="text-brand" />
              <span className="flex-1 font-semibold">{DOC_LABEL[t]}</span>
              {have ? <Tag tone="green">Uploaded</Tag> : <Tag tone="amber">Missing</Tag>}
              {url ? (
                <a href={url} target="_blank" rel="noreferrer" className="text-[0.78rem] font-semibold text-brand hover:underline">
                  View
                </a>
              ) : null}
            </li>
          );
        })}
      </ul>
      {res.status === 'error' ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
      {canManage ? (
        <div className="rounded-xl bg-muted p-3">
          <p className="mb-2 text-[0.76rem] font-semibold">Attach a document (PDF, up to 10 MB; replaces the same type)</p>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Document type" value={docType} onChange={e => setDocType(e.target.value as StaffDocType)} className={cn(fieldCls, 'h-9 w-40')}>
              {DOC_TYPES.map(t => (
                <option key={t} value={t}>
                  {DOC_LABEL[t]}
                </option>
              ))}
            </select>
            <input type="file" accept="application/pdf" aria-label="File" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-[0.78rem]" />
            <button
              type="button"
              disabled={!file || w.busy}
              onClick={async () => {
                if (!file) return;
                const r = await w.run(k => repo.attachDocument(ctx.warehouseId, member.userId, docType, file, {idempotencyKey: k}), {success: 'Document attached', reload: res.retry});
                if (r) {
                  setFile(null);
                  res.retry();
                  ctx.reload();
                }
              }}
              className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
              {w.busy ? 'Uploading…' : 'Upload'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ResendBtn({ctx, member}: {ctx: Ctx; member: TeamMember}) {
  const w = useWrite();
  return (
    <SmallBtn
      onClick={async () => {
        await w.run(k => repo.resendInvite(ctx.warehouseId, member.userId, {idempotencyKey: k}), {success: 'Invitation sent again'});
      }}>
      {w.busy ? 'Sending…' : 'Resend invite'}
    </SmallBtn>
  );
}

type Dialog = {kind: 'add'} | {kind: 'edit' | 'remove' | 'docs'; m: TeamMember} | null;

function Roster({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const me = useMe();
  const manage = can('warehouse.team_manage');
  const [dlg, setDlg] = useState<Dialog>(null);
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  useQueryFlag('add', () => manage && setDlg({kind: 'add'}));
  const res = useLoad(async sig => {
    const [members, roles, cal] = await Promise.all([repo.members(warehouseId, {signal: sig}), repo.roles({signal: sig}), repo.calendar(warehouseId, {signal: sig})]);
    return {members, roles: roles.roles, shifts: cal.shifts};
  }, [warehouseId]);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const {members, roles, shifts} = res.data;
  const ctx: Ctx = {warehouseId, roles, shifts, reload: res.retry};
  const shiftName = (id: string | null) => shifts.find(s => s.id === id)?.name ?? '—';
  // GET …/team takes no filters: role / search narrow the returned roster in the page.
  const needle = q.trim().toLowerCase();
  const rows = members.filter(m => (!role || m.roles.some(r => r.roleId === role)) && (!needle || `${m.fullName ?? ''} ${m.email ?? ''}`.toLowerCase().includes(needle)));
  const active = members.filter(m => m.status === 'ACTIVE');
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiTile label="Team members" value={active.length} hint={`${members.length - active.length} removed`} />
        <KpiTile label="Invitations pending" value={active.filter(m => m.accountStatus === 'INVITED').length} />
        <KpiTile label="Documents pending" value={active.filter(m => m.documentStatus === 'PENDING').length} hint="ID, address proof, photo" />
        <KpiTile label="Roles in use" value={new Set(active.flatMap(m => m.roles.map(r => r.roleId))).size} />
      </div>
      <TCard
        title="Team roster"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
              <input aria-label="Search staff" value={q} onChange={e => setQ(e.target.value)} placeholder="Search staff" className="h-9 w-[160px] rounded-xl border border-line bg-surface pr-3 pl-8 text-[0.8rem] outline-none focus:border-brand" />
            </label>
            <select aria-label="Role" value={role} onChange={e => setRole(e.target.value)} className="h-9 w-[170px] rounded-xl border border-line bg-surface px-2 text-[0.8rem] outline-none focus:border-brand">
              <option value="">All roles</option>
              {roles.map(r => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            {manage ? (
              <button type="button" onClick={() => setDlg({kind: 'add'})} className={cn(orangeBtn, 'h-9 px-4 text-[0.8rem]')}>
                <UserPlus size={14} /> Add Team Member
              </button>
            ) : null}
          </div>
        }>
        <TTable head={['Employee', 'Role', 'Work areas', 'Shift', 'Phone', 'Documents', 'Account', 'Action']} minW={980}>
          {rows.map(m => {
            const self = m.userId === me?.user.id;
            return (
              <tr key={m.userId} className={cn(m.status === 'INACTIVE' && 'opacity-60')}>
                <TTd>
                  <Person name={m.fullName ?? m.email ?? '—'} />
                  <p className="pl-9 text-[0.7rem] text-ink-3">{m.jobTitle ?? m.email ?? ''}</p>
                </TTd>
                <TTd>{m.roles.map(r => r.roleName).join(', ') || '—'}</TTd>
                <TTd className="whitespace-normal">{m.workAreas.length ? m.workAreas.map(humanize).join(', ') : 'All areas'}</TTd>
                <TTd>{shiftName(m.shiftId)}</TTd>
                <TTd className="text-ink-2">{m.phone ?? '—'}</TTd>
                <TTd>
                  <Tag tone={m.documentStatus === 'COMPLETE' ? 'green' : 'amber'}>{m.documentStatus === 'COMPLETE' ? 'Complete' : 'Pending'}</Tag>
                </TTd>
                <TTd>{m.status === 'INACTIVE' ? <Tag tone="grey">Removed</Tag> : <Tag tone={ACCOUNT_TONE[m.accountStatus]}>{humanize(m.accountStatus)}</Tag>}</TTd>
                <TTd>
                  <div className="flex gap-1.5">
                    {manage && m.status === 'ACTIVE' ? (
                      <>
                        <SmallBtn onClick={() => setDlg({kind: 'edit', m})}>Edit</SmallBtn>
                        <SmallBtn onClick={() => setDlg({kind: 'docs', m})}>Documents</SmallBtn>
                        {m.accountStatus === 'INVITED' ? <ResendBtn ctx={ctx} member={m} /> : null}
                        {self ? null : <SmallBtn onClick={() => setDlg({kind: 'remove', m})}>Remove</SmallBtn>}
                      </>
                    ) : (
                      <span className="text-ink-3">—</span>
                    )}
                  </div>
                </TTd>
              </tr>
            );
          })}
          {!rows.length ? (
            <tr>
              <td colSpan={8} className="px-2.5 py-8 text-center text-ink-3">
                {members.length ? 'No staff match this filter.' : 'No team members yet.'}
              </td>
            </tr>
          ) : null}
        </TTable>
      </TCard>
      <TModal open={dlg?.kind === 'add' || dlg?.kind === 'edit'} onClose={() => setDlg(null)} title={dlg?.kind === 'edit' ? `Edit ${dlg.m.fullName ?? 'member'}` : 'Add Team Member'} subtitle={dlg?.kind === 'edit' ? 'Phone, work areas, shift, job title or a new role.' : 'Invites the person to this warehouse with the role you pick.'} wide>
        {dlg?.kind === 'add' ? <MemberForm ctx={ctx} onClose={() => setDlg(null)} /> : dlg?.kind === 'edit' ? <MemberForm key={dlg.m.userId} ctx={ctx} member={dlg.m} onClose={() => setDlg(null)} /> : null}
      </TModal>
      <TModal open={dlg?.kind === 'remove'} onClose={() => setDlg(null)} title="Remove team member">
        {dlg?.kind === 'remove' ? <RemoveForm ctx={ctx} member={dlg.m} onClose={() => setDlg(null)} /> : null}
      </TModal>
      <TModal open={dlg?.kind === 'docs'} onClose={() => setDlg(null)} title={dlg?.kind === 'docs' ? `${dlg.m.fullName ?? 'Member'} · documents` : ''} subtitle="Links open for 5 minutes.">
        {dlg?.kind === 'docs' ? <DocumentsPanel ctx={ctx} member={dlg.m} canManage={manage} /> : null}
      </TModal>
    </>
  );
}

export default function WarehouseTeamPage() {
  return (
    <div className="min-w-0 space-y-5">
      <TeamHero title="Warehouse Team" subtitle="Team roster, roles, shifts and documents for every staff member." />
      <TeamTabs active="team" />
      <NeedWarehouse what="The team roster">{id => <Roster warehouseId={id} />}</NeedWarehouse>
    </div>
  );
}
