import { chmodSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Confinement for generated-test execution (macOS only, nothing to install: /usr/bin/sandbox-exec ships with
 * the OS). It is applied by putting a wrapper `npx` first on PATH, so the verification gate code is unchanged.
 *
 *   - environment: allowlist only (PATH, locale, tmp, plus the gate's own GATE_*, SIM_*, PROBE_* variables).
 *     No API keys, no tokens, nothing else is inherited.
 *   - HOME: a fresh fake home, so nothing is read from or written to the real one by default.
 *   - network: loopback only.
 *   - writes: only the scratch directory, the fake home and the OS temp area. Nothing in the repository.
 *   - reads: a denylist (personal config and credential directories, held-out faults, evaluation outputs).
 *
 * This is OS-level confinement through a deprecated Apple tool, verified only against the behaviours that
 * `confine-check` exercises. It is not described as a security boundary against a determined attacker.
 */
export function buildProfile({ repo, scratch, fakeHome, realHome, extraDenyRead = [] }) {
  const q = (p) => `"${p.replace(/"/g, '\\"')}"`;
  const deniedReads = [
    ...['.ssh', '.aws', '.gnupg', '.config', '.claude', '.npm', 'Library/Keychains', 'Library/Application Support', 'Library/Cookies'].map((d) => join(realHome, d)),
    join(realHome, '.claude.json'),
    join(repo, 'qe-accelerator/adapters/kajuju/faults/heldout.json'),
    join(repo, 'qe-accelerator/evaluation'),
    join(repo, '.env'),
    ...extraDenyRead.map((p) => realpathSync(p)),
  ];
  return [
    '(version 1)',
    '(allow default)',
    '(deny network*)',
    '(allow network-outbound (remote ip "localhost:*"))',
    '(allow network-inbound network-bind (local ip "localhost:*"))',
    '(deny file-write*)',
    `(allow file-write* (subpath ${q(scratch)}) (subpath ${q(fakeHome)}) (subpath "/private/var/folders") (literal "/dev/null") (literal "/dev/tty") (regex #"^/dev/fd/"))`,
    ...deniedReads.map((p) => `(deny file-read* (subpath ${q(p)}))`),
  ].join('\n');
}

/**
 * Writes the profile and a wrapper `npx` into `dir`. Returns the directory to put first on PATH.
 * `dir` doubles as the writable scratch area, so callers should keep gate output under it or under the OS temp area.
 */
export function installConfinement({ repo, dir, realHome, realNpx, extraDenyRead = [] }) {
  const fakeHome = join(dir, 'fake-home');
  mkdirSync(join(fakeHome, '.config'), { recursive: true });
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  const profile = join(dir, 'confine.sb');
  writeFileSync(profile, buildProfile({ repo: resolve(repo), scratch: resolve(dir), fakeHome, realHome, extraDenyRead }));
  const shim = `#!${process.execPath}
const { spawnSync } = require('node:child_process');
const keep = ['PATH', 'LANG', 'LC_ALL', 'TERM', 'TMPDIR'];
const env = { HOME: ${JSON.stringify(fakeHome)} };
for (const [k, v] of Object.entries(process.env)) if (keep.includes(k) || /^(GATE_|SIM_|PROBE_)/.test(k)) env[k] = v;
const r = spawnSync('/usr/bin/sandbox-exec', ['-f', ${JSON.stringify(profile)}, ${JSON.stringify(realNpx)}, ...process.argv.slice(2)], { stdio: 'inherit', env });
process.exit(r.status ?? 1);
`;
  writeFileSync(join(bin, 'npx'), shim);
  chmodSync(join(bin, 'npx'), 0o755);
  return { binDir: bin, fakeHome, profile };
}
