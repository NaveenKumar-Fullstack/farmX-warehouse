'use client';
import {useEffect, useRef, useState} from 'react';
import Link from 'next/link';
import {Briefcase, CalendarDays, Copy, Home, Mail, MapPin, Pencil, Phone, UserRound, Warehouse} from 'lucide-react';
import {ACard, AccountPage, AR, Avatar, dmy, photoError, Row} from '@/components/account/AccountKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {pbtn} from '@/components/pickpack/PickKit';
import {useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {accountRepository as repo, type ProfileData} from '@/repositories/account.repository';

export default function MyProfilePage() {
  const {status, data, error, retry} = useResource(repo.profile);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Profile data={data} />;
}

function Profile({data}: {data: ProfileData}) {
  const [p, setP] = useState(data.profile);
  const fileRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<string | null>(null);
  useEffect(() => () => void (urlRef.current && URL.revokeObjectURL(urlRef.current)), []);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(p.employeeId);
      toast.success('Employee ID copied', p.employeeId);
    } catch {
      toast.error('Could not copy', 'Clipboard access was blocked by the browser.');
    }
  };

  const onPhoto = async (f?: File) => {
    if (!f) return;
    const err = photoError(f);
    if (err) return toast.error('Photo not updated', err);
    const url = URL.createObjectURL(f);
    urlRef.current = url;
    try {
      setP(await repo.updateProfile({...p, photo: url}));
      toast.success('Profile photo updated', f.name);
    } catch (e) {
      toast.error('Photo not updated', (e as Error).message);
    }
  };

  return (
    <AccountPage crumb="My Profile" title="My Profile" subtitle="View and manage your personal and work information">
      <section className="relative flex flex-wrap items-center gap-6 overflow-hidden rounded-[20px] border border-line bg-surface p-4 pr-3 shadow-card sm:pr-3">
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-[radial-gradient(ellipse_at_60%_100%,#fff1e6,transparent_70%)] dark:opacity-20" />
        <Avatar name={p.name} photo={p.photo} onCamera={() => fileRef.current?.click()} />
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
            <span className="text-[1.55rem] leading-tight font-bold">{p.name}</span>
            <span className="rounded-full border border-green/30 bg-green-soft px-2.5 py-0.5 text-[0.76rem] font-semibold text-[#128a5c]">{p.status}</span>
          </p>
          <p className="text-[0.95rem] text-ink-2">{p.designation}</p>
          <p className="flex items-center gap-2 text-[0.92rem] text-ink-2">
            <Warehouse size={15} /> {p.primaryWarehouse}
          </p>
          <p className="flex items-center gap-2 text-[0.92rem] text-ink-2">
            <CalendarDays size={15} /> Employee ID: <b className="text-ink">{p.employeeId}</b>
            <button type="button" onClick={copyId} aria-label="Copy employee ID" className="grid size-6 place-items-center rounded text-ink-3 hover:text-brand">
              <Copy size={14} />
            </button>
          </p>
        </div>
        <Link href={AR.edit} className={pbtn('orange', 'relative')}>
          <Pencil size={16} /> Edit Profile
        </Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ACard title="Personal Information" icon={<UserRound size={20} />}>
          <div className="px-2">
            <Row k="Full Name" v={p.name} />
            <Row k="Date of Birth" v={dmy(p.dob).replace(/^0/, '')} />
            <Row k="Gender" v={p.gender} />
            <Row k="Contact Number" v={p.phone} icon={<Phone size={15} />} />
            <Row k="Email Address" v={<span className="break-all">{p.email}</span>} icon={<Mail size={15} />} />
          </div>
        </ACard>
        <ACard title="Work Information" icon={<Briefcase size={20} />}>
          <div className="px-2">
            <Row k="Designation" v={p.designation} />
            <Row k="Department" v={p.department} />
            <Row k="Reporting To" v={p.reportingTo} />
            <Row k="Date of Joining" v={dmy(p.joined)} />
            <Row k="Employment Type" v={p.employmentType} />
          </div>
        </ACard>
        <ACard title="Warehouse Assignment" icon={<Home size={20} />}>
          <div className="px-2">
            <Row k="Primary Warehouse" v={<span className="rounded-md bg-purple-soft px-3 py-1 text-[0.82rem] font-semibold text-purple">{p.primaryWarehouse}</span>} />
            <Row k="Access Role" v={p.accessRole} />
            <Row k="Location" v={p.location} />
          </div>
        </ACard>
        <ACard title="Address Information" icon={<MapPin size={20} />}>
          <div className="px-2">
            <Row k="Current Address" v={<span className="block max-w-[230px] leading-relaxed">{p.currentAddress}</span>} />
            <Row k="Permanent Address" v={<span className="block max-w-[230px] leading-relaxed">{p.permanentAddress}</span>} />
          </div>
        </ACard>
      </div>
    </AccountPage>
  );
}
