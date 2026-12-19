import Link from 'next/link';
import {ChevronRight} from 'lucide-react';
import type {ReactNode} from 'react';
import {cn} from '@/lib/hooks';

/** A card that opens the screen behind its number. Without `href` it is a plain, unclickable box. */
export function CardLink({href, className, children}: {href?: string; className?: string; children: ReactNode}) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link href={href} className={cn('group/card relative transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-pop focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand', className)}>
      {children}
      <ChevronRight size={15} aria-hidden className="absolute right-2.5 bottom-2.5 text-ink-3 transition group-hover/card:translate-x-0.5 group-hover/card:text-brand" />
    </Link>
  );
}

/** A clickable line inside a card (label, value, …). */
export const rowLink = '-mx-2 rounded-lg px-2 transition hover:bg-muted hover:text-brand focus-visible:outline-2 focus-visible:outline-brand';
