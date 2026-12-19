'use client';
import {RotateCcw} from 'lucide-react';

/** Shown when a screen crashes: the rest of the panel keeps working and the user can retry. */
export function ScreenError({reset, digest}: {reset: () => void; digest?: string}) {
  return (
    <div role="alert" className="mx-auto mt-16 max-w-md rounded-[20px] border border-line bg-surface p-8 text-center shadow-card">
      <h1 className="text-[1.3rem] font-bold tracking-tight">This screen could not be shown</h1>
      <p className="mt-2 text-[0.9rem] text-ink-2">Your data is safe. Open it again, or use the menu to go to another screen.</p>
      {digest ? <p className="mt-2 text-[0.76rem] text-ink-3">Reference: {digest}</p> : null}
      <button type="button" onClick={reset} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-6 text-[0.92rem] font-semibold text-white hover:brightness-105">
        <RotateCcw size={16} /> Try again
      </button>
    </div>
  );
}
