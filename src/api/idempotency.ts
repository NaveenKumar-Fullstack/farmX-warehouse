/**
 * Idempotency-Key for writes the backend de-duplicates (POST creates, approvals …). Create ONE key
 * per user intent and reuse it for every retry of that intent, so a retry after a timeout never
 * creates a second record. The client replays a 401-refreshed request with the same key.
 */
export function newIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  // Fallback for very old browsers: RFC 4122 v4 from getRandomValues.
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Holds one key per intent (e.g. a form) until it succeeds: `key()` returns the same key until
 * `done()` is called, so double-clicks and retries share it.
 */
export function idempotencyScope() {
  let current: string | null = null;
  return {
    key: () => (current ??= newIdempotencyKey()),
    done: () => {
      current = null;
    },
  };
}
