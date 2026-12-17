/**
 * The ONE HTTP client of the panel. Every repository calls the backend through it.
 *
 * - Same origin: `/v1/*` is proxied to the gateway by next.config.ts (NEXT_PUBLIC_API_BASE_URL).
 * - Bearer access token from `session` (memory only); a 401 → one shared refresh → exactly one
 *   replay with the same body and the same Idempotency-Key. A failed refresh ends the session.
 * - Unwraps `{success, data, meta}`; failures throw `ApiError`.
 * - 30 s timeout combined with the caller's AbortSignal.
 * - ETag (`etag` → If-None-Match, 304 = notModified), `ifMatch` → If-Match, 429 Retry-After.
 * - `responseType: 'file'` → blob + filename, or `{url}` when the backend answers JSON.
 */
import {ApiError} from './errors';
import {ADMIN_WEB_HEADER, type Session, session as appSession} from './session';
import type {ApiResult, FileResult, Page, PageMeta, Query} from './types';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  query?: Query;
  /** JSON-serialised unless FormData / Blob / URLSearchParams / string. */
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  idempotencyKey?: string;
  /** Optimistic concurrency: the ETag you read. 412 → someone changed it first. */
  ifMatch?: string;
  /** Conditional GET: the ETag you hold; 304 → `notModified`. */
  etag?: string;
  headers?: Record<string, string>;
  /** false = no Bearer token and no refresh (login, forgot password …). */
  auth?: boolean;
  responseType?: 'json' | 'file';
}

export interface ClientOptions {
  baseUrl?: string;
  session?: Session;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT = 30_000;
/** Cookie session routes need the CSRF header the auth-service checks. */
const COOKIE_ROUTES = '/v1/auth/auth/admin/session';

export function buildQuery(q?: Query): string {
  if (!q) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) v.forEach(x => p.append(k, String(x)));
    else p.append(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** `filename*=UTF-8''…` or `filename="…"` of a Content-Disposition header. */
export function filenameOf(disposition: string | null, fallback = 'download'): string {
  if (!disposition) return fallback;
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(disposition);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''));
    } catch {
      /* fall through */
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/.exec(disposition);
  return plain ? plain[1].trim() : fallback;
}

