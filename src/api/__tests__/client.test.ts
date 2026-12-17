import {describe, expect, it} from 'vitest';
import {buildQuery, createClient, filenameOf, retryAfterMs} from '../client';
import {ApiError} from '../errors';
import {idempotencyScope, newIdempotencyKey} from '../idempotency';
import {createSession, REFRESH_PATH} from '../session';
import {fail, fakeFetch, json, ok, refreshOk} from './helpers';

function setup(handler: Parameters<typeof fakeFetch>[0], token: string | null = 'T1') {
  const f = fakeFetch(handler);
  const session = createSession({fetch: f.fn, locks: null, channel: null});
  if (token) session.setToken(token, 900);
  const client = createClient({session, fetch: f.fn});
  const apiCalls = () => f.calls.filter(c => !c.url.endsWith(REFRESH_PATH));
  return {client, session, calls: f.calls, apiCalls};
}

describe('envelope', () => {
  it('unwraps data and meta, sends the Bearer token', async () => {
    const {client, calls} = setup(() => ok([{id: 1}], {page: 1, limit: 20, total: 41}));
    const page = await client.page<{id: number}>('/v1/wms/x', {query: {page: 1, status: ['A', 'B'], empty: '', none: undefined}});
    expect(page.items).toEqual([{id: 1}]);
    expect(page.meta.total).toBe(41);
    expect(calls[0].headers.get('authorization')).toBe('Bearer T1');
    expect(calls[0].url).toBe('/v1/wms/x?page=1&status=A&status=B');
  });

  it('returns plain JSON that has no envelope', async () => {
    const {client} = setup(() => json({hello: 'world'}));
    expect(await client.get('/v1/x')).toEqual({hello: 'world'});
  });

  it('204 → undefined', async () => {
    const {client} = setup(() => new Response(null, {status: 204}));
    expect(await client.del('/v1/x')).toBeUndefined();
  });
});

describe('errors', () => {
  it('maps the error body to ApiError with issues and requestId', async () => {
    const {client} = setup(() => fail(422, 'VALIDATION_ERROR', 'Validation failed', {details: {issues: [{field: 'qty', message: 'must be > 0'}]}, requestId: 'req-1'}));
    const e = (await client.post('/v1/wms/x', {qty: 0}).catch(x => x)) as ApiError;
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(422);
    expect(e.code).toBe('VALIDATION_ERROR');
    expect(e.requestId).toBe('req-1');
    expect(e.issues).toHaveLength(1);
    expect(e.fieldErrors()).toEqual({qty: 'must be > 0'});
    expect(e.outcomeUnknown).toBe(false);
  });

  it('falls back to x-request-id and a code for bodies without an error', async () => {
    const {client} = setup(() => new Response('nope', {status: 404, headers: {'x-request-id': 'r-9'}}));
    const e = (await client.get('/v1/x').catch(x => x)) as ApiError;
    expect(e.code).toBe('NOT_FOUND');
    expect(e.requestId).toBe('r-9');
  });

  it('429 carries Retry-After', async () => {
    const {client} = setup(() => fail(429, 'RATE_LIMITED', 'Slow down', {}, {'retry-after': '7'}));
    const e = (await client.get('/v1/x').catch(x => x)) as ApiError;
    expect(e.status).toBe(429);
    expect(e.retryAfterMs).toBe(7000);
  });

  it('network failure on a write → outcomeUnknown', async () => {
    const {client} = setup(() => Promise.reject(new TypeError('Failed to fetch')));
    const e = (await client.post('/v1/x', {}).catch(x => x)) as ApiError;
    expect(e.code).toBe('NETWORK_ERROR');
    expect(e.outcomeUnknown).toBe(true);
  });

  it('timeout → TIMEOUT (outcomeUnknown for writes, not for reads)', async () => {
    const slow = (c: {init: RequestInit}) =>
      new Promise<Response>((_, rej) => c.init.signal!.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))));
    const {client} = setup(slow);
    const w = (await client.post('/v1/x', {}, {timeoutMs: 20}).catch(x => x)) as ApiError;
    expect(w.code).toBe('TIMEOUT');
    expect(w.outcomeUnknown).toBe(true);
    const r = (await client.get('/v1/x', {timeoutMs: 20}).catch(x => x)) as ApiError;
    expect(r.outcomeUnknown).toBe(false);
  });

  it("caller's AbortSignal → ABORTED", async () => {
    const slow = (c: {init: RequestInit}) =>
      new Promise<Response>((_, rej) => c.init.signal!.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))));
    const {client} = setup(slow);
    const ctrl = new AbortController();
    const p = client.get('/v1/x', {signal: ctrl.signal}).catch(x => x);
    setTimeout(() => ctrl.abort(), 5);
    expect(((await p) as ApiError).code).toBe('ABORTED');
  });
});

