'use client';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Check, ChevronDown} from 'lucide-react';
import {cn} from '@/lib/hooks';

/** Closes on outside click and Escape. */
export function useClickAway<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const on = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', on);
    document.addEventListener('keydown', key);
    return () => (document.removeEventListener('mousedown', on), document.removeEventListener('keydown', key));
  }, [open, close]);
  return ref;
}

export type Option<K extends string> = {id: K; label: string; hint?: string};

/**
 * Button + menu (selectors like "Main Warehouse", "Today", date range).
 * `trigger` replaces the default label button when a screen needs its own look.
 */
export function Dropdown<K extends string>({
  value,
  options,
  onChange,
  icon,
  label,
  className,
  menuClassName,
  align = 'left',
  ariaLabel,
}: {
  value?: K;
  options: readonly Option<K>[];
  onChange: (id: K) => void;
  icon?: ReactNode;
  label?: ReactNode;
  className?: string;
  menuClassName?: string;
  align?: 'left' | 'right';
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useClickAway<HTMLDivElement>(open, () => setOpen(false));
  const current = options.find(o => o.id === value);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className={cn('inline-flex h-10 items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 text-[0.88rem] font-medium text-ink shadow-card hover:border-line-strong', className)}>
        {icon}
        <span className="truncate">{label ?? current?.label}</span>
        <ChevronDown size={15} className={cn('shrink-0 text-ink-3 transition', open && 'rotate-180')} />
      </button>
      {open ? (
        <ul role="listbox" className={cn('rise absolute top-full z-40 mt-2 min-w-full w-max max-w-[18rem] rounded-2xl border border-line bg-surface p-1.5 shadow-pop', align === 'right' ? 'right-0' : 'left-0', menuClassName)}>
          {options.map(o => (
            <li key={o.id}>
              <button
                type="button"
                role="option"
                aria-selected={o.id === value}
                onClick={() => (onChange(o.id), setOpen(false))}
                className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[0.86rem] hover:bg-muted', o.id === value && 'bg-brand-soft')}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{o.label}</span>
                  {o.hint ? <span className="block truncate text-[0.76rem] text-ink-3">{o.hint}</span> : null}
                </span>
                {o.id === value ? <Check size={15} className="text-brand" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
