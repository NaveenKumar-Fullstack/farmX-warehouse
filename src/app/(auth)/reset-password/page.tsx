'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense} from 'react';
import {AuthLayout} from '@/components/auth/AuthLayout';
import {SetPasswordForm} from '@/components/auth/SetPasswordForm';
import {authRepository} from '@/repositories/auth.repository';
import {toast} from '@/store';

function ResetForm() {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  return (
    <SetPasswordForm
      idLabel="Work email or phone"
      initialId={id}
      title="Reset password"
      intro="Enter the 6-digit code we sent you and choose a new password. Every other device is signed out."
      submitLabel="Reset password"
      onSubmit={async v => {
        await authRepository.resetPassword({identifier: v.id, code: v.code, newPassword: v.newPassword});
        toast.success('Password changed', 'Sign in with your new password.');
        router.replace('/login');
      }}
      footer={
        <p className="mt-5 text-center text-[0.86rem] opacity-70">
          <Link href="/forgot-password" className="font-semibold text-brand hover:underline">
            Send a new code
          </Link>
          {' · '}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Back to sign in
          </Link>
        </p>
      }
    />
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthLayout>
  );
}
