/**
 * `npm run check:api`: every contract op that no file in src/repositories references, grouped
 * by backend area. An op counts as bound when a repository holds its key (`'GET /v1/wms/me'`).
 * Ops listed in scripts/contract/allowlist.txt (`METHOD /path  # reason`) are deliberately unbound and
 * reported apart. `--strict` exits 1 while anything outside the allowlist is unbound.
 */
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {join, resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const contract = JSON.parse(readFileSync(join(root, 'src', 'api', 'generated', 'wms-contract.json'), 'utf8'));
const walk = dir => readdirSync(dir).flatMap(f => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const text = walk(join(root, 'src', 'repositories'))
  .filter(f => /\.(ts|tsx)$/.test(f))
  .map(f => readFileSync(f, 'utf8'))
  .join('\n');

const allowFile = join(root, 'scripts', 'contract', 'allowlist.txt');
const allow = new Map(
  (existsSync(allowFile) ? readFileSync(allowFile, 'utf8').split('\n') : [])
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#'))
    .map(l => {
      const [key, reason = ''] = l.split('#');
      return [key.trim().replace(/\s+/, ' '), reason.trim()];
    }),
);

const bound = [];
const allowed = [];
const unbound = new Map();
for (const op of contract.ops) {
  if (text.includes(`'${op.key}'`) || text.includes(`"${op.key}"`)) bound.push(op);
  else if (allow.has(op.key)) allowed.push(op);
  else unbound.set(op.area, [...(unbound.get(op.area) ?? []), op]);
}

console.log(`check:api — contract ${contract.count} ops (source: ${contract.source}), bound ${bound.length}, allowlisted ${allowed.length}, unbound ${contract.count - bound.length - allowed.length}\n`);
for (const [area, ops] of [...unbound.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  console.log(`${area}  (${ops.length})`);
  for (const o of ops) console.log(`  ${o.method.padEnd(6)} ${o.path}`);
}
if (bound.length) {
  console.log(`\nBound (${bound.length}):`);
  for (const o of bound) console.log(`  ${o.method.padEnd(6)} ${o.path}`);
}
const stale = [...allow.keys()].filter(k => bound.some(o => o.key === k) || !contract.ops.some(o => o.key === k));
if (stale.length) console.log(`\nAllowlist entries that are now bound or not in the contract (remove them): ${stale.join(', ')}`);
if (process.argv.includes('--strict') && unbound.size) process.exit(1);
