'use client';
import {useRef, useState, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {Briefcase, Building, CalendarDays, Check, IdCard, Layers, Mail, MapPin, Phone, SquarePen, Upload, UserRound} from 'lucide-react';
import {AccountPage, AR, Avatar, photoError, SuccessDialog} from '@/components/account/AccountKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {pbtn} from '@/components/pickpack/PickKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {toast} from '@/store';
import {useMe} from '@/store/shell';
import {accountRepository as repo, type AccountMe, type Address, type Gender, type ProfilePatch} from '@/repositories/account.repository';

const GENDERS: {v: Gender; l: string}[] = [
  {v: 'FEMALE', l: 'Female'},
  {v: 'MALE', l: 'Male'},
  {v: 'OTHER', l: 'Other'},
  {v: 'UNDISCLOSED', l: 'Prefer not to say'},
];
type Addr = {line1: string; line2: string; city: string; district: string; pinCode: string};
const toAddr = (a?: Address | null): Addr => ({line1: a?.line1 ?? '', line2: a?.line2 ?? '', city: a?.city ?? '', district: a?.district ?? '', pinCode: a?.pinCode ?? ''});
const fromAddr = (a: Addr): Address | null => (a.line1.trim() || a.city.trim() || a.pinCode.trim() ? {line1: a.line1.trim(), line2: a.line2.trim() || null, city: a.city.trim(), district: a.district.trim() || null, pinCode: a.pinCode.trim()} : null);

function Field({label, req, err, children}: {label: string; req?: boolean; err?: string; children: ReactNode}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[0.84rem] font-semibold">
        {label} {req ? <span className="text-red">*</span> : null}
      </span>
      {children}
      {err ? <span className="mt-1 block text-[0.76rem] text-red">{err}</span> : null}
    </label>
  );
}
function Input({icon, invalid, className, ...rest}: React.InputHTMLAttributes<HTMLInputElement> & {icon: ReactNode; invalid?: boolean}) {
  return (
    <span className="relative block">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3">{icon}</span>
      <input {...rest} className={cn('h-11 w-full rounded-xl border bg-surface pr-3.5 pl-10 text-[0.92rem] outline-none focus:border-brand read-only:bg-muted read-only:text-ink-2', invalid ? 'border-red' : 'border-line', className)} />
    </span>
  );
}

export default function EditProfilePage() {
  const res = useLoad(sig => repo.me({signal: sig}), []);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  return <EditForm me={res.data} reload={res.retry} />;
}

