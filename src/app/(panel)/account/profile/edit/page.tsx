'use client';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {Briefcase, Building, CalendarDays, Check, FileText, IdCard, Layers, Mail, MapPin, Phone, SquarePen, Upload, UserRound} from 'lucide-react';
import {AccountPage, AR, ASelect, Avatar, photoError, SuccessDialog} from '@/components/account/AccountKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {pbtn} from '@/components/pickpack/PickKit';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {accountRepository as repo, type ProfileData} from '@/repositories/account.repository';
import type {Profile} from '@/mocks/account.mock';

export default function EditProfilePage() {
  const {status, data, error, retry} = useResource(repo.profile);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <EditForm data={data} />;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?\d[\d\s-]{9,15}$/;
type Errs = Partial<Record<keyof Profile, string>>;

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

function EditForm({data}: {data: ProfileData}) {
  const router = useRouter();
  const o = data.options;
  // Prefilled from the saved profile (the Figma sample shows placeholder values for a different user).
  const [f, setF] = useState<Profile>(data.profile);
  const [errs, setErrs] = useState<Errs>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [newUrl, setNewUrl] = useState<string | null>(null);
  const saved = useRef(false);
  useEffect(() => () => void (newUrl && !saved.current && URL.revokeObjectURL(newUrl)), [newUrl]);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => {
    setF(s => ({...s, [k]: v}));
    if (errs[k]) setErrs(e => ({...e, [k]: undefined}));
  };
  const withCurrent = (list: readonly string[], v: string) => (v && !list.includes(v) ? [v, ...list] : list);

  const onPhoto = (file?: File) => {
    if (!file) return;
    const err = photoError(file);
    if (err) return toast.error('Photo not changed', err);
    const url = URL.createObjectURL(file);
    setNewUrl(url);
    set('photo', url);
    toast.info('Photo selected', `${file.name} — save to apply.`);
  };

  const validate = () => {
    const e: Errs = {};
    if (!f.name.trim()) e.name = 'Full name is required.';
    else if (f.name.trim().length < 3) e.name = 'Enter at least 3 characters.';
    if (!f.email.trim()) e.email = 'Email address is required.';
    else if (!EMAIL.test(f.email.trim())) e.email = 'Enter a valid email address (e.g. name@farmx.com).';
    if (!f.phone.trim()) e.phone = 'Phone number is required.';
    else if (!PHONE.test(f.phone.trim())) e.phone = 'Enter a valid phone number (e.g. +91 98765 43210).';
    if (!f.designation) e.designation = 'Select a job title / role.';
    if (!f.primaryWarehouse) e.primaryWarehouse = 'Select the primary warehouse.';
    if (f.joined && f.joined > new Date().toISOString().slice(0, 10)) e.joined = 'Date of joining cannot be in the future.';
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return toast.error('Check the highlighted fields', 'Some required details are missing or invalid.');
    setBusy(true);
    try {
      await repo.updateProfile({...f, name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), location: f.location.trim()});
      saved.current = true;
      setDone(true);
    } catch (e) {
      toast.error('Could not save', (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <AccountPage crumb="My Profile" title="My Profile" subtitle="View and manage your personal and work information">
      <form onSubmit={submit} noValidate className="rounded-[20px] border border-line bg-surface p-6 shadow-card">
        <div className="mb-6 flex items-center gap-4">
          <span className="grid size-10 place-items-center rounded-xl bg-orange-soft text-brand">
            <SquarePen size={19} />
          </span>
          <div>
            <h2 className="text-[1.2rem] font-bold">Edit Profile</h2>
            <p className="text-[0.84rem] text-ink-2">Update your personal and work details.</p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-[150px_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-3">
            <Avatar name={f.name} photo={f.photo} size={124} onCamera={() => fileRef.current?.click()} />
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
            <Field label="Full Name" req err={errs.name}>
              <Input icon={<UserRound size={16} />} value={f.name} onChange={e => set('name', e.target.value)} invalid={!!errs.name} autoComplete="name" />
            </Field>
            <Field label="Email Address" req err={errs.email}>
              <Input icon={<Mail size={16} />} type="email" value={f.email} onChange={e => set('email', e.target.value)} invalid={!!errs.email} autoComplete="email" />
            </Field>
            <Field label="Phone Number" req err={errs.phone}>
              <Input icon={<Phone size={16} />} type="tel" value={f.phone} onChange={e => set('phone', e.target.value)} invalid={!!errs.phone} autoComplete="tel" />
            </Field>
            <Field label="Job Title / Role" req err={errs.designation}>
              <ASelect label="Job Title / Role" icon={<Briefcase size={16} />} value={f.designation} options={withCurrent(o.designations, f.designation)} onChange={v => set('designation', v)} invalid={!!errs.designation} />
            </Field>
            <Field label="Warehouse (Primary)" req err={errs.primaryWarehouse}>
              <ASelect label="Warehouse (Primary)" icon={<Building size={16} />} value={f.primaryWarehouse} options={withCurrent(o.warehouses, f.primaryWarehouse)} onChange={v => set('primaryWarehouse', v)} invalid={!!errs.primaryWarehouse} />
            </Field>
            <Field label="Employee ID">
              <Input icon={<IdCard size={16} />} value={f.employeeId} readOnly aria-readonly />
            </Field>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-brand/20 bg-orange-soft/60 p-5">
          <h3 className="mb-4 flex items-center gap-2 text-[0.98rem] font-bold">
            <FileText size={17} className="text-brand" /> Additional Details
          </h3>
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <Field label="Department">
              <ASelect label="Department" icon={<Layers size={16} />} value={f.department} options={withCurrent(o.departments, f.department)} onChange={v => set('department', v)} />
            </Field>
            <Field label="Reporting To">
              <ASelect label="Reporting To" icon={<UserRound size={16} />} value={f.reportingTo} options={withCurrent(o.reportingTo, f.reportingTo)} onChange={v => set('reportingTo', v)} />
            </Field>
            <Field label="Date of Joining" err={errs.joined}>
              <Input icon={<CalendarDays size={16} />} type="date" value={f.joined} onChange={e => set('joined', e.target.value)} invalid={!!errs.joined} />
            </Field>
            <Field label="Work Location">
              <Input icon={<MapPin size={16} />} value={f.location} onChange={e => set('location', e.target.value)} />
            </Field>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => router.push(AR.profile)} className={pbtn('white')}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={pbtn('orange')}>
            <Check size={16} /> {busy ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
      <SuccessDialog open={done} title="Profile Updated Successfully!" body="Your profile changes have been saved to your account." action="Back to My Profile" onAction={() => router.push(AR.profile)} />
    </AccountPage>
  );
}
