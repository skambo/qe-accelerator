import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

export const sha256 = (data) => createHash('sha256').update(data).digest('hex');
export const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
export function writeJson(file, value) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}
export const stripAnsi = (s) => String(s ?? '').replace(/\x1b\[[0-9;]*m/g, '');

/** All files under a path (a file returns itself), sorted, as paths relative to root. */
export function listFiles(root, rel) {
  const abs = resolve(root, rel);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return [rel];
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      if (name === 'node_modules' || name === '.git') continue;
      const p = join(dir, name);
      statSync(p).isDirectory() ? walk(p) : out.push(relative(root, p));
    }
  };
  walk(abs);
  return out;
}

/** sha256 of every file under the given relative paths. Used to prove protected files did not change. */
export function hashPaths(root, paths) {
  const hashes = {};
  for (const p of paths) for (const f of listFiles(root, p)) hashes[f] = sha256(readFileSync(resolve(root, f)));
  return hashes;
}

export function diffHashes(before, after) {
  const changed = [];
  for (const f of new Set([...Object.keys(before), ...Object.keys(after)])) if (before[f] !== after[f]) changed.push(f);
  return changed.sort();
}

export function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...options });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', error: r.error };
}

export const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