/** Retry-After: seconds or an HTTP date → ms (null when absent). */
export function retryAfterMs(value: string | null, now = Date.now()): number | null {
  if (!value) return null;
  const n = Number(value);
  if (Number.isFinite(n)) return Math.max(0, n * 1000);
  const at = Date.parse(value);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

const isRawBody = (b: unknown) =>
  typeof b === 'string' || (typeof FormData !== 'undefined' && b instanceof FormData) || (typeof Blob !== 'undefined' && b instanceof Blob) || b instanceof URLSearchParams || b instanceof ArrayBuffer;

export function createClient(opts: ClientOptions = {}) {
  const baseUrl = (opts.baseUrl ?? '').replace(/\/+$/, '');
  const sess = opts.session ?? appSession;
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const defaultTimeout = opts.timeoutMs ?? DEFAULT_TIMEOUT;

  async function send(method: Method, url: string, init: RequestInit, o: RequestOptions, token: string | null): Promise<Response> {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const timeoutMs = o.timeoutMs ?? defaultTimeout;
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, timeoutMs);
    const onAbort = () => ctrl.abort();
    if (o.signal) {
      if (o.signal.aborted) ctrl.abort();
      else o.signal.addEventListener('abort', onAbort, {once: true});
    }
    const write = method !== 'GET';
    try {
      return await doFetch(url, {...init, headers, signal: ctrl.signal});
    } catch (e) {
      if (timedOut) throw new ApiError({status: 0, code: 'TIMEOUT', message: `No answer within ${Math.round(timeoutMs / 1000)} s`, outcomeUnknown: write});
      if (o.signal?.aborted) throw new ApiError({status: 0, code: 'ABORTED', message: 'Request cancelled'});
      throw new ApiError({status: 0, code: 'NETWORK_ERROR', message: (e as Error)?.message || 'Network error', outcomeUnknown: write});
    } finally {
      clearTimeout(timer);
      o.signal?.removeEventListener('abort', onAbort);
    }
  }

  async function toError(res: Response, method: Method): Promise<ApiError> {
    const requestId = res.headers.get('x-request-id');
    const body = (await res
      .clone()
      .json()
      .catch(() => null)) as {error?: {code?: string; message?: string; details?: unknown; requestId?: string}; message?: string} | null;
    const e = body?.error;
    const gatewayGap = method !== 'GET' && (res.status === 502 || res.status === 504);
    return new ApiError({
      status: res.status,
      code: e?.code ?? (res.status === 404 ? 'NOT_FOUND' : res.status === 429 ? 'RATE_LIMITED' : `HTTP_${res.status}`),
      message: e?.message ?? body?.message ?? (res.statusText || `Request failed (${res.status})`),
      details: e?.details,
      requestId: e?.requestId ?? requestId,
      outcomeUnknown: gatewayGap,
      retryAfterMs: retryAfterMs(res.headers.get('retry-after')),
    });
  }

  async function request<T, M = PageMeta>(method: Method, path: string, o: RequestOptions = {}): Promise<ApiResult<T, M>> {
    const url = `${baseUrl}${path}${buildQuery(o.query)}`;
    const headers: Record<string, string> = {Accept: o.responseType === 'file' ? '*/*' : 'application/json', ...o.headers};
    let body: BodyInit | undefined;
    if (o.body !== undefined) {
      if (isRawBody(o.body)) body = o.body as BodyInit;
      else {
        body = JSON.stringify(o.body);
        headers['Content-Type'] = 'application/json';
      }
    }
    if (o.idempotencyKey) headers['Idempotency-Key'] = o.idempotencyKey;
    if (o.ifMatch) headers['If-Match'] = o.ifMatch;
    if (o.etag) headers['If-None-Match'] = o.etag;
    if (path.startsWith(COOKIE_ROUTES)) headers[ADMIN_WEB_HEADER] = '1';
    // Built once: the replay after a refresh sends the very same body and Idempotency-Key.
    const init: RequestInit = {method, headers, body, credentials: 'include'};

    const useAuth = o.auth !== false;
    let token = useAuth ? await sess.ensure() : null;
    if (useAuth && token === null) {
      sess.expire();
      throw new ApiError({status: 401, code: 'SESSION_EXPIRED', message: 'Sign in again'});
    }
    let res = await send(method, url, init, o, token);
    if (res.status === 401 && useAuth) {
      const refreshed = await sess.refresh();
      if (!refreshed) {
        sess.expire();
        throw await toError(res, method);
      }
      token = sess.token();
      res = await send(method, url, init, o, token);
      if (res.status === 401) {
        sess.expire();
        throw await toError(res, method);
      }
    }

    const requestId = res.headers.get('x-request-id');
    const etag = res.headers.get('etag');
    const base = {status: res.status, etag, requestId, headers: res.headers};
    if (res.status === 304) return {...base, data: undefined as T, notModified: true};
    if (!res.ok) throw await toError(res, method);
    if (res.status === 204 || res.headers.get('content-length') === '0') return {...base, data: undefined as T, notModified: false};

    const type = res.headers.get('content-type') ?? '';
    if (o.responseType === 'file') {
      if (type.includes('application/json')) {
        const j = (await res.json()) as {data?: {url?: string; filename?: string; fileName?: string}; url?: string};
        const d = j.data ?? (j as {url?: string; filename?: string});
        const fileUrl = d?.url;
        if (!fileUrl) throw new ApiError({status: res.status, code: 'NO_FILE', message: 'The server returned no file', requestId});
        const file: FileResult = {kind: 'url', url: fileUrl, filename: (d as {filename?: string}).filename ?? (d as {fileName?: string}).fileName};
        return {...base, data: file as T, notModified: false};
      }
      const blob = await res.blob();
      const file: FileResult = {kind: 'blob', blob, filename: filenameOf(res.headers.get('content-disposition'), path.split('/').pop() || 'download'), contentType: type};
      return {...base, data: file as T, notModified: false};
    }
    if (!type.includes('json')) return {...base, data: (await res.text()) as T, notModified: false};
    const json = (await res.json()) as {success?: boolean; data?: T; meta?: M; error?: unknown};
    if (json && typeof json === 'object' && 'success' in json) {
      if (json.success === false) throw await toError(new Response(JSON.stringify(json), {status: res.status >= 400 ? res.status : 500, headers: res.headers}), method);
      return {...base, data: json.data as T, meta: json.meta, notModified: false};
    }
    return {...base, data: json as T, notModified: false};
  }

  const data = <T,>(method: Method) => async (path: string, o?: RequestOptions) => (await request<T>(method, path, o)).data;

  return {
    request,
    get: <T,>(path: string, o?: RequestOptions) => data<T>('GET')(path, o),
    post: <T,>(path: string, body?: unknown, o?: RequestOptions) => data<T>('POST')(path, {...o, body}),
    put: <T,>(path: string, body?: unknown, o?: RequestOptions) => data<T>('PUT')(path, {...o, body}),
    patch: <T,>(path: string, body?: unknown, o?: RequestOptions) => data<T>('PATCH')(path, {...o, body}),
    del: <T,>(path: string, o?: RequestOptions) => data<T>('DELETE')(path, o),
    /** A list with its meta (page / total / nextCursor). */
    async page<T, M = PageMeta>(path: string, o?: RequestOptions): Promise<Page<T, M>> {
      const r = await request<T[], M>('GET', path, o);
      return {items: r.data ?? [], meta: (r.meta ?? {}) as M};
    },
    file: async (path: string, o?: RequestOptions & {method?: Method}) => (await request<FileResult>(o?.method ?? 'GET', path, {...o, responseType: 'file'})).data,
  };
}

export type ApiClient = ReturnType<typeof createClient>;

/** The app-wide client (same origin; next.config.ts proxies /v1 to the gateway). */
export const api = createClient();
