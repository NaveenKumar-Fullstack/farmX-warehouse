'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense} from 'react';
import {AuthLayout} from '@/components/auth/AuthLayout';
import {SetPasswordForm} from '@/components/auth/SetPasswordForm';
import {authRepository} from '@/repositories/auth.repository';
import {toast} from '@/store';

/** D10: staff accounts are created by an admin invitation only; there is no self sign-up. */
function AcceptForm() {
  const router = useRouter();
  const email = useSearchParams().get('email') ?? '';
  return (
    <SetPasswordForm
      idLabel="Work email"
      idType="email"
      initialId={email}
      title="Accept invitation"
      intro="Your admin invited you to FarmX Warehouse. Enter the 6-digit code from the invitation and set your password."
      submitLabel="Accept and set password"
      onSubmit={async v => {
        await authRepository.acceptInvitation({email: v.id.toLowerCase(), code: v.code, newPassword: v.newPassword});
        toast.success('Invitation accepted', 'Sign in to continue.');
        router.replace('/login');
      }}
      footer={
        <p className="mt-5 text-center text-[0.86rem] opacity-70">
          Already set up?{' '}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      }
    />
  );
}

export default function AcceptInvitationPage() {
  return (
    <AuthLayout>
      <Suspense>
        <AcceptForm />
      </Suspense>
    </AuthLayout>
  );
}
