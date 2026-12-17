'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {AlertCircle} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {AuthField, AuthLayout} from '@/components/auth/AuthLayout';
import {Button} from '@/components/ui/primitives';
import {authRepository} from '@/repositories/auth.repository';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [touched, setTouched] = useState(false);
  const idErr = touched && identifier.trim().length < 3 ? 'Enter your work email or phone.' : undefined;

  return (
    <AuthLayout>
      <form
        noValidate
        onSubmit={async e => {
          e.preventDefault();
          setTouched(true);
          setError(undefined);
          if (identifier.trim().length < 3) return;
          setBusy(true);
          try {
            await authRepository.forgotPassword(identifier);
            router.push(`/reset-password?id=${encodeURIComponent(identifier.trim())}`);
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        }}>
        <h1 className="text-[1.9rem] font-bold tracking-tight">Forgot your password?</h1>
        <p className="mt-2 text-[0.92rem] opacity-60">Enter the email or phone of your FarmX account. If it exists, we send a 6-digit code to reset the password.</p>
        <div className="mt-8">
          <AuthField label="Work email or phone" autoComplete="username" value={identifier} onChange={e => setIdentifier(e.target.value)} error={idErr} />
        </div>
        {error ? (
          <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-red-soft px-3.5 py-2.5 text-[0.85rem] text-red">
            <AlertCircle size={16} /> {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" loading={busy} className="mt-6 w-full">
          Send reset code
        </Button>
        <p className="mt-5 text-center text-[0.86rem] opacity-70">
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Back to sign in
          </Link>
          {' · '}
          <Link href="/reset-password" className="font-semibold text-brand hover:underline">
            I already have a code
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
