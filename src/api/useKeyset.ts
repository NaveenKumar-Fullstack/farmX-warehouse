'use client';
import {useState} from 'react';
import type {Page} from './types';
import {useLoad} from './useOp';

/** Keyset list (cursor + Load more): items accumulate across pages, reset when the filter changes. */
export function useKeyset<T>(load: (cursor: string | undefined, signal: AbortSignal) => Promise<Page<T>>, deps: unknown[]) {
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [acc, setAcc] = useState<{key: string; items: T[]}>({key: '', items: []});
  const depKey = JSON.stringify(deps);
  const cur = acc.key === depKey ? cursor : undefined;
  const res = useLoad(
    async sig => {
      const p = await load(cur, sig);
      setAcc(a => ({key: depKey, items: cur && a.key === depKey ? [...a.items, ...p.items] : p.items}));
      return p;
    },
    [depKey, cur],
  );
  const items = acc.key === depKey ? acc.items : [];
  return {
    ...res,
    items,
    next: res.data?.meta?.nextCursor ?? null,
    loadMore: () => res.data?.meta?.nextCursor && setCursor(res.data.meta.nextCursor),
    reload: () => {
      setCursor(undefined);
      setAcc({key: '', items: []});
      res.retry();
    },
  };
}