function EditForm({me, reload}: {me: AccountMe; reload: () => void}) {
  const router = useRouter();
  const shell = useMe();
  const w = useWrite();
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({fullName: me.fullName, email: me.email ?? '', dateOfBirth: me.dateOfBirth ?? '', gender: me.gender ?? ''});
  const [cur, setCur] = useState<Addr>(toAddr(me.addresses?.current));
  const [perm, setPerm] = useState<Addr>(toAddr(me.addresses?.permanent));
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const fe = (k: string) => w.fieldErrors[`body.${k}`];
  const primary = shell?.warehouses.find(x => x.id === shell.defaultWarehouseId) ?? shell?.warehouses[0];

  const onPhoto = (file?: File) => {
    if (!file) return;
    const err = photoError(file);
    if (err) return toast.error('Photo not updated', err);
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body: ProfilePatch = {};
    if (f.fullName.trim() !== me.fullName) body.fullName = f.fullName.trim();
    if (f.email.trim() && f.email.trim() !== (me.email ?? '')) body.email = f.email.trim();
    if ((f.dateOfBirth || null) !== me.dateOfBirth) body.dateOfBirth = f.dateOfBirth || null;
    if ((f.gender || null) !== me.gender) body.gender = (f.gender || null) as Gender | null;
    const addresses = {current: fromAddr(cur), permanent: fromAddr(perm)};
    if (JSON.stringify(addresses) !== JSON.stringify({current: fromAddr(toAddr(me.addresses?.current)), permanent: fromAddr(toAddr(me.addresses?.permanent))})) body.addresses = addresses;
    if (!photo && !Object.keys(body).length) return toast.info('Nothing to save', 'No changes were made.');
    const r = await w.run(async k => repo.updateMe(photo ? {...body, avatarUrl: await repo.uploadPhoto(photo)} : body, k), {reload});
    if (r) setDone(true);
  };
  const addr = (title: string, a: Addr, set: (x: Addr) => void, key: 'current' | 'permanent') => (
    <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
      <p className="text-[0.86rem] font-semibold sm:col-span-2">{title}</p>
      <Field label="Address line 1" err={fe(`addresses.${key}.line1`)}>
        <Input icon={<MapPin size={16} />} value={a.line1} onChange={e => set({...a, line1: e.target.value})} />
      </Field>
      <Field label="Address line 2">
        <Input icon={<MapPin size={16} />} value={a.line2} onChange={e => set({...a, line2: e.target.value})} />
      </Field>
      <Field label="City" err={fe(`addresses.${key}.city`)}>
        <Input icon={<Building size={16} />} value={a.city} onChange={e => set({...a, city: e.target.value})} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="District">
          <Input icon={<Layers size={16} />} value={a.district} onChange={e => set({...a, district: e.target.value})} />
        </Field>
        <Field label="PIN code" err={fe(`addresses.${key}.pinCode`)}>
          <Input icon={<MapPin size={16} />} inputMode="numeric" value={a.pinCode} onChange={e => set({...a, pinCode: e.target.value.replace(/\D/g, '').slice(0, 6)})} />
        </Field>
      </div>
    </div>
  );

  return (
    <AccountPage crumb="My Profile" title="My Profile" subtitle="View and manage your personal and work information">
      <form onSubmit={submit} noValidate className="rounded-[20px] border border-line bg-surface p-6 shadow-card">
        <div className="mb-6 flex items-center gap-4">
          <span className="grid size-10 place-items-center rounded-xl bg-orange-soft text-brand">
            <SquarePen size={19} />
          </span>
          <div>
            <h2 className="text-[1.2rem] font-bold">Edit Profile</h2>
            <p className="text-[0.84rem] text-ink-2">Update your personal details. Work details are set by your administrator.</p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[150px_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-3">
            <Avatar name={f.fullName} photo={preview ?? me.avatarUrl ?? undefined} size={124} onCamera={() => fileRef.current?.click()} />
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-brand/50 bg-orange-soft px-4 py-1.5 text-[0.82rem] font-semibold text-brand hover:border-brand">
              <Upload size={14} /> Change Photo
            </button>
            <p className="text-[0.72rem] text-ink-3">JPG, PNG up to 5 MB</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              onChange={e => {
                onPhoto(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          <div className="grid min-w-0 gap-x-5 gap-y-4 sm:grid-cols-2">
            <Field label="Full Name" req err={fe('fullName')}>
              <Input icon={<UserRound size={16} />} value={f.fullName} onChange={e => setF(x => ({...x, fullName: e.target.value}))} invalid={!!fe('fullName')} autoComplete="name" />
            </Field>
            <Field label="Email Address" err={fe('email')}>
              <Input icon={<Mail size={16} />} type="email" value={f.email} onChange={e => setF(x => ({...x, email: e.target.value}))} invalid={!!fe('email')} autoComplete="email" />
            </Field>
            <Field label="Date of Birth" err={fe('dateOfBirth')}>
              <Input icon={<CalendarDays size={16} />} type="date" value={f.dateOfBirth} onChange={e => setF(x => ({...x, dateOfBirth: e.target.value}))} />
            </Field>
            <Field label="Gender" err={fe('gender')}>
              <select value={f.gender} onChange={e => setF(x => ({...x, gender: e.target.value}))} className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-[0.92rem] outline-none focus:border-brand">
                <option value="">Not set</option>
                {GENDERS.map(g => (
                  <option key={g.v} value={g.v}>
                    {g.l}
                  </option>
                ))}
              </select>
            </Field>
            <PhoneChange me={me} onDone={reload} />
            <Field label="Employee ID">
              <Input icon={<IdCard size={16} />} value={shell?.user.employeeCode ?? me.employeeCode ?? '—'} readOnly />
            </Field>
            <Field label="Job Title / Role">
              <Input icon={<Briefcase size={16} />} value={shell?.user.jobTitle ?? me.roles[0]?.roleName ?? '—'} readOnly />
            </Field>
            <Field label="Warehouse (Primary)">
              <Input icon={<Building size={16} />} value={primary?.name ?? '—'} readOnly />
            </Field>
            {addr('Current address', cur, setCur, 'current')}
            {addr('Permanent address', perm, setPerm, 'permanent')}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => router.push(AR.profile)} className={pbtn('white')}>
            Cancel
          </button>
          <button type="submit" disabled={w.busy || !f.fullName.trim()} className={pbtn('orange')}>
            <Check size={16} /> {w.busy ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
      <SuccessDialog open={done} title="Profile Updated Successfully!" body="Your profile changes have been saved to your account." action="Back to My Profile" onAction={() => router.push(AR.profile)} />
    </AccountPage>
  );
}

/** Phone change: send an OTP to the new number, then verify. The code is never stored; the field clears after each submit. */
function PhoneChange({me, onDone}: {me: AccountMe; onDone: () => void}) {
  const w = useWrite();
  const [phone, setPhone] = useState(me.phone?.replace(/^\+91/, '') ?? '');
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState('');
  const changed = phone !== (me.phone?.replace(/^\+91/, '') ?? '');
  const send = async () => {
    const r = await w.run(k => repo.sendPhoneOtp(phone, k), {success: 'Code sent', reload: () => undefined});
    if (r) setSent(true);
  };
  const verify = async () => {
    const code = otp;
    setOtp('');
    const r = await w.run(k => repo.verifyPhone(phone, code, k), {success: 'Phone number updated', reload: onDone});
    if (r) {
      setSent(false);
      onDone();
    }
  };
  return (
    <Field label="Contact Number" err={w.fieldErrors['body.phone'] ?? w.fieldErrors['body.otp']}>
      <div className="flex gap-2">
        <Input icon={<Phone size={16} />} inputMode="numeric" value={phone} onChange={e => (setPhone(e.target.value.replace(/\D/g, '').slice(0, 10)), setSent(false))} />
        {sent ? (
          <>
            <input aria-label="Verification code" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Code" className="h-11 w-24 rounded-xl border border-line px-3 text-[0.92rem] outline-none focus:border-brand" />
            <button type="button" disabled={w.busy || otp.length < 4} onClick={verify} className={pbtn('orange', 'h-11 shrink-0')}>
              Verify
            </button>
          </>
        ) : changed ? (
          <button type="button" disabled={w.busy || phone.length !== 10} onClick={send} className={pbtn('white', 'h-11 shrink-0')}>
            Send code
          </button>
        ) : null}
      </div>
      {!changed && me.phone && !me.phoneVerified ? <span className="mt-1 block text-[0.74rem] text-amber">Not verified</span> : null}
    </Field>
  );
}
