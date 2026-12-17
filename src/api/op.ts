/**
 * Typed calls by contract op key: `op('GET /v1/wms/scan').call<ScanHit>({query: {code}})`. Keys come from
 * src/api/generated/wms-ops.ts (`npm run gen:api`); `npm run check:api` lists keys no repository
 * uses yet. Repositories should call the backend only through op keys.
 */
import {api, type ApiClient, type RequestOptions} from './client';
import {OPS, type OpKey} from './generated/wms-ops';
import type {ApiResult, FileResult, Page, PageMeta} from './types';

type ParamNames<P extends string> = P extends `${string}{${infer N}}${infer R}` ? N | ParamNames<R> : never;
export type OpPath<K extends OpKey> = (typeof OPS)[K]['path'];
export type OpParams<K extends OpKey> = [ParamNames<OpPath<K>>] extends [never] ? {params?: undefined} : {params: Record<ParamNames<OpPath<K>>, string | number>};
export type OpOptions<K extends OpKey> = RequestOptions & OpParams<K> & {client?: ApiClient};

export function opPath<K extends OpKey>(key: K, params?: Record<string, string | number>): string {
  return OPS[key].path.replace(/\{(\w+)\}/g, (_, n: string) => {
    const v = params?.[n];
    if (v === undefined || v === '') throw new Error(`${key}: missing path param "${n}"`);
    return encodeURIComponent(String(v));
  });
}

function run<T, M>(key: OpKey, o: (RequestOptions & {params?: Record<string, string | number>; client?: ApiClient}) | undefined, responseType?: 'file'): Promise<ApiResult<T, M>> {
  const {params, client = api, ...rest} = o ?? {};
  return client.request<T, M>(OPS[key].method, opPath(key, params), responseType ? {...rest, responseType} : rest);
}

/**
 * A contract op: `op('POST /v1/notifications/{id}/read').call<InboxItem>({params: {id}})`.
 * The key fixes the method, path and path params; the result type is given per call.
 */
export function op<K extends OpKey>(key: K) {
  type O = OpOptions<K>;
  const loose = (o?: O) => o as (RequestOptions & {params?: Record<string, string | number>; client?: ApiClient}) | undefined;
  return {
    key,
    /** Data (envelope unwrapped). */
    call: async <T,>(o?: O): Promise<T> => (await run<T, PageMeta>(key, loose(o))).data,
    /** Full result: data, meta, etag, notModified, requestId. */
    request: <T, M = PageMeta>(o?: O) => run<T, M>(key, loose(o)),
    /** A list with its meta. */
    page: async <T, M = PageMeta>(o?: O): Promise<Page<T, M>> => {
      const r = await run<T[], M>(key, loose(o));
      return {items: r.data ?? [], meta: (r.meta ?? {}) as M};
    },
    /** CSV / PDF: blob + filename, or {url}. */
    file: async (o?: O): Promise<FileResult> => (await run<FileResult, PageMeta>(key, loose(o), 'file')).data,
  };
}

export {OPS, type OpKey};
