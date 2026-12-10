'use client';
import {useState} from 'react';
import {Check, ChevronRight, Clock3, EllipsisVertical, Eye, EyeOff, KeyRound, LockKeyhole, LogOut, Monitor, ShieldCheck, Smartphone, X} from 'lucide-react';
import {AccountPage, IconTitle, SuccessDialog, Toggle} from '@/components/account/AccountKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {pbtn} from '@/components/pickpack/PickKit';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {accountRepository as repo} from '@/repositories/account.repository';
import {TWO_FA_METHODS, type SecurityInfo} from '@/mocks/account.mock';

export default function SecurityPage() {
  const {status, data, error, retry} = useResource(repo.security);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Security data={data} />;
}

const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'});
const box = 'min-w-0 rounded-[18px] border border-line bg-surface p-5';

function Security({data}: {data: SecurityInfo}) {
  const [sec, setSec] = useState(data);
  const [changing, setChanging] = useState(false);
  const [done, setDone] = useState(false);
  const [allHistory, setAllHistory] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);

  const setTwoFa = async (patch: {twoFactor?: boolean; method?: string}) => {
    const prev = sec;
    setSec(s => ({...s, ...patch}));
    try {
      setSec(await repo.updateTwoFactor(patch));
      toast.success(patch.method ? 'Verification method updated' : `Two-factor authentication ${patch.twoFactor ? 'enabled' : 'disabled'}`, patch.method);
    } catch (e) {
      setSec(prev);
      toast.error('Could not update 2FA', (e as Error).message);
    }
  };
  const signOut = async (id: string) => {
    setMenu(null);
    const r = await repo.signOutSession(id);
    setSec(s => ({...s, sessions: r.sessions}));
    toast.success(id === 'others' ? 'Signed out of other sessions' : 'Session signed out');
  };

  const history = allHistory ? sec.history : sec.history.slice(0, 5);

  return (
    <AccountPage crumb="Security & Login" title="My Profile" subtitle="View and manage your personal and work information">
      <section className="rounded-[20px] border border-line bg-surface p-6 shadow-card">
        <IconTitle size="lg" icon={<LockKeyhole size={19} />} title="Security & Login" sub="Keep your account secure and manage your login settings." />

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Password */}
          <div className={box}>
            <IconTitle icon={<KeyRound size={18} />} title="Password" sub="Update your account password regularly for better security." />
            <div className="mt-7 flex items-center justify-between gap-3 rounded-xl border border-line bg-muted/40 px-4 py-3.5">
              <span className="text-[1.1rem] leading-none tracking-[0.15em]" aria-label="Password hidden">
                ••••••••••••••
              </span>
              <span className="text-[0.8rem] text-ink-2">Last changed: {dmy(sec.passwordChangedAt)}</span>
            </div>
            <button type="button" onClick={() => setChanging(true)} className={pbtn('orange', 'mt-9')}>
              <LockKeyhole size={16} /> Change Password
            </button>
          </div>

          {/* 2FA */}
          <div className={box}>
            <IconTitle
              icon={<ShieldCheck size={18} />}
              title="Two-Factor Authentication (2FA)"
              sub="Add an extra layer of security to your account."
              right={<Toggle label="Two-factor authentication" checked={sec.twoFactor} onChange={v => setTwoFa({twoFactor: v})} />}
            />
            <div className={cn('mt-5 flex gap-3 rounded-xl border px-4 py-3.5', sec.twoFactor ? 'border-brand/30 bg-orange-soft' : 'border-line bg-muted/50')}>
              <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white', sec.twoFactor ? 'bg-brand' : 'bg-ink-3')}>{sec.twoFactor ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}</span>
              <div>
                <p className={cn('text-[0.92rem] font-semibold', sec.twoFactor ? 'text-brand' : 'text-ink')}>{sec.twoFactor ? '2FA is enabled' : '2FA is disabled'}</p>
                <p className="text-[0.8rem] text-ink-2">{sec.twoFactor ? "You'll be asked for a verification code in addition to your password." : 'Turn on 2FA to require a verification code when you sign in.'}</p>
              </div>
            </div>
            <label className={cn('relative mt-4 flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.9rem]', sec.twoFactor ? 'cursor-pointer hover:border-brand' : 'opacity-50')}>
              <Smartphone size={16} className="text-ink-2" />
              <span className="font-semibold">Verification Method</span>
              <span className="ml-auto truncate text-ink-2">{sec.method}</span>
              <ChevronRight size={16} className="shrink-0 text-ink-2" />
              <select aria-label="Verification method" disabled={!sec.twoFactor} value={sec.method} onChange={e => setTwoFa({method: e.target.value})} className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed">
                {TWO_FA_METHODS.map(m => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          {/* Sessions */}
          <div className={cn(box, 'flex flex-col')}>
            <IconTitle icon={<Monitor size={18} />} title="Active Sessions" sub="Devices currently signed in to your account." />
            <ul className="mt-4 divide-y divide-line">
              {sec.sessions.map(s => (
                <li key={s.id} className="relative flex items-center gap-3 py-3.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">{s.kind === 'mobile' ? <Smartphone size={16} /> : <Monitor size={16} />}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[0.9rem] font-semibold">
                      <span className="truncate">
                        {s.device} • {s.app}
                      </span>
                      {s.current ? <span className="shrink-0 rounded-full bg-green-soft px-2 py-0.5 text-[0.7rem] font-semibold text-[#128a5c]">Current</span> : null}
                    </p>
                    <p className="truncate text-[0.76rem] text-ink-2">
                      {s.place} • IP: {s.ip}
                    </p>
                  </div>
                  <span className="shrink-0 text-[0.76rem] text-ink-2">{s.last}</span>
                  <button type="button" aria-label={`Session options for ${s.device}`} aria-expanded={menu === s.id} onClick={() => setMenu(m => (m === s.id ? null : s.id))} className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-muted">
                    <EllipsisVertical size={16} />
                  </button>
                  {menu === s.id ? (
                    <span className="absolute top-12 right-0 z-10 w-52 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.84rem] shadow-pop">
                      {s.current ? (
                        <span className="block px-3.5 py-2 text-ink-2">This is your current session</span>
                      ) : (
                        <button type="button" onClick={() => signOut(s.id)} className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-red hover:bg-red-soft">
                          <LogOut size={14} /> Sign out this device
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMenu(null);
                          toast.info(`${s.device} • ${s.app}`, `${s.place} · IP ${s.ip} · last active ${s.last}`);
                        }}
                        className="block w-full px-3.5 py-2 text-left hover:bg-muted">
                        View details
                      </button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-6">
              <button type="button" disabled={sec.sessions.length < 2} onClick={() => signOut('others')} className={pbtn('outline-orange', 'h-10 px-4 text-[0.84rem]')}>
                <LogOut size={15} /> Sign Out Other Sessions
              </button>
            </div>
          </div>

          {/* Login history */}
          <div className={box}>
            <IconTitle
              icon={<Clock3 size={18} />}
              title="Login History"
              sub="Recent sign-in activity on your account."
              right={
                <button type="button" onClick={() => setAllHistory(v => !v)} className="inline-flex items-center gap-1 text-[0.84rem] font-medium text-brand hover:underline">
                  {allHistory ? 'Show Less' : 'View All'} <ChevronRight size={14} />
                </button>
              }
            />
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[440px] text-[0.82rem]">
                <thead>
                  <tr className="border-b border-line text-left font-semibold">
                    <th className="py-2.5 pr-2">Date &amp; Time</th>
                    <th className="py-2.5 pr-2">Device / Browser</th>
                    <th className="py-2.5 pr-2">Location</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(h => (
                    <tr key={h.id} className="border-b border-line last:border-0">
                      <td className="py-3 pr-2 whitespace-nowrap">{h.at}</td>
                      <td className="py-3 pr-2">{h.device}</td>
                      <td className="py-3 pr-2">{h.location}</td>
                      <td className="py-3 text-right">
                        <span className={cn('rounded-md px-2 py-0.5 text-[0.74rem] font-medium', h.status === 'Success' ? 'bg-green-soft text-[#128a5c]' : 'bg-red-soft text-red')}>{h.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <ChangePasswordModal
        open={changing}
        onClose={() => setChanging(false)}
        onDone={at => {
          setChanging(false);
          setSec(s => ({...s, passwordChangedAt: at}));
          setDone(true);
        }}
      />
      <SuccessDialog open={done} title="Password Changed Successfully!" body="Your password has been updated. Keep it confidential." action="Back to Security" onAction={() => setDone(false)} />
    </AccountPage>
  );
}

const RULES = [
  {label: 'At least 8 characters', test: (p: string) => p.length >= 8},
  {label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p)},
  {label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p)},
  {label: 'One number', test: (p: string) => /\d/.test(p)},
];
const LEVELS = [
  {label: '', color: ''},
  {label: 'Weak', color: 'bg-red'},
  {label: 'Fair', color: 'bg-amber'},
  {label: 'Good', color: 'bg-[#22a06b]'},
  {label: 'Strong', color: 'bg-green'},
];
function strength(p: string) {
  if (!p) return {score: 0, ...LEVELS[0]};
  const s = RULES.filter(r => r.test(p)).length + (p.length >= 12 ? 1 : 0) + (/[^A-Za-z0-9]/.test(p) ? 1 : 0);
  const score = Math.max(1, Math.min(4, Math.ceil((s / 6) * 4)));
  return {score, ...LEVELS[score]};
}

function Pw({label, value, onChange, err, autoComplete, autoFocus}: {label: string; value: string; onChange: (v: string) => void; err?: string; autoComplete: string; autoFocus?: boolean}) {
  const [show, setShow] = useState(false);
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[0.84rem] font-semibold">
        {label} <span className="text-red">*</span>
      </span>
      <span className="relative block">
        <LockKeyhole size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
        <input
          type={show ? 'text' : 'password'}
          value={value}
          autoFocus={autoFocus}
          onChange={e => onChange(e.target.value)}
          autoComplete={autoComplete}
          className={cn('h-11 w-full rounded-xl border bg-surface pr-11 pl-10 text-[0.92rem] outline-none focus:border-brand', err ? 'border-red' : 'border-line')}
        />
        <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:text-ink">
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </span>
      {err ? <span className="mt-1 block text-[0.76rem] text-red">{err}</span> : null}
    </label>
  );
}

function ChangePasswordModal({open, onClose, onDone}: {open: boolean; onClose: () => void; onDone: (at: string) => void}) {
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');
  const [conf, setConf] = useState('');
  const [errs, setErrs] = useState<{cur?: string; nw?: string; conf?: string}>({});
  const [busy, setBusy] = useState(false);
  const st = strength(nw);
  const reset = () => {
    setCur('');
    setNw('');
    setConf('');
    setErrs({});
  };
  const close = () => {
    reset();
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: typeof errs = {};
    if (!cur) er.cur = 'Enter your current password.';
    const failed = RULES.filter(r => !r.test(nw));
    if (!nw) er.nw = 'Enter a new password.';
    else if (failed.length) er.nw = `Needs: ${failed.map(f => f.label.toLowerCase()).join(', ')}.`;
    else if (nw === cur) er.nw = 'New password must be different from the current password.';
    if (!conf) er.conf = 'Re-enter the new password.';
    else if (conf !== nw) er.conf = 'Passwords do not match.';
    setErrs(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const r = await repo.changePassword(cur, nw);
      reset();
      onDone(r.passwordChangedAt);
    } catch (err) {
      toast.error('Password not changed', (err as Error).message);
    }
    setBusy(false);
  };

  const ok = (b: boolean, label: string) => (
    <li key={label} className={cn('flex items-center gap-2', b ? 'text-[#128a5c]' : 'text-ink-2')}>
      {b ? <Check size={14} strokeWidth={3} /> : <X size={14} className="text-ink-3" />} {label}
    </li>
  );

  return (
    <Modal open={open} onClose={close} label="Change password" className="max-w-lg">
      <form onSubmit={submit} noValidate>
        <div className="flex items-center gap-3 border-b border-line px-6 py-4">
          <div className="flex-1">
            <IconTitle size="sm" icon={<KeyRound size={17} />} title="Change Password" sub="Use a strong password you don't use elsewhere." />
          </div>
          <ModalClose onClick={close} />
        </div>
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          <Pw label="Current Password" value={cur} onChange={setCur} err={errs.cur} autoComplete="current-password" autoFocus />
          <div>
            <Pw label="New Password" value={nw} onChange={setNw} err={errs.nw} autoComplete="new-password" />
            <div className="mt-2.5 flex items-center gap-2">
              <span className="grid flex-1 grid-cols-4 gap-1" aria-hidden>
                {[1, 2, 3, 4].map(i => (
                  <span key={i} className={cn('h-1.5 rounded-full', i <= st.score ? st.color : 'bg-track')} />
                ))}
              </span>
              <span className="w-14 text-right text-[0.76rem] font-semibold text-ink-2" aria-live="polite">
                {st.label}
              </span>
            </div>
          </div>
          <Pw label="Confirm New Password" value={conf} onChange={setConf} err={errs.conf} autoComplete="new-password" />
          <ul className="grid gap-1.5 text-[0.8rem] sm:grid-cols-2">
            {RULES.map(r => ok(r.test(nw), r.label))}
            {ok(!!nw && nw === conf, 'Passwords match')}
            {ok(!!nw && !!cur && nw !== cur, 'Different from current')}
          </ul>
        </div>
        <div className="flex justify-end gap-3 border-t border-line px-6 py-4">
          <button type="button" onClick={close} className={pbtn('white', 'h-10')}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={pbtn('orange', 'h-10')}>
            {busy ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
