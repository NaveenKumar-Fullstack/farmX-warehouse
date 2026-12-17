/**
 * Collects the panel's backend operations.
 *
 * 1. OpenAPI (preferred): the gateway's merged spec (`<gateway>/api-docs.json`), whose paths are
 *    already the public gateway paths.
 * 2. Static (fallback, `--static` or when the gateway is down): reads the route files of the four
 *    services in the backend checkout. It does not see audience branches (`aud === 'admin'`), so
 *    a few admin-only routes may appear under /v1/wms. Regenerate from OpenAPI when the stack is up.
 */
import {readFileSync, readdirSync, statSync, existsSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';

/** Path prefixes the panel may call (PROMPT 00). */
export const KEEP = ['/v1/wms/', '/v1/quality/', '/v1/admin/warehouses', '/v1/auth/auth/', '/v1/auth/me', '/v1/me/', '/v1/notifications', '/v1/upload'];
export const keep = path => KEEP.some(p => path === p.replace(/\/$/, '') || path.startsWith(p));

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/** Which backend service serves a public path. */
export function serviceOf(path) {
  if (path.startsWith('/v1/auth/') || path.startsWith('/v1/me/')) return 'auth-service';
  if (path.startsWith('/v1/notifications')) return 'notification-service';
  if (path.startsWith('/v1/quality')) return 'quality-service';
  if (path.startsWith('/v1/upload')) return 'media-service';
  return 'warehouse-service';
}

/** Group used by check:api: `wms/gate`, `quality/samples`, `admin/warehouses`, `auth/auth`, `auth/me`, `notifications`. */
export function areaOf(path) {
  const s = path.replace(/^\/v1\//, '').split('/').filter(Boolean);
  if (s[0] === 'wms' || s[0] === 'quality' || s[0] === 'auth') return s.slice(0, 2).filter(x => !x.startsWith('{')).join('/') || s[0];
  if (s[0] === 'admin') return 'admin/warehouses';
  if (s[0] === 'me') return s.slice(0, 2).join('/');
  return s[0];
}

export async function fromOpenApi(url, timeoutMs = 4000) {
  const res = await fetch(url, {signal: AbortSignal.timeout(timeoutMs)});
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const doc = await res.json();
  const ops = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    if (!keep(path)) continue;
    for (const m of METHODS) {
      const op = item[m];
      if (!op) continue;
      ops.push({method: m.toUpperCase(), path, summary: op.summary ?? null, deprecated: op.deprecated === true});
    }
  }
  return ops;
}

// ── static ───────────────────────────────────────────────────────────────────

const SERVICES = [
  {name: 'auth-service', publicPrefix: '/v1/auth'},
  {name: 'notification-service', publicPrefix: '/v1'},
  {name: 'quality-service', publicPrefix: '/v1'},
  {name: 'warehouse-service', publicPrefix: '/v1'},
];

/** Fastify registers these with a template base we cannot read statically. */
const SUPPLEMENT = [
  {method: 'POST', path: '/v1/auth/auth/admin/session'},
  {method: 'POST', path: '/v1/auth/auth/admin/session/mfa'},
  {method: 'POST', path: '/v1/auth/auth/admin/session/refresh'},
  {method: 'DELETE', path: '/v1/auth/auth/admin/session'},
  // Media upload (purpose=wms_document) for team-task documents; media-service, not in warehouse docs.
  {method: 'POST', path: '/v1/upload'},
];

const walk = dir =>
  readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? (f === '__tests__' ? [] : walk(p)) : [p];
  });

/** Text of the balanced `{...}` that starts at `open`. */
function block(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(open, i + 1);
  }
  return src.slice(open);
}

/** Local imports of a file: identifier → absolute .ts path. */
function localImports(file, src) {
  const map = new Map();
  for (const m of src.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*'(\.[^']+)'/g)) {
    const target = resolve(dirname(file), m[2].replace(/\.js$/, '.ts'));
    for (const name of m[1].split(',').map(s => s.replace(/^\s*type\s+/, '').split(/\s+as\s+/).pop().trim()).filter(Boolean)) map.set(name, target);
  }
  return map;
}

