'use client';
import {useCallback, useEffect, useRef, useState} from 'react';
import {isAbort} from './errors';

export type LoadStatus = 'loading' | 'success' | 'error';

/**
 * Loads `load(signal)` with loading / error / retry; the previous call is aborted when deps
 * change or the component unmounts. Keeps the last data while reloading.
 */
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{status: LoadStatus; data?: T; error?: unknown}>({status: 'loading'});
  const ref = useRef(load);
  ref.current = load;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setState(s => ({status: 'loading', data: s.data}));
    ref
      .current(ctrl.signal)
      .then(data => !ctrl.signal.aborted && setState({status: 'success', data}))
      .catch(error => !ctrl.signal.aborted && !isAbort(error) && setState(s => ({status: 'error', error, data: s.data})));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const retry = useCallback(() => setTick(t => t + 1), []);
  return {...state, retry};
}
