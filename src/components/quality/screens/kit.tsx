'use client';
/** Small building blocks shared by the nine Module 09 screens (lists, detail modals, reason forms). */
import {useState, type ReactNode} from 'react';
import type {Page} from '@/api/types';
import {useKeyset} from '@/api/useKeyset';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Empty} from '../QualityFlow';

export {useKeyset, useWrite};

/** Loading / error / empty around a keyset list, plus its Load more footer. */
export function KeyList<T>({res, empty, children}: {res: ReturnType<typeof useKeyset<T>>; empty: string; children: (items: T[]) => ReactNode}) {
  if (res.status === 'error' && res.items.length === 0) return <ApiErrorState error={res.error} onRetry={res.reload} />;
  if (res.status === 'loading' && res.items.length === 0) return <Empty>Loading…</Empty>;
  if (res.items.length === 0) return <Empty>{empty}</Empty>;
  return (
    <>
      {children(res.items)}
      <Pager meta={res.data?.meta} page={1} limit={20} onLoadMore={res.loadMore} loading={res.status === 'loading'} />
    </>
  );
}

/** Same for a single read (useLoad result). */
export function Loaded<T>({res, children, empty}: {res: {status: string; data?: T; error?: unknown; retry: () => void}; children: (d: T) => ReactNode; empty?: string}) {
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (res.data === undefined || res.data === null) return <Empty>{res.status === 'loading' ? 'Loading…' : (empty ?? 'Nothing to show.')}</Empty>;
  return <>{children(res.data)}</>;
}

/** A page list (page + meta.total) helper type. */
export type PageRes<T> = {
  status: string;
  data?: Page<T>;
  error?: unknown;
  retry: () => void;
};

/** Detail modal: title, close, scrollable body, footer actions. */
export function DetailModal({open, title, sub, onClose, children, actions, wide}: {open: boolean; title: string; sub?: ReactNode; onClose: () => void; children: ReactNode; actions?: ReactNode; wide?: boolean}) {
  return (
    <Modal open={open} onClose={onClose} label={title} className={wide ? 'max-w-[1000px]' : 'max-w-[780px]'}>
      <div className="thin-scroll max-h-[92vh] overflow-y-auto p-5 sm:p-6">
        <div className="mb-4 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.35rem] leading-tight font-semibold tracking-tight">{title}</h2>
            {sub ? <div className="mt-1 text-[0.8rem] text-ink-2">{sub}</div> : null}
          </div>
          <ModalClose onClick={onClose} />
        </div>
        <div className="space-y-4">{children}</div>
        {actions ? <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">{actions}</div> : null}
      </div>
    </Modal>
  );
}

/** Field errors of a 422 as one line (keys are body paths). */
export const errorsText = (e: Record<string, string>) => {
  const v = Object.entries(e).map(([k, m]) => `${k.replace(/^body\./, '')}: ${m}`);
  return v.length ? v.join(' · ') : undefined;
};

/**
 * One reason / note form for a write (reject, cancel, close, escalate…). `submit(text, key)` runs inside useWrite,
 * so the button is busy while in flight and 409 / 422 / 429 / outcomeUnknown follow the shared rules.
 */
export function ReasonModal({
  open,
  title,
  sub,
  label = 'Reason',
  min = 5,
  optional,
  primary,
  tone,
  onClose,
  submit,
  success,
  reload,
  children,
}: {
  open: boolean;
  title: string;
  sub?: ReactNode;
  label?: string;
  min?: number;
  optional?: boolean;
  primary: string;
  tone?: 'brand' | 'red';
  onClose: () => void;
  submit: (text: string, idempotencyKey: string) => Promise<unknown>;
  success: string;
  reload: () => void;
  children?: ReactNode;
}) {
  const w = useWrite();
  const [text, setText] = useState('');
  const short = !optional && text.trim().length < min;
  return (
    <FieldModal
      open={open}
      title={title}
      sub={sub}
      primary={primary}
      tone={tone}
      busy={w.busy}
      disabled={short}
      error={errorsText(w.fieldErrors)}
      onClose={() => (setText(''), onClose())}
      onPrimary={async () => {
        const r = await w.run(k => submit(text.trim(), k), {
          success,
          reload,
        });
        if (r !== undefined) {
          setText('');
          onClose();
          reload();
        }
      }}>
      {children}
      <FlowField label={label} required={!optional}>
        <textarea value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={500} className={`${fieldCls} py-2`} placeholder={optional ? 'Optional' : `At least ${min} characters`} />
      </FlowField>
    </FieldModal>
  );
}

/** Plain labelled input. */
export function Input({
  label,
  value,
  onChange,
  type = 'text',
  required,
  placeholder,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  error?: string;
}) {
  return (
    <FlowField label={label} required={required}>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={fieldCls} aria-invalid={!!error} />
      {error ? <span className="mt-1 block text-[0.74rem] text-red">{error}</span> : null}
    </FlowField>
  );
}
export function Select({label, value, onChange, options, required}: {label: string; value: string; onChange: (v: string) => void; options: readonly (string | {value: string; label: string})[]; required?: boolean}) {
  return (
    <FlowField label={label} required={required}>
      <select value={value} onChange={e => onChange(e.target.value)} className={fieldCls}>
        {options.map(o =>
          typeof o === 'string' ? (
            <option key={o} value={o}>
              {o || '—'}
            </option>
          ) : (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ),
        )}
      </select>
    </FlowField>
  );
}

/** Small filter select for card headers. */
export function MiniFilter({value, onChange, options, label}: {value: string; onChange: (v: string) => void; options: readonly {value: string; label: string}[]; label: string}) {
  return (
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]">
      {options.map(o => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export const num = (v: string) => (v.trim() === '' ? undefined : Number(v));
export const shortId = (id: string | null | undefined) => (id ? `${id.slice(0, 8)}…` : '—');
export const todayYmd = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
export const addDaysYmd = (ymd: string, d: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
