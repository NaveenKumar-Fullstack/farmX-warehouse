/**
 * Order-fulfilment operations (FEFO, processing, dispatch, delivered, fulfilled,
 * exceptions, routing, split, ATP, compliance, hold, scheduled, bulk, payments).
 * Each screen owns one key of MOCK_OPS; it is loaded and saved whole
 * (GET / PUT ENDPOINTS.OPS(key)). Mock data persists in sessionStorage.
 */
'use client';
import {useCallback, useEffect, useState} from 'react';
import {ENDPOINTS, isMockMode} from '@/constants/api';
import {MOCK_OPS} from '@/constants/mockData';
import {useResource} from '@/lib/hooks';
import {clone, get, mock, mockDb, post, wait} from './http';

export type OpsDb = typeof MOCK_OPS;
export type OpsKey = keyof OpsDb;

const {db, save} = mockDb('ops-v1', () => clone(MOCK_OPS));

export const ops = {
  load: <K extends OpsKey>(key: K): Promise<OpsDb[K]> => (isMockMode() ? mock(db[key], 300) : get<OpsDb[K]>(ENDPOINTS.OPS(key))),
  save: async <K extends OpsKey>(key: K, value: OpsDb[K]): Promise<OpsDb[K]> => {
    if (!isMockMode()) return post<OpsDb[K]>(ENDPOINTS.OPS(key), value, 'PUT');
    await wait(80);
    db[key] = clone(value);
    save();
    return clone(value);
  },
};

/** Load one screen's data and update it (each update is saved). */
export function useOps<K extends OpsKey>(key: K) {
  const res = useResource(() => ops.load(key), [key]);
  const [data, setData] = useState<OpsDb[K]>();
  useEffect(() => {
    if (res.data) setData(res.data);
  }, [res.data]);
  const update = useCallback(
    (fn: (d: OpsDb[K]) => OpsDb[K]) => {
      setData(prev => {
        if (!prev) return prev;
        const next = fn(structuredClone(prev));
        void ops.save(key, next);
        return next;
      });
    },
    [key],
  );
  return {data, update, status: res.status, error: res.error, retry: res.retry};
}
