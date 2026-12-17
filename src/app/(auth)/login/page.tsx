'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {AlertCircle, Eye, EyeOff, ShieldCheck} from 'lucide-react';
import {AuthField, AuthLayout} from '@/components/auth/AuthLayout';
import {Button} from '@/components/ui/primitives';
import {errorMessage, isApiError} from '@/api/errors';
import {authRepository, type LoginResult} from '@/repositories/auth.repository';
import {safeNext} from '@/lib/auth';
import {toast} from '@/store';
import {useShellStore} from '@/store/shell';


function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string>();
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<Extract<LoginResult, {status: 'mfa_required'}> | null>(null);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);

  const idErr = touched && identifier.trim().length < 3 ? 'Enter your work email or phone.' : undefined;
  const passErr = touched && !password ? 'Enter your password.' : undefined;

  const finish = async (r: LoginResult) => {
    if (r.status === 'mfa_required') {
      setChallenge(r);
      setCode('');
      return;
    }
    if (r.status === 'mfa_enrollment_required') {
      setError('Two-step verification must be set up before you can use the warehouse panel. Set it up from the FarmX admin panel (Account → Security), then sign in again.');
      return;
    }
    await useShellStore.getState().load();
    const st = useShellStore.getState();
    if (st.status !== 'ready') {
      setError(st.status === 'forbidden' ? 'Your account has no warehouse access yet. Ask your admin to assign you a warehouse role.' : errorMessage(st.error));
      return;
    }
    toast.success(`Welcome back${st.me?.user.fullName ? `, ${st.me.user.fullName.split(' ')[0]}` : ''}`);
    if (r.user.mustChangePassword) {
      toast.info('Please change your password', 'Your password was set by an admin.');
      router.replace('/account/security');
    } else router.replace(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(undefined);
    if (identifier.trim().length < 3 || !password) return;
    setBusy(true);
    try {
      await finish(await authRepository.login(identifier, password));
    } catch (err) {
      setError(isApiError(err) && err.status === 403 ? err.message : errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setError(undefined);
    const value = code.trim();
    if (!useRecovery && !/^\d{6}$/.test(value)) return setError('Enter the 6-digit code from your authenticator app.');
    if (useRecovery && value.length < 6) return setError('Enter one of your recovery codes.');
    setBusy(true);
    try {
      await finish(await authRepository.verifyMfa(challenge.challengeId, useRecovery ? {recoveryCode: value} : {code: value}));
    } catch (err) {
      setError(errorMessage(err));
      if (isApiError(err) && (err.code === 'MFA_CHALLENGE_EXPIRED' || err.status === 410)) setChallenge(null);
    } finally {
      setBusy(false);
    }
  };

  if (challenge)
    return (
      <form onSubmit={verify} noValidate>
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
          <ShieldCheck size={24} />
        </span>
        <h1 className="mt-4 text-[1.9rem] font-bold tracking-tight">Two-step verification</h1>
        <p className="mt-2 text-[0.92rem] opacity-60">{useRecovery ? 'Enter one of the recovery codes you saved when you set up two-step verification.' : 'Open your authenticator app and enter the 6-digit code for FarmX.'}</p>
        <div className="mt-8">
          <AuthField
            label={useRecovery ? 'Recovery code' : 'Authenticator code'}
            inputMode={useRecovery ? 'text' : 'numeric'}
            autoComplete="one-time-code"
            autoFocus
            maxLength={useRecovery ? 20 : 6}
            placeholder={useRecovery ? 'XXXX-XXXX' : '123456'}
            value={code}
            onChange={e => setCode(useRecovery ? e.target.value : e.target.value.replace(/\D/g, ''))}
          />
        </div>
        {error ? (
          <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-red-soft px-3.5 py-2.5 text-[0.85rem] text-red">
            <AlertCircle size={16} /> {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" loading={busy} className="mt-6 w-full">
          Verify and sign in
        </Button>
        <div className="mt-5 flex items-center justify-between text-[0.85rem]">
          {challenge.methods.includes('recovery_code') ? (
            <button type="button" onClick={() => (setUseRecovery(r => !r), setCode(''), setError(undefined))} className="font-semibold text-brand hover:underline">
              {useRecovery ? 'Use authenticator code' : 'Use a recovery code'}
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={() => (setChallenge(null), setError(undefined))} className="opacity-70 hover:opacity-100">
            Back
          </button>
        </div>
      </form>
    );

  return (
    <form onSubmit={submit} noValidate>
      <p className="text-[0.8rem] font-semibold text-brand">Welcome back</p>
      <h1 className="mt-1 text-[1.9rem] font-bold tracking-tight">Sign in to your warehouse</h1>
      <p className="mt-2 text-[0.92rem] opacity-60">Continue to shipments, receiving and dispatch operations.</p>
      <div className="mt-8 space-y-4">
        <AuthField label="Work email or phone" type="text" autoComplete="username" placeholder="name@company.com" value={identifier} onChange={e => setIdentifier(e.target.value)} error={idErr} />
        <div className="relative">
          <AuthField label="Password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)} error={passErr} />
          <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-[2.15rem] text-[#9aa0a9] hover:text-[#111318] dark:hover:text-white">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <div className="text-right">
          <Link href="/forgot-password" className="text-[0.84rem] font-semibold text-brand underline-offset-2 hover:underline">
            Forgot password?
          </Link>
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-red-soft px-3.5 py-2.5 text-[0.85rem] text-red">
          <AlertCircle size={16} className="shrink-0" /> {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" loading={busy} className="mt-6 w-full">
        Sign in to warehouse
      </Button>
      <p className="mt-5 text-center text-[0.86rem] opacity-70">
        Got an invitation?{' '}
        <Link href="/accept-invitation" className="font-semibold text-brand underline-offset-2 hover:underline">
          Accept invitation
        </Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthLayout>
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
