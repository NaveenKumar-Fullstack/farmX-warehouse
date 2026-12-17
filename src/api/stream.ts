/**
 * Server-sent events over fetch (EventSource cannot send a Bearer token). Reconnects with
 * backoff; on `reauth` or a 401 it refreshes the session first.
 */
import {type Session, session as appSession} from './session';

export interface StreamHandlers {
  onEvent: (event: string, data: unknown) => void;
  onState?: (s: 'open' | 'closed' | 'retrying') => void;
}

export function parseSse(chunk: string, emit: (event: string, data: string) => void): string {
  const parts = chunk.split(/\r?\n\r?\n/);
  const rest = parts.pop() ?? '';
  for (const block of parts) {
    let event = 'message';
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith(':')) continue;
      const i = line.indexOf(':');
      const k = i < 0 ? line : line.slice(0, i);
      const v = i < 0 ? '' : line.slice(i + 1).replace(/^ /, '');
      if (k === 'event') event = v;
      else if (k === 'data') data.push(v);
    }
    if (data.length) emit(event, data.join('\n'));
  }
  return rest;
}

export function openStream(path: string, handlers: StreamHandlers, opts: {session?: Session; fetch?: typeof fetch} = {}) {
  const sess = opts.session ?? appSession;
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const ctrl = new AbortController();
  let delay = 2_000;

  const loop = async () => {
    while (!ctrl.signal.aborted) {
      let reauth = false;
      try {
        const token = await sess.ensure();
        if (!token) return handlers.onState?.('closed');
        const res = await doFetch(path, {headers: {Accept: 'text/event-stream', Authorization: `Bearer ${token}`}, signal: ctrl.signal, credentials: 'include'});
        if (res.status === 401) reauth = true;
        else if (!res.ok || !res.body) throw new Error(`stream HTTP ${res.status}`);
        else {
          handlers.onState?.('open');
          delay = 2_000;
          const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
          let buf = '';
          for (;;) {
            const {value, done} = await reader.read();
            if (done) break;
            buf = parseSse(buf + value, (event, raw) => {
              if (event === 'reauth') reauth = true;
              let data: unknown = raw;
              try {
                data = JSON.parse(raw);
              } catch {
                /* plain text */
              }
              handlers.onEvent(event, data);
            });
          }
        }
      } catch {
        if (ctrl.signal.aborted) return;
      }
      if (ctrl.signal.aborted) return;
      if (reauth && !(await sess.refresh())) return handlers.onState?.('closed');
      handlers.onState?.('retrying');
      await new Promise(r => setTimeout(r, reauth ? 0 : delay));
      delay = Math.min(delay * 2, 60_000);
    }
  };
  void loop();
  return () => ctrl.abort();
}
