'use client';
import {useCallback, useEffect, useRef, useState} from 'react';

export type Status = 'loading' | 'success' | 'error';

/** Loads data from a repository call with loading / error / retry. */
export function useResource<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{status: Status; data?: T; error?: Error}>({status: 'loading'});
  const ref = useRef(load);
  ref.current = load;
  const run = useCallback(() => {
    let alive = true;
    setState(s => ({status: 'loading', data: s.data}));
    ref
      .current()
      .then(data => alive && setState({status: 'success', data}))
      .catch((error: Error) => alive && setState({status: 'error', error}));
    return () => {
      alive = false;
    };
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(run, deps);
  return {...state, retry: run};
}

/** True after the first client render (safe to read persisted stores). */
export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => setH(true), []);
  return h;
}

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Indian digit grouping: 1284560 → 12,84,560 */
export const fmt = (n: number) => n.toLocaleString('en-IN');
export const inr = (n: number) => `₹ ${n.toLocaleString('en-IN')}`;
