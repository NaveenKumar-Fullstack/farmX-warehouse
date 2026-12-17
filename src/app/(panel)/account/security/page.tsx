'use client';
import {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {Check, ChevronRight, Clock3, Copy, EllipsisVertical, Eye, EyeOff, KeyRound, LockKeyhole, LogOut, Monitor, ShieldCheck, Smartphone, X} from 'lucide-react';
import {AccountPage, AR, IconTitle, SuccessDialog} from '@/components/account/AccountKit';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {pbtn} from '@/components/pickpack/PickKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {useLoad} from '@/api/useOp';
import {useKeyset} from '@/api/useKeyset';
import {cn} from '@/lib/hooks';
import {toast} from '@/store';
import {useShellStore} from '@/store/shell';
import {accountRepository as repo, passwordProblems, type AccountMe, type Session} from '@/repositories/account.repository';

const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '—');
const device = (ua: string | null) => {
  if (!ua) return {name: 'Unknown device', mobile: false};
  const mobile = /Android|iPhone|iPad|Mobile/i.test(ua);
  const os = /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'macOS' : /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Linux/i.test(ua) ? 'Linux' : 'Device';
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : /okhttp|Dart|FarmX/i.test(ua) ? 'App' : 'Browser';
  return {name: `${br} on ${os}`, mobile};
};

export default function SecurityPage() {
  const me = useLoad(sig => repo.me({signal: sig}), []);
  const sessions = useLoad(sig => repo.sessions({signal: sig}), []);
  if (me.status === 'error' && !me.data) return <ApiErrorState error={me.error} onRetry={me.retry} />;
  if (!me.data) return <PageSkeleton />;
  return <Security me={me.data} reloadMe={me.retry} sessions={sessions} />;
}

