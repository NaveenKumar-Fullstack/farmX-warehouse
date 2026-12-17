'use client';
import type {ReactNode} from 'react';
import {useCan} from '@/store/shell';

/**
 * Renders children only when the user holds `perm` (any of, when an array) at the warehouse in
 * scope. The backend still enforces every key; this only hides what would be refused.
 */
export function Can({perm, children, fallback = null}: {perm: string | readonly string[]; children: ReactNode; fallback?: ReactNode}) {
  const can = useCan();
  return <>{can(perm) ? children : fallback}</>;
}
