'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {cn} from '@/lib/hooks';

/** Alerts ↔ Orders switch (both Figma "Alerts" variants). */
export function AlertsSwitch() {
  const p = usePathname();
  return (
    <div className="mb-4 inline-flex rounded-xl border border-line bg-surface p-1 text-[0.84rem] font-semibold">
      {[
        ['Operational alerts', '/alerts'],
        ['Order alerts', '/alerts/orders'],
      ].map(([l, h]) => (
        <Link key={h} href={h!} aria-current={p === h ? 'page' : undefined} className={cn('rounded-lg px-3 py-1.5', p === h ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:text-ink')}>
          {l}
        </Link>
      ))}
    </div>
  );
}
