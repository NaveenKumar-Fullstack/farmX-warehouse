'use client';
import {Check} from 'lucide-react';
import {cn} from '@/lib/hooks';

/** Numbered step header (1 ── 2 ── 3) used by the wizards. */
export function Stepper({steps, step, onJump, compact}: {steps: readonly string[]; step: number; onJump?: (i: number) => void; compact?: boolean}) {
  return (
    <ol className={cn('flex items-center gap-2 rounded-2xl border border-line bg-surface shadow-card', compact ? 'px-3 py-2.5 sm:px-5' : 'px-3 py-3 sm:px-6 sm:py-4')}>
      {steps.map((label, i) => {
        const done = i < step;
        const active = i === step;
        return (
          <li key={label} className={cn('flex items-center gap-2', i < steps.length - 1 && 'flex-1')}>
            <button type="button" disabled={!onJump || i > step} onClick={() => onJump?.(i)} aria-current={active ? 'step' : undefined} className="flex shrink-0 items-center gap-2.5 text-left disabled:cursor-default">
              <span className={cn('grid size-7 place-items-center rounded-full text-[0.85rem] font-semibold transition', i <= step ? 'brand-gradient text-white shadow-[0_6px_14px_-6px_var(--brand)]' : 'bg-blue-soft text-ink-2')}>
                {done ? <Check size={14} strokeWidth={3} /> : i + 1}
              </span>
              <span className="hidden sm:block">
                <span className={cn('block text-[0.92rem] leading-tight font-medium', i <= step ? 'text-ink' : 'text-ink-2')}>{label}</span>
                <span className={cn('block text-[0.72rem]', active ? 'font-medium text-brand' : 'text-ink-3')}>{done ? 'Completed' : active ? 'In Progress' : 'Pending'}</span>
              </span>
            </button>
            {i < steps.length - 1 ? (
              <span className="relative h-0.5 flex-1 overflow-hidden rounded bg-line-strong">
                <span className="absolute inset-y-0 left-0 bg-brand transition-[width] duration-500" style={{width: done ? '100%' : active ? '45%' : '0%'}} />
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
