/**
 * Legacy fetch + mock helpers. New code uses `@/api` (client, callOp). Prompt 16 deletes this file.
 */
import {API_BASE_URL, isMockMode} from '@/constants/api';

export const wait = (ms = 350) => new Promise<void>(r => setTimeout(r, ms));
export const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
/** @deprecated Mock data. Use `callOp` from `@/api/op`. Prompt 16 deletes this. */
export const mock = async <T,>(v: T, ms?: number) => (await wait(ms), clone(v));

/** @deprecated Cookie-only fetch without the envelope. Use `api` / `callOp` from `@/api`. */
export async function get<T>(path: string, query?: Record<string, string>): Promise<T> {
  const qs = query ? `?${new URLSearchParams(query)}` : '';
  const res = await fetch(`${API_BASE_URL}${path}${qs}`, {credentials: 'include', headers: {Accept: 'application/json'}});
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}
/** @deprecated Cookie-only fetch without the envelope. Use `api` / `callOp` from `@/api`. */
export async function post<T>(path: string, body: unknown, method: 'POST' | 'PUT' | 'DELETE' = 'POST'): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {method, credentials: 'include', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? `Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

/** @deprecated Mock value in mock mode, GET in api mode. Use `callOp`. Prompt 16 deletes this. */
export const pick = <T,>(mockValue: T, path: string, query?: Record<string, string>) => (isMockMode() ? mock(mockValue) : get<T>(path, query));

/**
 * Mock "database" that survives page reloads in this browser tab (sessionStorage),
 * so demo edits don't vanish on refresh. Call `save()` after every mutation.
 * Real API mode never touches it.
 * @deprecated Prompt 16 deletes this.
 */
export function mockDb<T extends object>(key: string, init: () => T): {db: T; save: () => void} {
  const k = `farmx.wms.mock.${key}`;
  let db = init();
  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(k);
      if (raw) db = {...db, ...(JSON.parse(raw) as T)};
    } catch {
      /* private mode / quota — fall back to fresh data */
    }
  }
  const save = () => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem(k, JSON.stringify(db));
    } catch {
      /* ignore */
    }
  };
  return {db, save};
}