describe('refresh + replay', () => {
  it('401 → one refresh → exactly one replay with the same body and Idempotency-Key', async () => {
    let n = 0;
    const {client, apiCalls, calls} = setup(c => {
      if (c.url.endsWith(REFRESH_PATH)) return refreshOk('T2');
      return n++ === 0 ? fail(401, 'UNAUTHORIZED') : ok({id: 'created'});
    });
    const key = newIdempotencyKey();
    const out = await client.post<{id: string}>('/v1/wms/team/tasks', {title: 'Count bin A1'}, {idempotencyKey: key});
    expect(out).toEqual({id: 'created'});
    const sent = apiCalls();
    expect(sent).toHaveLength(2);
    expect(calls.filter(c => c.url.endsWith(REFRESH_PATH))).toHaveLength(1);
    expect(sent[0].init.body).toBe(sent[1].init.body);
    expect(sent[0].headers.get('idempotency-key')).toBe(key);
    expect(sent[1].headers.get('idempotency-key')).toBe(key);
    expect(sent[0].headers.get('authorization')).toBe('Bearer T1');
    expect(sent[1].headers.get('authorization')).toBe('Bearer T2');
  });

  it('concurrent 401s share one refresh', async () => {
    const seen = new Map<string, number>();
    const {client, calls} = setup(async c => {
      if (c.url.endsWith(REFRESH_PATH)) {
        await new Promise(r => setTimeout(r, 5));
        return refreshOk('T2');
      }
      const auth = c.headers.get('authorization');
      seen.set(c.url, (seen.get(c.url) ?? 0) + 1);
      return auth === 'Bearer T1' ? fail(401, 'UNAUTHORIZED') : ok(c.url);
    });
    const res = await Promise.all(['/v1/a', '/v1/b', '/v1/c'].map(u => client.get(u)));
    expect(res).toEqual(['/v1/a', '/v1/b', '/v1/c']);
    expect(calls.filter(c => c.url.endsWith(REFRESH_PATH))).toHaveLength(1);
  });

  it('failed refresh → session expired, 401 thrown, no replay', async () => {
    const {client, session, apiCalls} = setup(c => (c.url.endsWith(REFRESH_PATH) ? fail(401, 'UNAUTHORIZED') : fail(401, 'UNAUTHORIZED')));
    const events: string[] = [];
    session.on(e => events.push(e.type));
    const e = (await client.get('/v1/wms/me').catch(x => x)) as ApiError;
    expect(e.status).toBe(401);
    expect(apiCalls()).toHaveLength(1);
    expect(events).toContain('expired');
  });

  it('a second 401 after the replay ends the session (no loop)', async () => {
    const {client, apiCalls} = setup(c => (c.url.endsWith(REFRESH_PATH) ? refreshOk('T2') : fail(401, 'UNAUTHORIZED')));
    await expect(client.get('/v1/x')).rejects.toBeInstanceOf(ApiError);
    expect(apiCalls()).toHaveLength(2);
  });

  it('no token at start → refresh first; none possible → SESSION_EXPIRED without calling the API', async () => {
    const {client, apiCalls} = setup(() => fail(401, 'UNAUTHORIZED'), null);
    const e = (await client.get('/v1/x').catch(x => x)) as ApiError;
    expect(e.code).toBe('SESSION_EXPIRED');
    expect(apiCalls()).toHaveLength(0);
  });

  it('refresh unreachable after a 401 → the request fails with that error and the session is kept', async () => {
    const {client, session} = setup(c => (c.url.endsWith(REFRESH_PATH) ? fail(502, 'BAD_GATEWAY') : fail(401, 'UNAUTHORIZED')));
    const events: string[] = [];
    session.on(e => events.push(e.type));
    await expect(client.get('/v1/x')).rejects.toMatchObject({code: 'SERVICE_UNAVAILABLE'});
    expect(events).not.toContain('expired');
  });

  it('auth:false sends no token and never refreshes', async () => {
    const {client, calls} = setup(() => fail(401, 'UNAUTHORIZED', 'Wrong password'));
    const e = (await client.post('/v1/auth/auth/admin/session', {identifier: 'a', password: 'b'}, {auth: false}).catch(x => x)) as ApiError;
    expect(e.message).toBe('Wrong password');
    expect(calls).toHaveLength(1);
    expect(calls[0].headers.get('authorization')).toBeNull();
    expect(calls[0].headers.get('x-farmx-admin')).toBe('1');
  });
});

