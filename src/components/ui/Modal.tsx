'use client';
import {useEffect, useRef, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import {cn} from '@/lib/hooks';

/** Centered dialog with backdrop, Esc to close, scroll lock and focus on open. */
export function Modal({open, onClose, children, className, label, dismissable = true}: {open: boolean; onClose: () => void; children: ReactNode; className?: string; label: string; dismissable?: boolean}) {
  const ref = useRef<HTMLDivElement>(null);
  // Latest close handler / dismissable flag, read by the key listener, so a parent that
  // passes a new onClose every render does not re-run the effect (which used to steal
  // focus from inputs inside the dialog on each keystroke).
  const latest = useRef({onClose, dismissable});
  latest.current = {onClose, dismissable};
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && latest.current.dismissable && latest.current.onClose();
    window.addEventListener('keydown', onKey);
    // focus the panel once on open, unless something inside (an autoFocus input) already has it
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  if (!open || typeof document === 'undefined') return null;
  // Portal to <body> so animated (transformed) page sections cannot trap the fixed overlay.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={label}>
      <button aria-label="Close" tabIndex={-1} className="fade-in absolute inset-0 bg-[#0b0d11]/55 backdrop-blur-[2px]" onClick={() => dismissable && onClose()} />
      <div ref={ref} tabIndex={-1} className={cn('pop-in relative max-h-[94vh] w-full overflow-hidden rounded-t-3xl bg-surface shadow-pop outline-none sm:rounded-3xl', className)}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ModalClose({onClick, className}: {onClick: () => void; className?: string}) {
  return (
    <button onClick={onClick} aria-label="Close" className={cn('grid size-9 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-ink', className)}>
      <X size={18} />
    </button>
  );
}

/** Renders children into <body> (drawers / overlays outside animated containers). */
export function Portal({children}: {children: ReactNode}) {
  return typeof document === 'undefined' ? null : createPortal(children, document.body);
}
