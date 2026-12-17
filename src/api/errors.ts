/** One field problem from a 422 VALIDATION_ERROR (`error.details.issues`). */
export interface ApiIssue {
  path?: string | (string | number)[];
  field?: string;
  message: string;
  [k: string]: unknown;
}

export interface ApiErrorInit {
  status: number;
  code: string;
  message: string;
  details?: unknown;
  requestId?: string | null;
  outcomeUnknown?: boolean;
  retryAfterMs?: number | null;
}

/**
 * Every failed call. `status` 0 = no HTTP answer (network, timeout, aborted).
 * `outcomeUnknown`: a write may or may not have happened (timeout / network / 502-504 on a
 * non-GET) — re-check before retrying, or retry with the same Idempotency-Key.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId: string | null;
  readonly outcomeUnknown: boolean;
  readonly retryAfterMs: number | null;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.details = init.details;
    this.requestId = init.requestId ?? null;
    this.outcomeUnknown = init.outcomeUnknown ?? false;
    this.retryAfterMs = init.retryAfterMs ?? null;
  }

  /** Field issues of a validation error (empty otherwise). */
  get issues(): ApiIssue[] {
    const d = this.details as {issues?: unknown} | undefined;
    return Array.isArray(d?.issues) ? (d.issues as ApiIssue[]) : [];
  }

  /** Issue message per field name (first one wins) — for forms. */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const i of this.issues) {
      const key = i.field ?? (Array.isArray(i.path) ? i.path.join('.') : i.path) ?? '';
      if (key && !(key in out)) out[key] = i.message;
    }
    return out;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;
export const isAbort = (e: unknown) => isApiError(e) && e.code === 'ABORTED';
/** Backend says the feature has no data source yet (D-78 "Future"). */
export const isNotAvailable = (e: unknown) => isApiError(e) && (e.code === 'NOT_AVAILABLE' || e.status === 501);
export const isForbidden = (e: unknown) => isApiError(e) && e.status === 403;

/** Short user-facing text for any thrown value. */
export function errorMessage(e: unknown): string {
  if (isApiError(e)) {
    if (e.code === 'TIMEOUT') return 'The server took too long to answer. Try again.';
    if (e.code === 'NETWORK_ERROR') return 'Cannot reach the server. Check your connection.';
    if (e.status === 429) return `Too many requests. Try again${e.retryAfterMs ? ` in ${Math.ceil(e.retryAfterMs / 1000)} s` : ' shortly'}.`;
    return e.message;
  }
  return e instanceof Error ? e.message : 'Something went wrong.';
}