function Security({me, reloadMe, sessions}: {me: AccountMe; reloadMe: () => void; sessions: {status: string; data?: Session[]; error?: unknown; retry: () => void}}) {
  const w = useWrite();
  const [changing, setChanging] = useState(false);
  const [done, setDone] = useState(false);
  const [totp, setTotp] = useState<'enrol' | 'disable' | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [allHistory, setAllHistory] = useState(false);
  const history = useKeyset((cursor, sig) => repo.activity({type: allHistory ? undefined : 'LOGIN_OK'}, cursor, {signal: sig}), [allHistory]);
  const box = 'rounded-2xl border border-line p-5';
  const list = sessions.data ?? [];

  const revoke = async (s: Session) => {
    setMenu(null);
    const r = await w.run(
      async k => {
        await repo.revokeSession(s.id, k);
        return true;
      },
      {success: 'Session signed out', reload: sessions.retry},
    );
    if (r) sessions.retry();
  };
  const signOutOthers = async () => {
    const others = list.filter(s => !s.current);
    const r = await w.run(
      async k => {
        for (const [i, s] of others.entries()) await repo.revokeSession(s.id, `${k}-${i}`);
        return true;
      },
      {success: 'Other sessions signed out', reload: sessions.retry},
    );
    if (r) sessions.retry();
  };
  const logoutEverywhere = async () => {
    const r = await w.run(k => repo.logoutAll(k).then(() => true), {success: 'Signed out everywhere'});
    if (r) useShellStore.getState().reset('signed-out');
  };

  return (
    <AccountPage crumb="Security & Login" title="My Profile" subtitle="View and manage your personal and work information">
      <section className="rounded-[20px] border border-line bg-surface p-6 shadow-card">
        <IconTitle size="lg" icon={<LockKeyhole size={19} />} title="Security & Login" sub="Keep your account secure and manage your login settings." />

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className={box}>
            <IconTitle icon={<KeyRound size={18} />} title="Password" sub="Changing it signs out every other session." />
            <div className="mt-7 flex items-center justify-between gap-3 rounded-xl border border-line bg-muted/40 px-4 py-3.5">
              <span className="text-[1.1rem] leading-none tracking-[0.15em]" aria-label="Password hidden">
                ••••••••••••••
              </span>
              <span className="text-[0.8rem] text-ink-2">{me.mustChangePassword ? 'Change required' : `Last sign-in: ${when(me.lastLoginAt)}`}</span>
            </div>
            <button type="button" onClick={() => setChanging(true)} className={pbtn('orange', 'mt-9')}>
              <LockKeyhole size={16} /> Change Password
            </button>
          </div>

          <div className={box}>
            <IconTitle icon={<ShieldCheck size={18} />} title="Two-Factor Authentication (2FA)" sub="An authenticator app code in addition to your password." />
            <div className={cn('mt-5 flex gap-3 rounded-xl border px-4 py-3.5', me.mfaEnabled ? 'border-brand/30 bg-orange-soft' : 'border-line bg-muted/50')}>
              <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-white', me.mfaEnabled ? 'bg-brand' : 'bg-ink-3')}>{me.mfaEnabled ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}</span>
              <div>
                <p className={cn('text-[0.92rem] font-semibold', me.mfaEnabled ? 'text-brand' : 'text-ink')}>{me.mfaEnabled ? 'Authenticator app is on' : 'Authenticator app is off'}</p>
                <p className="text-[0.8rem] text-ink-2">{me.mfaRequired ? 'Required for your account; it cannot be turned off.' : me.mfaEnabled ? "You'll be asked for a 6-digit code when you sign in." : 'Set it up with Google or Microsoft Authenticator.'}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.9rem]">
              <Smartphone size={16} className="text-ink-2" />
              <span className="font-semibold">Verification Method</span>
              <span className="ml-auto truncate text-ink-2">Authenticator app</span>
            </div>
            {me.mfaEnabled ? (
              !me.mfaRequired ? (
                <button type="button" onClick={() => setTotp('disable')} className={pbtn('outline-orange', 'mt-4 h-10 px-4 text-[0.84rem]')}>
                  Turn off
                </button>
              ) : null
            ) : (
              <button type="button" onClick={() => setTotp('enrol')} className={pbtn('orange', 'mt-4 h-10 px-4 text-[0.84rem]')}>
                Set up authenticator
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className={cn(box, 'flex flex-col')}>
            <IconTitle icon={<Monitor size={18} />} title="Active Sessions" sub="Devices currently signed in to your account." />
            {sessions.status === 'error' && !sessions.data ? <ApiErrorState error={sessions.error} onRetry={sessions.retry} /> : null}
            <ul className="mt-4 divide-y divide-line">
              {list.map(s => {
                const d = device(s.userAgent);
                return (
                  <li key={s.id} className="relative flex items-center gap-3 py-3.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">{d.mobile ? <Smartphone size={16} /> : <Monitor size={16} />}</span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-[0.9rem] font-semibold">
                        <span className="truncate">{d.name}</span>
                        {s.current ? <span className="shrink-0 rounded-full bg-green-soft px-2 py-0.5 text-[0.7rem] font-semibold text-[#128a5c]">Current</span> : null}
                      </p>
                      <p className="truncate text-[0.76rem] text-ink-2">
                        IP: {s.ip ?? '—'} • signed in {when(s.createdAt)}
                      </p>
                    </div>
                    <span className="shrink-0 text-[0.76rem] text-ink-2">{when(s.lastUsedAt)}</span>
                    <button type="button" aria-label={`Session options for ${d.name}`} aria-expanded={menu === s.id} onClick={() => setMenu(m => (m === s.id ? null : s.id))} className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-muted">
                      <EllipsisVertical size={16} />
                    </button>
                    {menu === s.id ? (
                      <span className="absolute top-12 right-0 z-10 w-52 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.84rem] shadow-pop">
                        {s.current ? (
                          <span className="block px-3.5 py-2 text-ink-2">This is your current session</span>
                        ) : (
                          <button type="button" disabled={w.busy} onClick={() => revoke(s)} className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-red hover:bg-red-soft">
                            <LogOut size={14} /> Sign out this device
                          </button>
                        )}
                        <span className="block px-3.5 py-2 text-[0.76rem] text-ink-3">Expires {when(s.absoluteExpiresAt)}</span>
                      </span>
                    ) : null}
                  </li>
                );
              })}
              {sessions.data && !list.length ? <li className="py-4 text-center text-[0.84rem] text-ink-3">No active sessions.</li> : null}
            </ul>
            <div className="mt-auto flex flex-wrap gap-2 pt-6">
              <button type="button" disabled={w.busy || list.filter(s => !s.current).length === 0} onClick={signOutOthers} className={pbtn('outline-orange', 'h-10 px-4 text-[0.84rem]')}>
                <LogOut size={15} /> Sign Out Other Sessions
              </button>
              <button type="button" disabled={w.busy} onClick={logoutEverywhere} className={pbtn('white', 'h-10 px-4 text-[0.84rem]')}>
                Sign out everywhere
              </button>
            </div>
          </div>

          <div className={box}>
            <IconTitle
              icon={<Clock3 size={18} />}
              title={allHistory ? 'Account Activity' : 'Login History'}
              sub="Recent sign-in activity on your account."
              right={
                <button type="button" onClick={() => setAllHistory(v => !v)} className="inline-flex items-center gap-1 text-[0.84rem] font-medium text-brand hover:underline">
                  {allHistory ? 'Sign-ins only' : 'All activity'} <ChevronRight size={14} />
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
                    <th className="py-2.5 text-right">Event</th>
                  </tr>
                </thead>
                <tbody>
                  {history.items.slice(0, 8).map(h => (
                    <tr key={h.id} className="border-b border-line last:border-0">
                      <td className="py-3 pr-2 whitespace-nowrap">{when(h.at)}</td>
                      <td className="py-3 pr-2">{[h.device, h.browser].filter(Boolean).join(' · ') || '—'}</td>
                      <td className="py-3 pr-2">{[h.city, h.ipMasked].filter(Boolean).join(' · ') || '—'}</td>
                      <td className="py-3 text-right">
                        <span className={cn('rounded-md px-2 py-0.5 text-[0.74rem] font-medium', h.type === 'LOGIN_FAILED' ? 'bg-red-soft text-red' : 'bg-green-soft text-[#128a5c]')}>{h.type === 'LOGIN_OK' ? 'Success' : h.type.charAt(0) + h.type.slice(1).toLowerCase().replace(/_/g, ' ')}</span>
                      </td>
                    </tr>
                  ))}
                  {history.status !== 'loading' && !history.items.length ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-ink-3">
                        No activity yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <a href={AR.activity} className="mt-3 inline-block text-[0.82rem] font-semibold text-brand hover:underline">
              Full activity log
            </a>
          </div>
        </div>
      </section>

      <ChangePasswordModal
        open={changing}
        onClose={() => setChanging(false)}
        onDone={() => {
          setChanging(false);
          setDone(true);
          sessions.retry();
        }}
      />
      <TotpModal
        mode={totp}
        onClose={() => setTotp(null)}
        onDone={() => {
          setTotp(null);
          reloadMe();
        }}
      />
      <SuccessDialog open={done} title="Password Changed Successfully!" body="Your password has been updated and your other sessions were signed out." action="Back to Security" onAction={() => setDone(false)} />
    </AccountPage>
  );
}

/** Authenticator enrol (QR + confirm, then show recovery codes once) or disable (needs a current code). Secrets live only in this component's state and are dropped on close. */
function TotpModal({mode, onClose, onDone}: {mode: 'enrol' | 'disable' | null; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [secret, setSecret] = useState<{secret: string; qr: string} | null>(null);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  useEffect(() => {
    if (mode !== 'enrol') return;
    let live = true;
    void w.run(async k => {
      const r = await repo.enrollTotp(k);
      const qr = await QRCode.toDataURL(r.otpauthUrl, {margin: 1, width: 200});
      if (live) setSecret({secret: r.secret, qr});
      return true;
    }, {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  const close = () => {
    setSecret(null);
    setCode('');
    setCodes(null);
    if (codes) onDone();
    else onClose();
  };
  const submit = async () => {
    const c = code;
    setCode('');
    if (mode === 'enrol') {
      const r = await w.run(k => repo.confirmTotp(c, k), {success: 'Authenticator turned on'});
      if (r) {
        setSecret(null);
        setCodes(r.recoveryCodes);
      }
    } else {
      const r = await w.run(k => repo.disableTotp(c, k).then(() => true), {success: 'Authenticator turned off'});
      if (r) onDone();
    }
  };
  return (
    <Modal open={mode !== null} onClose={close} label="Authenticator" className="max-w-md">
      <div className="flex items-center gap-3 border-b border-line px-6 py-4">
        <div className="flex-1">
          <IconTitle size="sm" icon={<ShieldCheck size={17} />} title={mode === 'disable' ? 'Turn off authenticator' : 'Set up authenticator'} sub={mode === 'disable' ? 'Enter a current code from your app.' : 'Scan the code, then enter the 6 digits it shows.'} />
        </div>
        <ModalClose onClick={close} />
      </div>
      <div className="space-y-4 px-6 py-5">
        {codes ? (
          <>
            <p className="text-[0.86rem] text-ink-2">Save these recovery codes somewhere safe. Each works once if you lose your phone. They are shown only now.</p>
            <ul className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-3 font-mono text-[0.86rem]">
              {codes.map(c => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(codes.join('\n'));
                  toast.success('Recovery codes copied');
                } catch {
                  toast.error('Could not copy', 'Clipboard access was blocked by the browser.');
                }
              }}
              className={pbtn('white', 'h-10')}>
              <Copy size={15} /> Copy codes
            </button>
          </>
        ) : (
          <>
            {mode === 'enrol' ? (
              secret ? (
                <div className="flex flex-col items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={secret.qr} alt="Authenticator QR code" width={200} height={200} className="rounded-lg border border-line" />
                  <p className="text-[0.74rem] text-ink-3">Can’t scan? Enter this key:</p>
                  <code className="rounded bg-muted px-2 py-1 text-[0.8rem] break-all">{secret.secret}</code>
                </div>
              ) : (
                <p className="py-8 text-center text-[0.84rem] text-ink-3">{w.busy ? 'Preparing…' : 'Could not start setup. Close and try again.'}</p>
              )
            ) : null}
            <label className="block">
              <span className="mb-1.5 block text-[0.84rem] font-semibold">6-digit code</span>
              <input value={code} inputMode="numeric" autoComplete="one-time-code" onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className="h-11 w-full rounded-xl border border-line px-3 text-center font-mono text-[1.1rem] tracking-[0.3em] outline-none focus:border-brand" />
              {w.fieldErrors['body.code'] ? <span className="mt-1 block text-[0.76rem] text-red">{w.fieldErrors['body.code']}</span> : null}
            </label>
          </>
        )}
      </div>
      <div className="flex justify-end gap-3 border-t border-line px-6 py-4">
        <button type="button" onClick={close} className={pbtn('white', 'h-10')}>
          {codes ? 'Done' : 'Cancel'}
        </button>
        {!codes ? (
          <button type="button" disabled={w.busy || code.length !== 6 || (mode === 'enrol' && !secret)} onClick={submit} className={pbtn('orange', 'h-10')}>
            {mode === 'disable' ? 'Turn off' : 'Verify'}
          </button>
        ) : null}
      </div>
    </Modal>
  );
}

const RULES = [
  {label: 'At least 12 characters', test: (p: string) => p.length >= 12},
  {label: '3 of: upper, lower, number, symbol', test: (p: string) => [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(p)).length >= 3},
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
  const s = [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(p)).length + (p.length >= 12 ? 1 : 0) + (p.length >= 16 ? 1 : 0);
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

function ChangePasswordModal({open, onClose, onDone}: {open: boolean; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');
  const [conf, setConf] = useState('');
  const [errs, setErrs] = useState<{cur?: string; nw?: string; conf?: string}>({});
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
    const bad = passwordProblems(nw);
    if (!nw) er.nw = 'Enter a new password.';
    else if (bad.length) er.nw = `Needs ${bad.join(' and ')}.`;
    else if (nw === cur) er.nw = 'New password must be different from the current password.';
    if (!conf) er.conf = 'Re-enter the new password.';
    else if (conf !== nw) er.conf = 'Passwords do not match.';
    setErrs(er);
    if (Object.keys(er).length) return;
    const c = cur;
    const n = nw;
    reset();
    const r = await w.run(k => repo.changePassword(c, n, k).then(() => true), {});
    if (r) onDone();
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
            <IconTitle size="sm" icon={<KeyRound size={17} />} title="Change Password" sub="Not a recent or common password. Other sessions are signed out." />
          </div>
          <ModalClose onClick={close} />
        </div>
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-6 py-5">
          <Pw label="Current Password" value={cur} onChange={setCur} err={errs.cur ?? w.fieldErrors['body.currentPassword']} autoComplete="current-password" autoFocus />
          <div>
            <Pw label="New Password" value={nw} onChange={setNw} err={errs.nw ?? w.fieldErrors['body.newPassword']} autoComplete="new-password" />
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
          <button type="submit" disabled={w.busy} className={pbtn('orange', 'h-10')}>
            {w.busy ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