/** Route calls in one file: `.get('/x'`, `.post<{...}>('/x'`, `get('/x'` … (template paths are skipped). */
function routeCalls(src) {
  const out = [];
  // `app.get('/x'` and local helpers `get('/x'` (stock / fulfilment routes declare most routes that way).
  const re = /(?:\.|(?<![\w$.]))(get|post|put|patch|delete)\s*(<|\()/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length - 1;
    if (src[i] === '<') {
      let depth = 0;
      for (; i < src.length; i++) {
        if (src[i] === '<') depth++;
        else if (src[i] === '>' && src[i - 1] !== '=' && --depth === 0) break;
      }
      i++;
      while (/\s/.test(src[i])) i++;
      if (src[i] !== '(') continue;
    }
    i++;
    while (/\s/.test(src[i])) i++;
    const q = src[i];
    if (q !== "'" && q !== '"' && q !== '`') continue;
    const end = src.indexOf(q, i + 1);
    const raw = src.slice(i + 1, end);
    const paths = raw.includes('${') ? resolveTemplate(src, m.index, raw) : [raw];
    if (!paths.length || !paths[0].startsWith('/')) continue;
    // Helpers such as fulfilment's `post(path, …, 'patch')` take the method as the last argument.
    const last = /,\s*'(put|patch|delete)'\s*,?\s*$/.exec(callArgs(src, i));
    for (const path of paths) out.push({method: (last ? last[1] : m[1]).toUpperCase(), path});
  }
  // Helpers that take the method first: `write('post', '/x', schema, docs, permission, handler)`.
  for (const w of src.matchAll(/\b[A-Za-z_]\w*\(\s*'(get|post|put|patch|delete)',\s*(['`])(\/[^'`]*)\2/g)) {
    const paths = w[3].includes('${') ? resolveTemplate(src, w.index, w[3]) : [w[3]];
    for (const path of paths) if (path.startsWith('/')) out.push({method: w[1].toUpperCase(), path});
  }
  return out;
}

/**
 * A template path: a `for (const … of [...])` loop value, else `const base = '/x/:id'` declared earlier in the
 * same function (`${base}/split` → '/x/:id/split'). Unresolvable templates return [].
 */
function resolveTemplate(src, at, template) {
  const looped = expandLoop(src, at, template);
  if (looped.length) return looped;
  let out = template;
  for (const [, name] of template.matchAll(/\$\{(\w+)\}/g)) {
    const before = src.slice(0, at);
    const defs = [...before.matchAll(new RegExp(`\\bconst ${name}\\s*=\\s*'([^']*)'`, 'g'))];
    if (!defs.length) return [];
    out = out.replace(`\${${name}}`, defs[defs.length - 1][1]);
  }
  return [out];
}

/**
 * `for (const [path, …] of [['check-in', …], …]) app.post(\`/x/:id/${path}\`` → one path per value.
 * Unresolvable templates return [].
 */
function expandLoop(src, at, template) {
  const vars = [...template.matchAll(/\$\{(\w+)\}/g)].map(v => v[1]);
  if (vars.length !== 1) return [];
  const win = src.slice(Math.max(0, at - 800), at);
  const k = win.lastIndexOf('for (const ');
  if (k < 0) return [];
  const head = win.slice(k);
  let loop = /^for \(const (?:\[\s*(\w+)|(\w+))[\s\S]*? of \[([\s\S]*)\]\s*(?:as const)?\s*\)\s*[\w.]*$/.exec(head);
  if (!loop) {
    // `for (const x of NAME)` with `const NAME[: T] = [ ... ]` declared in the same file.
    const byName = /^for \(const (\w+) of ([A-Z_][A-Z0-9_]*)\)/.exec(head);
    const decl = byName && new RegExp(`const ${byName[2]}(?:\\s*:[^=]+)?\\s*=\\s*\\[([^\\]]*)\\]`).exec(`${src}\n${fileSrc}`);
    if (byName && decl) loop = [head, undefined, byName[1], decl[1]];
  }
  if (!loop || (loop[1] ?? loop[2]) !== vars[0]) return [];
  const values = loop[1] ? [...loop[3].matchAll(/\[\s*'([^']+)'/g)].map(x => x[1]) : [...loop[3].matchAll(/'([^']+)'/g)].map(x => x[1]);
  return values.map(v => template.replace(`\${${vars[0]}}`, v));
}

/** Text of the call whose first argument starts at `from` (until its closing parenthesis). */
function callArgs(src, from) {
  let depth = 1;
  for (let i = from; i < src.length; i++) {
    const ch = src[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      i = src.indexOf(ch, i + 1);
      if (i < 0) break;
    } else if (ch === '(' || ch === '{' || ch === '[') depth++;
    else if (ch === ')' || ch === '}' || ch === ']') {
      if (--depth === 0) return src.slice(from, i);
    }
  }
  return '';
}

/** Top-level declarations of a file: name → its source text (until the next top-level statement). */
function topLevel(src) {
  const map = new Map();
  const re = /^(?:export\s+)?(?:const|let|async\s+function|function)\s+([A-Za-z_]\w*)/gm;
  const hits = [...src.matchAll(re)];
  hits.forEach((m, i) => {
    const end = i + 1 < hits.length ? hits[i + 1].index : src.length;
    map.set(m[1], src.slice(m.index, end));
  });
  return map;
}

/** Route calls reachable from declaration `name` of `file` (same-file helpers and imported route functions). */
/** Whole source of the file being scanned (loops over a top-level `const NAME = [...]`). */
let fileSrc = '';
function routesOf(file, name, seen = new Set()) {
  const id = `${file}#${name}`;
  if (seen.has(id) || !existsSync(file)) return [];
  seen.add(id);
  const src = readFileSync(file, 'utf8');
  const decls = topLevel(src);
  const seg = decls.get(name);
  if (seg === undefined) return [];
  const imports = localImports(file, src);
  fileSrc = src;
  const out = routeCalls(seg);
  for (const tok of new Set(seg.match(/\b[A-Za-z_]\w*\b/g) ?? [])) {
    if (tok === name) continue;
    if (decls.has(tok)) out.push(...routesOf(file, tok, seen));
    else if (imports.has(tok) && /routes/i.test(imports.get(tok))) out.push(...routesOf(imports.get(tok), tok, seen));
  }
  return out;
}

const toOpenApiPath = p => p.replace(/:([A-Za-z_]\w*)/g, '{$1}');

export function fromStatic(backendDir) {
  const ops = [];
  for (const svc of SERVICES) {
    const root = join(backendDir, 'services', svc.name, 'src', 'features');
    if (!existsSync(root)) throw new Error(`Not found: ${root} (set BACKEND_DIR)`);
    for (const file of walk(root).filter(f => f.endsWith('.module.ts'))) {
      const src = readFileSync(file, 'utf8');
      const imports = localImports(file, src);
      for (const m of src.matchAll(/defineModule\(\s*\{/g)) {
        const body = block(src, m.index + m[0].length - 1);
        const prefix = /prefix:\s*'([^']*)'/.exec(body)?.[1] ?? '';
        const routesAt = body.indexOf('routes:');
        if (routesAt < 0) continue;
        // Local wrappers (`routes: routesFor('panel')`) are expanded to find the imported route functions.
        const decls = topLevel(src);
        let expr = body.slice(routesAt);
        for (let pass = 0; pass < 3; pass++)
          for (const tok of new Set(expr.match(/\b[A-Za-z_]\w*\b/g) ?? [])) if (decls.has(tok) && !expr.includes(decls.get(tok))) expr += decls.get(tok);
        const calls = [];
        for (const [name, target] of imports) if (/routes/i.test(target) && new RegExp(`\\b${name}\\b`).test(expr)) calls.push(...routesOf(target, name));
        for (const r of calls) {
          const local = r.path === '/' ? '' : r.path;
          const path = toOpenApiPath(`${svc.publicPrefix}${prefix}${local}`.replace(/\/{2,}/g, '/'));
          ops.push({method: r.method, path, summary: null, deprecated: false});
        }
      }
    }
  }
  ops.push(...SUPPLEMENT.map(s => ({...s, summary: null, deprecated: false})));
  return ops.filter(o => keep(o.path));
}

/** Sorted, de-duplicated, with key / area / service. */
export function normalise(ops) {
  const byKey = new Map();
  for (const o of ops) {
    const key = `${o.method} ${o.path}`;
    if (!byKey.has(key)) byKey.set(key, {key, method: o.method, path: o.path, area: areaOf(o.path), service: serviceOf(o.path), summary: o.summary, deprecated: o.deprecated});
  }
  return [...byKey.values()].sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
}
