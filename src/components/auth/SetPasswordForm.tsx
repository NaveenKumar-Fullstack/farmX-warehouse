'use client';
import {useState, type ReactNode} from 'react';
import {AlertCircle} from 'lucide-react';
import {errorMessage, isApiError} from '@/api/errors';
import {Button} from '@/components/ui/primitives';
import {PASSWORD_HINT, passwordProblem} from '@/lib/auth';
import {AuthField} from './AuthLayout';

/**
 * Account id (email / phone) + 6-digit code + new password, used by Reset password and Accept
 * invitation. Field errors from the backend (422 issues) are shown next to the fields.
 */
export function SetPasswordForm({
  idLabel,
  idType = 'text',
  initialId = '',
  title,
  intro,
  submitLabel,
  onSubmit,
  footer,
}: {
  idLabel: string;
  idType?: string;
  initialId?: string;
  title: string;
  intro: ReactNode;
  submitLabel: string;
  onSubmit: (v: {id: string; code: string; newPassword: string}) => Promise<void>;
  footer?: ReactNode;
}) {
  const [id, setId] = useState(initialId);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});

  const errs = {
    id: touched && id.trim().length < 3 ? `Enter your ${idLabel.toLowerCase()}.` : fields.identifier ?? fields.email,
    code: touched && !/^\d{6}$/.test(code) ? 'Enter the 6-digit code.' : fields.code,
    pw: (touched && passwordProblem(pw)) || fields.newPassword,
    pw2: touched && pw2 !== pw ? 'Passwords do not match.' : undefined,
  };

  return (
    <form
      noValidate
      onSubmit={async e => {
        e.preventDefault();
        setTouched(true);
        setError(undefined);
        setFields({});
        if (id.trim().length < 3 || !/^\d{6}$/.test(code) || passwordProblem(pw) || pw !== pw2) return;
        setBusy(true);
        try {
          await onSubmit({id: id.trim(), code, newPassword: pw});
        } catch (err) {
          if (isApiError(err)) setFields(err.fieldErrors());
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}>
      <h1 className="text-[1.9rem] font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-[0.92rem] opacity-60">{intro}</p>
      <div className="mt-8 space-y-4">
        <AuthField label={idLabel} type={idType} autoComplete="username" value={id} onChange={e => setId(e.target.value)} error={errs.id} />
        <AuthField label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} error={errs.code} />
        <div>
          <AuthField label="New password" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} error={errs.pw} />
          {!errs.pw ? <p className="mt-1 text-[0.76rem] opacity-60">{PASSWORD_HINT}</p> : null}
        </div>
        <AuthField label="Confirm new password" type="password" autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} error={errs.pw2} />
      </div>
      {error ? (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-xl bg-red-soft px-3.5 py-2.5 text-[0.85rem] text-red">
          <AlertCircle size={16} className="shrink-0" /> {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" loading={busy} className="mt-6 w-full">
        {submitLabel}
      </Button>
      {footer}
    </form>
  );
}
