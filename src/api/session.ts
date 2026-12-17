/**
 * The signed-in session of this tab.
 *
 * - The access token lives in memory only (never localStorage / sessionStorage).
 * - The refresh token is the httpOnly cookie on `/v1/auth/auth/admin/session`; JavaScript never sees it.
 * - Refresh runs under a cross-tab lock (Web Locks): one tab refreshes, the others wait and take
 *   the new access token from a BroadcastChannel instead of refreshing again (the backend rotates
 *   the refresh token, so two refreshes at once would sign everyone out).
 */

import {ApiError} from './errors';

export const REFRESH_PATH = '/v1/auth/auth/admin/session/refresh';
export const ADMIN_WEB_HEADER = 'x-farmx-admin';
const LOCK_NAME = 'farmx.wms.refresh';
const CHANNEL_NAME = 'farmx.wms.session';
const REFRESH_TIMEOUT_MS = 10_000;
/** Refresh this long before the access token expires. */
const EARLY_MS = 30_000;

export interface LockLike {
  request<T>(name: string, cb: () => Promise<T>): Promise<T>;
}
export interface ChannelLike {
  postMessage(message: unknown): void;
  onmessage: ((ev: MessageEvent) => void) | null;
  close?(): void;
}

export type SessionEvent = {type: 'token'} | {type: 'expired'} | {type: 'signed-out'};
type Msg = {type: 'token'; accessToken: string; expiresAt: number} | {type: 'signed-out'};

export interface SessionOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
  /** null = no cross-tab lock (in-tab single flight only). */
  locks?: LockLike | null;
  channel?: ChannelLike | null;
  now?: () => number;
}

export interface Session {
  /** Current access token, or null. */
  token(): string | null;
  /** True when there is a token that is not about to expire. */
  fresh(): boolean;
  /** Store a token from login / MFA (expiresIn in seconds) and share it with other tabs. */
  setToken(accessToken: string, expiresInSeconds: number): void;
  /**
   * One refresh for every caller in this tab and every tab: resolves true with a new token,
   * false when the cookie is gone / refused (the user must sign in). Throws ApiError when the
   * server cannot be reached / answers 5xx (not a sign-out).
   */
  refresh(): Promise<boolean>;
  /** A token, refreshing first when missing or about to expire; null when signed out. */
  ensure(): Promise<string | null>;
  /** The session ended (failed refresh after 401): tell listeners (the guard redirects). */
  expire(): void;
  /** Sign out locally in this tab and every other tab. */
  clear(): void;
  on(listener: (e: SessionEvent) => void): () => void;
}

function defaultLocks(): LockLike | null {
  const nav = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & {locks?: LockLike});
  return nav?.locks && typeof nav.locks.request === 'function' ? nav.locks : null;
}
function defaultChannel(): ChannelLike | null {
  // Browser only: on the server (SSR) there is no session to share.
  return typeof window === 'undefined' || typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME);
}

export function createSession(opts: SessionOptions = {}): Session {
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const locks = opts.locks === undefined ? defaultLocks() : opts.locks;
  const channel = opts.channel === undefined ? defaultChannel() : opts.channel;
  const now = opts.now ?? Date.now;
  const listeners = new Set<(e: SessionEvent) => void>();

  let accessToken: string | null = null;
  let expiresAt = 0;
  /** Bumped on every new token (ours or another tab's). */
  let version = 0;
  let inflight: Promise<boolean> | null = null;

  const emit = (e: SessionEvent) => listeners.forEach(l => l(e));
  const store = (t: string, at: number) => {
    accessToken = t;
    expiresAt = at;
    version++;
    emit({type: 'token'});
  };
  const wipe = () => {
    accessToken = null;
    expiresAt = 0;
    version++;
  };

  if (channel)
    channel.onmessage = ev => {
      const m = ev.data as Msg;
      if (m?.type === 'token') store(m.accessToken, m.expiresAt);
      else if (m?.type === 'signed-out') {
        wipe();
        emit({type: 'signed-out'});
      }
    };

  const withLock = <T,>(cb: () => Promise<T>) => (locks ? locks.request(LOCK_NAME, cb) : cb());

  async function doRefresh(): Promise<boolean> {
    const started = version;
    return withLock(async () => {
      // Another tab refreshed while this one waited for the lock: use its token.
      if (version !== started && accessToken !== null && expiresAt - EARLY_MS > now()) return true;
      let res: Response;
      try {
        res = await doFetch(`${opts.baseUrl ?? ''}${REFRESH_PATH}`, {
          method: 'POST',
          credentials: 'include',
          headers: {Accept: 'application/json', [ADMIN_WEB_HEADER]: '1'},
          signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(REFRESH_TIMEOUT_MS) : undefined,
        });
      } catch {
        // Server unreachable: not a sign-out (the cookie may still be good).
        throw new ApiError({status: 0, code: 'NETWORK_ERROR', message: 'Cannot reach the server. Check your connection.'});
      }
      if (res.status >= 500) throw new ApiError({status: res.status, code: 'SERVICE_UNAVAILABLE', message: 'The sign-in service is not available right now.', requestId: res.headers.get('x-request-id')});
      if (!res.ok) return false;
      const body = (await res.json().catch(() => null)) as {data?: {accessToken?: string; expiresIn?: number}} | null;
      const t = body?.data?.accessToken;
      if (!t) return false;
      const at = now() + (body?.data?.expiresIn ?? 900) * 1000;
      store(t, at);
      channel?.postMessage({type: 'token', accessToken: t, expiresAt: at} satisfies Msg);
      return true;
    });
  }

  const session: Session = {
    token: () => accessToken,
    fresh: () => accessToken !== null && expiresAt - EARLY_MS > now(),
    setToken(t, expiresIn) {
      const at = now() + expiresIn * 1000;
      store(t, at);
      channel?.postMessage({type: 'token', accessToken: t, expiresAt: at} satisfies Msg);
    },
    refresh() {
      inflight ??= doRefresh().finally(() => {
        inflight = null;
      });
      return inflight;
    },
    async ensure() {
      if (session.fresh()) return accessToken;
      return (await session.refresh()) ? accessToken : null;
    },
    expire() {
      wipe();
      emit({type: 'expired'});
    },
    clear() {
      wipe();
      channel?.postMessage({type: 'signed-out'} satisfies Msg);
      emit({type: 'signed-out'});
    },
    on(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  return session;
}

/** The app-wide session. */
export const session = createSession();