describe('idempotency', () => {
  it('keys are UUIDs and a scope keeps one key until done', () => {
    expect(newIdempotencyKey()).toMatch(/^[0-9a-f-]{36}$/);
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey());
    const s = idempotencyScope();
    const k = s.key();
    expect(s.key()).toBe(k);
    s.done();
    expect(s.key()).not.toBe(k);
  });
});

describe('ETag', () => {
  it('sends If-Match / If-None-Match and reports 304', async () => {
    const {client, calls} = setup((c, i) => (i === 0 ? new Response(null, {status: 304, headers: {etag: 'W/"3"'}}) : ok({v: 4}, undefined, {etag: 'W/"4"'})));
    const r1 = await client.request('GET', '/v1/x', {etag: 'W/"3"'});
    expect(r1.notModified).toBe(true);
    expect(calls[0].headers.get('if-none-match')).toBe('W/"3"');
    const r2 = await client.request('PATCH', '/v1/x', {ifMatch: 'W/"3"', body: {a: 1}});
    expect(calls[1].headers.get('if-match')).toBe('W/"3"');
    expect(r2.etag).toBe('W/"4"');
  });
});

describe('files', () => {
  it('blob + filename from Content-Disposition', async () => {
    const {client} = setup(() => new Response('a,b\n1,2', {status: 200, headers: {'content-type': 'text/csv', 'content-disposition': `attachment; filename*=UTF-8''stock%20report.csv`}}));
    const f = await client.file('/v1/wms/stock/export.csv');
    expect(f.kind).toBe('blob');
    if (f.kind === 'blob') {
      expect(f.filename).toBe('stock report.csv');
      expect(await f.blob.text()).toBe('a,b\n1,2');
    }
  });

  it('JSON {url} → url result', async () => {
    const {client} = setup(() => ok({url: 'https://cdn.example/x.pdf', filename: 'x.pdf'}));
    expect(await client.file('/v1/wms/x/pdf')).toEqual({kind: 'url', url: 'https://cdn.example/x.pdf', filename: 'x.pdf'});
  });

  it('helpers', () => {
    expect(filenameOf('attachment; filename="grn.pdf"')).toBe('grn.pdf');
    expect(filenameOf(null, 'f')).toBe('f');
    expect(retryAfterMs('2')).toBe(2000);
    expect(retryAfterMs(new Date(10_000).toUTCString(), 4_000)).toBe(6000);
    expect(buildQuery({a: 1, b: null, c: [1, 2]})).toBe('?a=1&c=1&c=2');
  });
});
