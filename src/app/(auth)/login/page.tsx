'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {AlertCircle, Eye, EyeOff} from 'lucide-react';
import {AuthField, AuthLayout} from '@/components/auth/AuthLayout';
import {Button} from '@/components/ui/primitives';
import {isMockMode} from '@/constants/api';
import {MOCK_DEMO_LOGIN} from '@/constants/mockData';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast, useAuth} from '@/store';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next') || '/dashboard';
  const login = useAuth(s => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string>();
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const emailErr = touched && !EMAIL_RE.test(email.trim()) ? 'Enter a valid work email.' : undefined;
  const passErr = touched && !password ? 'Enter your password.' : undefined;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(undefined);
    if (!EMAIL_RE.test(email.trim()) || !password) return;
    setBusy(true);
    try {
      const {user} = await warehouseRepository.login(email, password);
      login(user);
      toast.success(`Welcome back, ${user.name}`);
      router.replace(next.startsWith('/') ? next : '/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="text-[0.8rem] font-semibold text-brand">Welcome back</p>
      <h1 className="mt-1 text-[1.9rem] font-bold tracking-tight">Sign in to your warehouse</h1>
      <p className="mt-2 text-[0.92rem] opacity-60">Continue to shipments, receiving and dispatch operations.</p>
      <div className="mt-8 space-y-4">
        <AuthField label="Work email" type="email" autoComplete="email" placeholder="name@company.com" value={email} onChange={e => setEmail(e.target.value)} error={emailErr} />
        <div className="relative">
          <AuthField label="Password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)} error={passErr} />
          <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-[2.15rem] text-[#9aa0a9] hover:text-[#111318] dark:hover:text-white">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-red-soft px-3.5 py-2.5 text-[0.85rem] text-red">
          <AlertCircle size={16} /> {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" loading={busy} className="mt-6 w-full">
        Sign in to warehouse
      </Button>
      <p className="mt-5 text-center text-[0.86rem] opacity-70">
        New to FarmX Warehouse?{' '}
        <Link href="/signup" className="font-semibold text-brand underline-offset-2 hover:underline">
          Create account
        </Link>
      </p>
      {isMockMode() ? (
        <button type="button" onClick={() => (setEmail(MOCK_DEMO_LOGIN.email), setPassword(MOCK_DEMO_LOGIN.password))} className="mx-auto mt-6 block rounded-lg border border-dashed border-[#d6d3cc] px-3 py-1.5 text-[0.76rem] opacity-70 hover:opacity-100 dark:border-[#2a2f37]">
          Demo mode — fill {MOCK_DEMO_LOGIN.email} / {MOCK_DEMO_LOGIN.password}
        </button>
      ) : null}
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
