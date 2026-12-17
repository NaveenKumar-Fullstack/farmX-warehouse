import type {ChannelLike, LockLike} from '../session';

export type Call = {url: string; init: RequestInit; headers: Headers};

/** fetch double: answers from `handler`, records every call. */
export function fakeFetch(handler: (c: Call, i: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fn = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const c = {url: String(input), init, headers: new Headers(init.headers)};
    calls.push(c);
    if (init.signal?.aborted) throw new DOMException('aborted', 'AbortError');
    return handler(c, calls.length - 1);
  }) as typeof fetch;
  return {fn, calls};
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json', ...headers}});

export const ok = (data: unknown, meta?: unknown, headers?: Record<string, string>) => json(meta === undefined ? {success: true, data} : {success: true, data, meta}, 200, headers);
export const fail = (status: number, code: string, message = code, extra: Record<string, unknown> = {}, headers?: Record<string, string>) =>
  json({success: false, error: {code, message, ...extra}}, status, headers);

/** One Web Locks double shared by several "tabs": strictly serial. */
export function fakeLocks(): LockLike {
  let chain: Promise<unknown> = Promise.resolve();
  return {
    request<T>(_name: string, cb: () => Promise<T>) {
      const run = chain.then(cb, cb);
      chain = run.catch(() => undefined);
      return run;
    },
  };
}

/** A BroadcastChannel bus: a message reaches every other channel of the bus. */
export function fakeBus() {
  const members: ChannelLike[] = [];
  const make = (): ChannelLike => {
    const ch: ChannelLike = {
      onmessage: null,
      postMessage(m) {
        for (const o of members) if (o !== ch) o.onmessage?.({data: m} as MessageEvent);
      },
    };
    members.push(ch);
    return ch;
  };
  return {make};
}

export const refreshOk = (token = 'T2', expiresIn = 900) => ok({status: 'authenticated', tokenType: 'Bearer', accessToken: token, expiresIn, user: {id: 'u1'}});
