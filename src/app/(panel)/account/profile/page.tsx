'use client';
import {useRef, useState} from 'react';
import Link from 'next/link';
import {Briefcase, CalendarDays, Copy, Home, Mail, MapPin, Pencil, Phone, UserRound, Warehouse} from 'lucide-react';
import {ACard, AccountPage, AR, Avatar, dmy, photoError, Row} from '@/components/account/AccountKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {pbtn} from '@/components/pickpack/PickKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {useLoad} from '@/api/useOp';
import {toast} from '@/store';
import {useMe} from '@/store/shell';
import {accountRepository as repo, type AccountMe, type Address} from '@/repositories/account.repository';

const addressText = (a?: Address | null) => (a ? [a.line1, a.line2, a.city, a.district, a.pinCode].filter(Boolean).join(', ') : '—');
const human = (s: string | null | undefined) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '—');

export default function MyProfilePage() {
  const res = useLoad(sig => repo.me({signal: sig}), []);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  return <Profile p={res.data} reload={res.retry} />;
}

function Profile({p, reload}: {p: AccountMe; reload: () => void}) {
  const shell = useMe();
  const w = useWrite();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const primary = shell?.warehouses.find(x => x.id === shell.defaultWarehouseId) ?? shell?.warehouses[0];
  const code = shell?.user.employeeCode ?? p.employeeCode;

  const copyId = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Employee ID copied', code);
    } catch {
      toast.error('Could not copy', 'Clipboard access was blocked by the browser.');
    }
  };
  const onPhoto = async (f?: File) => {
    if (!f) return;
    const err = photoError(f);
    if (err) return toast.error('Photo not updated', err);
    setUploading(true);
    const r = await w.run(async k => repo.updateMe({avatarUrl: await repo.uploadPhoto(f)}, k), {success: 'Profile photo updated', reload});
    setUploading(false);
    if (r) reload();
  };

  return (
    <AccountPage crumb="My Profile" title="My Profile" subtitle="View and manage your personal and work information">
      <section className="relative flex flex-wrap items-center gap-6 overflow-hidden rounded-[20px] border border-line bg-surface p-4 pr-3 shadow-card sm:pr-3">
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-[radial-gradient(ellipse_at_60%_100%,#fff1e6,transparent_70%)] dark:opacity-20" />
        <Avatar name={p.fullName} photo={p.avatarUrl ?? undefined} onCamera={uploading ? undefined : () => fileRef.current?.click()} />
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          className="hidden"
          onChange={e => {
            void onPhoto(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="relative min-w-0 flex-1 space-y-1.5">
          <p className="flex flex-wrap items-center gap-3">
            <span className="text-[1.55rem] leading-tight font-bold">{p.fullName}</span>
            <span className="rounded-full border border-green/30 bg-green-soft px-2.5 py-0.5 text-[0.76rem] font-semibold text-[#128a5c]">{human(p.status)}</span>
            {uploading ? <span className="text-[0.78rem] text-ink-3">Uploading photo…</span> : null}
          </p>
          <p className="text-[0.95rem] text-ink-2">{shell?.user.jobTitle ?? p.roles[0]?.roleName ?? '—'}</p>
          <p className="flex items-center gap-2 text-[0.92rem] text-ink-2">
            <Warehouse size={15} /> {primary?.name ?? '—'}
          </p>
          <p className="flex items-center gap-2 text-[0.92rem] text-ink-2">
            <CalendarDays size={15} /> Employee ID: <b className="text-ink">{code ?? '—'}</b>
            {code ? (
              <button type="button" onClick={copyId} aria-label="Copy employee ID" className="grid size-6 place-items-center rounded text-ink-3 hover:text-brand">
                <Copy size={14} />
              </button>
            ) : null}
          </p>
        </div>
        <Link href={AR.edit} className={pbtn('orange', 'relative')}>
          <Pencil size={16} /> Edit Profile
        </Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ACard title="Personal Information" icon={<UserRound size={20} />}>
          <div className="px-2">
            <Row k="Full Name" v={p.fullName} />
            <Row k="Date of Birth" v={p.dateOfBirth ? dmy(p.dateOfBirth).replace(/^0/, '') : '—'} />
            <Row k="Gender" v={human(p.gender)} />
            <Row k="Contact Number" v={p.phone ? `${p.phone}${p.phoneVerified ? '' : ' (not verified)'}` : '—'} icon={<Phone size={15} />} />
            <Row k="Email Address" v={<span className="break-all">{p.email ?? '—'}</span>} icon={<Mail size={15} />} />
          </div>
        </ACard>
        <ACard title="Work Information" icon={<Briefcase size={20} />}>
          <div className="px-2">
            <Row k="Designation" v={shell?.user.jobTitle ?? '—'} />
            <Row k="Department" v={p.department ?? '—'} />
            <Row k="Reporting To" v={p.reportingTo?.fullName ?? '—'} />
            <Row k="Date of Joining" v={p.joinedAt ? dmy(p.joinedAt) : '—'} />
            <Row k="Employment Type" v={human(p.employmentType)} />
          </div>
        </ACard>
        <ACard title="Warehouse Assignment" icon={<Home size={20} />}>
          <div className="px-2">
            <Row k="Primary Warehouse" v={primary ? <span className="rounded-md bg-purple-soft px-3 py-1 text-[0.82rem] font-semibold text-purple">{primary.name}</span> : '—'} />
            <Row k="Access Role" v={p.roles.map(r => r.roleName).join(', ') || '—'} />
            <Row k="Location" v={primary ? [primary.city, primary.stateName].filter(Boolean).join(', ') || '—' : '—'} />
            <Row k="Shift" v={shell?.user.shift ? `${shell.user.shift.name} · ${shell.user.shift.startsAt}–${shell.user.shift.endsAt}` : '—'} />
          </div>
        </ACard>
        <ACard title="Address Information" icon={<MapPin size={20} />}>
          <div className="px-2">
            <Row k="Current Address" v={<span className="block max-w-[230px] leading-relaxed">{addressText(p.addresses?.current)}</span>} />
            <Row k="Permanent Address" v={<span className="block max-w-[230px] leading-relaxed">{addressText(p.addresses?.permanent)}</span>} />
          </div>
        </ACard>
      </div>
    </AccountPage>
  );
}
