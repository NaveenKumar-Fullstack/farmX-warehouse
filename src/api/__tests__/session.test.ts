import {describe, expect, it} from 'vitest';
import {createSession, REFRESH_PATH} from '../session';
import {fakeBus, fakeFetch, fakeLocks, fail, refreshOk} from './helpers';

describe('session', () => {
  it('keeps the token in memory only and sends the CSRF header on refresh', async () => {
    const f = fakeFetch(() => refreshOk('T1'));
    const s = createSession({fetch: f.fn, locks: null, channel: null});
    expect(s.token()).toBeNull();
    expect(await s.refresh()).toBe(true);
    expect(s.token()).toBe('T1');
    expect(f.calls[0].url).toBe(REFRESH_PATH);
    expect(f.calls[0].init.method).toBe('POST');
    expect(f.calls[0].init.credentials).toBe('include');
    expect(f.calls[0].headers.get('x-farmx-admin')).toBe('1');
    expect(typeof localStorage === 'undefined' || localStorage.length === 0).toBe(true);
  });

  it('runs one refresh for many callers in one tab', async () => {
    let resolve!: (r: Response) => void;
    const f = fakeFetch(() => new Promise<Response>(r => (resolve = r)));
    const s = createSession({fetch: f.fn, locks: null, channel: null});
    const all = Promise.all([s.refresh(), s.refresh(), s.ensure()]);
    await Promise.resolve();
    await new Promise(r => setTimeout(r, 0));
    resolve(refreshOk('T9'));
    const [a, b, c] = await all;
    expect([a, b, c]).toEqual([true, true, 'T9']);
    expect(f.calls).toHaveLength(1);
  });

  it('cross-tab lock: one refresh for all tabs, the others take the broadcast token', async () => {
    const locks = fakeLocks();
    const bus = fakeBus();
    const f = fakeFetch(async () => {
      await new Promise(r => setTimeout(r, 5));
      return refreshOk('SHARED');
    });
    const tabs = [0, 1, 2].map(() => createSession({fetch: f.fn, locks, channel: bus.make()}));
    const results = await Promise.all(tabs.map(t => t.refresh()));
    expect(results).toEqual([true, true, true]);
    expect(f.calls).toHaveLength(1);
    expect(tabs.map(t => t.token())).toEqual(['SHARED', 'SHARED', 'SHARED']);
  });

  it('a refused refresh returns false and leaves no token', async () => {
    const f = fakeFetch(() => fail(401, 'UNAUTHORIZED', 'Sign in again'));
    const s = createSession({fetch: f.fn, locks: null, channel: null});
    expect(await s.refresh()).toBe(false);
    expect(await s.ensure()).toBeNull();
  });

  it('server down / 5xx on refresh throws (not a sign-out) and does not emit expired', async () => {
    const f = fakeFetch(() => fail(503, 'SERVICE_UNAVAILABLE'));
    const s = createSession({fetch: f.fn, locks: null, channel: null});
    const events: string[] = [];
    s.on(e => events.push(e.type));
    await expect(s.refresh()).rejects.toMatchObject({code: 'SERVICE_UNAVAILABLE', status: 503});
    const down = createSession({fetch: fakeFetch(() => Promise.reject(new TypeError('fetch failed'))).fn, locks: null, channel: null});
    await expect(down.ensure()).rejects.toMatchObject({code: 'NETWORK_ERROR'});
    expect(events).toEqual([]);
  });

  it('ensure() refreshes early when the token is about to expire', async () => {
    let now = 1_000_000;
    const f = fakeFetch(() => refreshOk('NEW'));
    const s = createSession({fetch: f.fn, locks: null, channel: null, now: () => now});
    s.setToken('OLD', 60);
    expect(await s.ensure()).toBe('OLD');
    now += 45_000; // 15 s left < 30 s margin
    expect(await s.ensure()).toBe('NEW');
    expect(f.calls).toHaveLength(1);
  });

  it('sign-out in one tab signs out every tab', () => {
    const bus = fakeBus();
    const a = createSession({fetch: fakeFetch(() => refreshOk()).fn, locks: null, channel: bus.make()});
    const b = createSession({fetch: fakeFetch(() => refreshOk()).fn, locks: null, channel: bus.make()});
    a.setToken('X', 900);
    expect(b.token()).toBe('X');
    const events: string[] = [];
    b.on(e => events.push(e.type));
    a.clear();
    expect(a.token()).toBeNull();
    expect(b.token()).toBeNull();
    expect(events).toContain('signed-out');
  });

  it('expire() notifies listeners', () => {
    const s = createSession({fetch: fakeFetch(() => refreshOk()).fn, locks: null, channel: null});
    const events: string[] = [];
    s.on(e => events.push(e.type));
    s.setToken('X', 900);
    s.expire();
    expect(events).toEqual(['token', 'expired']);
    expect(s.token()).toBeNull();
  });
});
