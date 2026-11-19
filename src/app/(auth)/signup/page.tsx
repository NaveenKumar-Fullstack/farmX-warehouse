'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {AlertCircle} from 'lucide-react';
import {AuthField, AuthLayout} from '@/components/auth/AuthLayout';
import {Button} from '@/components/ui/primitives';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast, useAuth} from '@/store';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SignupPage() {
  const router = useRouter();
  const login = useAuth(s => s.login);
  const [form, setForm] = useState({name: '', email: '', password: ''});
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const errs = {
    name: form.name.trim().length < 2 ? 'Enter your full name.' : undefined,
    email: !EMAIL_RE.test(form.email.trim()) ? 'Enter a valid work email.' : undefined,
    password: form.password.length < 8 ? 'Use at least 8 characters.' : !/\d/.test(form.password) ? 'Add at least one number.' : undefined,
  };
  const valid = !errs.name && !errs.email && !errs.password;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({...f, [k]: e.target.value}));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(undefined);
    if (!valid) return;
    setBusy(true);
    try {
      const {user} = await warehouseRepository.signup(form);
      login(user);
      toast.success('Warehouse access created', `Welcome, ${user.name}`);
      router.replace('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate>
        <p className="text-[0.8rem] font-semibold text-brand">Create account</p>
        <h1 className="mt-1 text-[1.9rem] font-bold tracking-tight">Set up your warehouse access</h1>
        <p className="mt-2 text-[0.92rem] opacity-60">Use your work email. Your site admin approves access to each FarmX node.</p>
        <div className="mt-8 space-y-4">
          <AuthField label="Full name" autoComplete="name" placeholder="Rajesh Sharma" value={form.name} onChange={set('name')} error={touched ? errs.name : undefined} />
          <AuthField label="Work email" type="email" autoComplete="email" placeholder="name@company.com" value={form.email} onChange={set('email')} error={touched ? errs.email : undefined} />
          <AuthField label="Password" type="password" autoComplete="new-password" placeholder="Minimum 8 characters" value={form.password} onChange={set('password')} error={touched ? errs.password : undefined} />
        </div>
        {error ? (
          <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-red-soft px-3.5 py-2.5 text-[0.85rem] text-red">
            <AlertCircle size={16} /> {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" loading={busy} className="mt-6 w-full">
          Create warehouse account
        </Button>
        <p className="mt-5 text-center text-[0.86rem] opacity-70">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
