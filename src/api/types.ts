/** Backend envelope: `{success: true, data, meta?}` / `{success: false, error}`. */
export interface SuccessBody<T, M = PageMeta> {
  success: true;
  data: T;
  meta?: M;
}
export interface ErrorBody {
  success: false;
  error: {code: string; message: string; details?: unknown; requestId?: string};
}

/** List meta: cursor pages (`nextCursor`) and numbered pages (`page`, `total`, D8). */
export interface PageMeta {
  nextCursor?: string | null;
  limit?: number;
  page?: number;
  total?: number;
  totalIsEstimate?: boolean;
  [k: string]: unknown;
}

export interface Page<T, M = PageMeta> {
  items: T[];
  meta: M;
}

export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];
export type Query = Record<string, QueryValue>;

/** A download: the bytes + a filename, or a signed URL the backend returned as JSON. */
export type FileResult = {kind: 'blob'; blob: Blob; filename: string; contentType: string} | {kind: 'url'; url: string; filename?: string};

export interface ApiResult<T, M = PageMeta> {
  data: T;
  meta?: M;
  status: number;
  /** Strong / weak validator of the resource (send back as `ifMatch` / `etag`). */
  etag: string | null;
  /** 304 answer to an `etag` request: `data` is undefined, keep the cached copy. */
  notModified: boolean;
  requestId: string | null;
  headers: Headers;
}
