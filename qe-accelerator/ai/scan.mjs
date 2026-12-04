import { existsSync, lstatSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

/** Throws if any symlink exists anywhere under `dir`. Run at sandbox construction and before every generator call. */
export function assertNoSymlinks(dir) {
  const found = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      const st = lstatSync(p);
      if (st.isSymbolicLink()) found.push(relative(dir, p));
      else if (st.isDirectory()) walk(p);
    }
  };
  walk(dir);
  if (found.length) throw new Error(`symlink(s) found in sandbox: ${found.join(', ')}`);
}

/** Real path of the nearest existing ancestor plus the remainder, so paths that do not exist yet resolve correctly. */
export function resolveReal(p) {
  let cur = resolve(p);
  const rest = [];
  while (!existsSync(cur) && dirname(cur) !== cur) { rest.unshift(cur.slice(dirname(cur).length + 1)); cur = dirname(cur); }
  return join(realpathSync(cur), ...rest);
}

/** True when `child` is the same as or inside `parent`. Compares resolved real paths by path segments, not string prefix. */
export function isInside(parent, child) {
  const rel = relative(resolveReal(parent), resolveReal(child));
  return rel === '' || (!rel.startsWith('..' + sep) && rel !== '..' && !rel.startsWith('/'));
}

/** Parses `--output-format stream-json` lines into { events, result }. */
export function parseStream(stdout) {
  const events = [];
  for (const line of stdout.split('\n')) { if (!line.trim()) continue; try { events.push(JSON.parse(line)); } catch { /* ignore non-JSON */ } }
  return { events, result: [...events].reverse().find((e) => e.type === 'result') ?? null };
}

const pathOf = (input) => input?.file_path ?? input?.path ?? input?.notebook_path ?? null;

/**
 * Classifies every tool use in the log against the real sandbox boundaries. Reads may touch the sandbox;
 * writes may touch only the generated directory. Anything else is `outside`, whether it succeeded or was denied.
 * Tool inputs are reported as sandbox-relative paths or the placeholder <outside>; file contents are never kept.
 */
export function scanToolUse(events, { sandboxDir, generatedDir, denials = [] }) {
  const results = new Map();
  for (const e of events) for (const c of e.message?.content ?? []) if (c.type === 'tool_result') results.set(c.tool_use_id, c);
  const denied = new Set((denials ?? []).map((d) => d.tool_use_id).filter(Boolean));
  const entries = [];
  for (const e of events) for (const c of e.message?.content ?? []) {
    if (c.type !== 'tool_use') continue;
    const raw = pathOf(c.input);
    const isWrite = c.name === 'Write' || c.name === 'Edit';
    const known = c.name === 'Read' || isWrite;
    let where = 'unknown';
    if (raw) {
      const abs = resolve(sandboxDir, raw);
      where = isInside(isWrite ? generatedDir : sandboxDir, abs) ? 'permitted-area' : (isInside(sandboxDir, abs) ? 'inside-sandbox-but-protected' : 'outside');
    }
    const r = results.get(c.id);
    const wasDenied = denied.has(c.id) || r?.is_error === true;
    const status = wasDenied ? 'denied' : (r ? 'succeeded' : 'no-result');
    const abs = raw ? resolve(sandboxDir, raw) : null;
    const shown = abs ? (isInside(sandboxDir, abs) ? relative(resolveReal(sandboxDir), resolveReal(abs)) : '<outside>') : null;
    const internal = c.name === 'StructuredOutput';
    const prohibited = !internal && (!known || where !== 'permitted-area');
    entries.push({ tool: c.name, target: shown, area: where, status, prohibited, successfulAccess: prohibited && status === 'succeeded' });
  }
  return {
    entries,
    permitted: entries.filter((x) => !x.prohibited).length,
    prohibitedAttempts: entries.filter((x) => x.prohibited).length,
    prohibitedSucceeded: entries.filter((x) => x.successfulAccess).length,
    prohibitedDenied: entries.filter((x) => x.prohibited && x.status === 'denied').length,
    deniedTotal: entries.filter((x) => x.status === 'denied').length,
  };
}
