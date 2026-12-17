'use client';
/**
 * One write intent (a form or a button) with the Prompt 01 rules: one Idempotency-Key per intent
 * (kept for retries until it succeeds), button busy while in flight, 409 / 412 → reload + toast,
 * 422 → field errors from details.issues, 429 → disabled until Retry-After, outcomeUnknown →
 * re-read before any retry (the same key is reused, so a retry cannot create a second record).
 */
import {useRef, useState} from 'react';
import {errorMessage, isApiError} from '@/api/errors';
import {idempotencyScope} from '@/api/idempotency';
import {toast} from '@/store';

export function useWrite() {
  const scope = useRef(idempotencyScope());
  const [busy, setBusy] = useState(false);
  const [coolUntil, setCoolUntil] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function run<T>(fn: (idempotencyKey: string) => Promise<T>, o: {success?: string; reload?: () => void; /** Return true when the page handled this error itself (e.g. a 409 with its own message). */ onError?: (e: unknown) => boolean} = {}): Promise<T | undefined> {
    if (busy || Date.now() < coolUntil) return undefined;
    setBusy(true);
    setFieldErrors({});
    try {
      const r = await fn(scope.current.key());
      scope.current.done();
      if (o.success) toast.success(o.success);
      return r;
    } catch (e) {
      if (o.onError?.(e)) {
        if (!(isApiError(e) && e.outcomeUnknown)) scope.current.done();
        return undefined;
      }
      if (isApiError(e) && (e.status === 409 || e.status === 412)) {
        scope.current.done();
        toast.error('Changed by someone else', `${e.message} The latest data has been reloaded.`);
        o.reload?.();
      } else if (isApiError(e) && e.status === 422) {
        setFieldErrors(e.fieldErrors());
        toast.error('Check the highlighted fields', e.message);
      } else if (isApiError(e) && e.status === 429) {
        const ms = e.retryAfterMs ?? 5000;
        setCoolUntil(Date.now() + ms);
        setTimeout(() => setCoolUntil(0), ms);
        toast.error('Too many requests', errorMessage(e));
      } else if (isApiError(e) && e.outcomeUnknown) {
        toast.error('Not sure it was saved', 'The connection dropped. The latest data has been reloaded; check it before trying again.');
        o.reload?.();
      } else {
        scope.current.done();
        toast.error('Could not save', errorMessage(e));
      }
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  return {run, busy: busy || coolUntil > 0, fieldErrors, setFieldErrors};
}
