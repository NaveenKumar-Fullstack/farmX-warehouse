'use client';
import {CheckCircle2, Info, X, XCircle} from 'lucide-react';
import {useToasts} from '@/store';

export function Toaster() {
  const {toasts, dismiss} = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-3 top-3 z-[100] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:top-5" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className="rise pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-pop sm:w-96">
          {t.kind === 'success' ? <CheckCircle2 className="text-green" size={20} /> : t.kind === 'error' ? <XCircle className="text-red" size={20} /> : <Info className="text-blue" size={20} />}
          <div className="min-w-0 flex-1">
            <p className="text-[0.9rem] font-semibold">{t.title}</p>
            {t.message ? <p className="mt-0.5 text-[0.84rem] text-ink-2">{t.message}</p> : null}
          </div>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-ink-3 hover:text-ink">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
