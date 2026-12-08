'use client';
import type {ReactNode} from 'react';
import {Loader2, X} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';

/** Grey read-only / editable field shell used by every Figma "field modal". */
export const fieldCls = 'flex min-h-11 w-full items-center rounded-lg border border-line bg-surface-2 px-4 text-[0.98rem] text-ink outline-none focus:border-brand';

export function FlowField({label, required, children}: {label: string; required?: boolean; children: ReactNode}) {
  return (
    <div>
      <p className="mb-2 text-[0.95rem] font-semibold">
        {label}
        {required ? ' *' : ''}
      </p>
      {typeof children === 'string' ? <div className={fieldCls}>{children}</div> : children}
    </div>
  );
}

/**
 * The Figma gate modal: title, close square, subtitle, a stack of labelled fields,
 * an inline error and a Cancel + primary action row.
 */
export function FieldModal({
  open,
  title,
  sub,
  children,
  primary,
  onPrimary,
  onClose,
  busy,
  error,
  disabled,
  tone = 'brand',
  secondary,
}: {
  open: boolean;
  title: string;
  sub?: ReactNode;
  children: ReactNode;
  primary: string;
  onPrimary: () => void;
  onClose: () => void;
  busy?: boolean;
  error?: string;
  disabled?: boolean;
  tone?: 'brand' | 'red';
  /** Optional outline action between Cancel and the primary button (e.g. W8.11 "Scan mismatch"). */
  secondary?: {label: string; onClick: () => void; disabled?: boolean};
}) {
  const close = () => !busy && onClose();
  return (
    <Modal open={open} onClose={close} label={title} className="max-w-[710px]" dismissable={!busy}>
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[clamp(1.35rem,2.4vw,1.65rem)] leading-tight font-semibold tracking-tight">{title}</h2>
            {sub ? <p className="mt-3 text-[0.98rem] text-ink-2">{sub}</p> : null}
          </div>
          <button onClick={close} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
            <X size={15} strokeWidth={3} />
          </button>
        </div>
        <div className="mt-5 space-y-5">{children}</div>
        {error ? (
          <p role="alert" className="mt-4 rounded-lg bg-red-soft px-3 py-2 text-[0.88rem] font-medium text-red">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button onClick={close} disabled={busy} className="h-11 min-w-[150px] flex-1 rounded-lg bg-surface-2 px-5 font-semibold hover:bg-muted disabled:opacity-50 sm:flex-none">
            Cancel
          </button>
          {secondary ? (
            <button onClick={secondary.onClick} disabled={busy || secondary.disabled} className="h-11 min-w-[150px] flex-1 rounded-lg border border-line bg-surface px-5 font-semibold transition hover:border-brand hover:text-brand disabled:opacity-50 sm:flex-none">
              {secondary.label}
            </button>
          ) : null}
          <button
            onClick={onPrimary}
            disabled={busy || disabled}
            className={cn(
              'inline-flex h-11 min-w-[230px] flex-[2] items-center justify-center gap-2 rounded-lg px-5 font-semibold text-white transition hover:brightness-105 disabled:opacity-60 sm:flex-none',
              tone === 'red' ? 'bg-red' : 'bg-brand shadow-[0_8px_20px_-10px_var(--brand)]',
            )}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : null}
            {primary}
          </button>
        </div>
      </div>
    </Modal>
  );
}
