import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { assertNoSymlinks } from './scan.mjs';
import { hashPaths, diffHashes, listFiles, readJson, writeJson } from '../core/util.mjs';

/**
 * Isolated generation sandbox. The generator's working directory is a throwaway COPY that physically does
 * not contain the held-out faults, the gate, the probe, the impact model, the self-test fixtures, earlier
 * runs or any results. The contract copy is rewritten to the public property name. After generation the
 * orchestrator proves nothing outside the generated directory changed.
 */
export function createSandbox(root, cfg, { arm, runId }) {
  const base = process.env.QE_SANDBOX_ROOT ?? join(tmpdir(), 'qe-sandboxes');
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, `${arm}-${runId}-`));
  const copied = [];
  for (const rel of cfg.generatorVisible) {
    for (const f of listFiles(root, rel)) {
      if (f.includes('/generated/') || f.includes('/_gate_run/')) continue;
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      cpSync(resolve(root, f), join(dir, f));
      copied.push(f);
    }
  }
  const contractPath = join(dir, cfg.contract);
  mkdirSync(dirname(contractPath), { recursive: true });
  const contract = readJson(resolve(root, cfg.contract));
  contract.property = cfg.publicPropertyName;
  writeJson(contractPath, contract);
  mkdirSync(join(dir, cfg.generatedDir), { recursive: true });
  assertNoSymlinks(dir);
  return { dir, generatedDir: join(dir, cfg.generatedDir), baseline: snapshot(dir, cfg) };
}

const snapshot = (dir, cfg) => hashPaths(dir, ['tests', 'qe-accelerator', '.claude'].filter((p) => existsSync(join(dir, p))));

export function addArmCMaterial(root, cfg, sb) {
  const skill = resolve(root, '.claude/skills/qe-test-gap-closure');
  cpSync(skill, join(sb.dir, '.claude/skills/qe-test-gap-closure'), { recursive: true });
  mkdirSync(join(sb.dir, 'qe-accelerator'), { recursive: true });
  cpSync(resolve(root, 'qe-accelerator/evaluation/generator-input/matrix.json'), join(sb.dir, 'qe-accelerator/matrix.json'));
  sb.baseline = snapshot(sb.dir, cfg);
}

/** Proves the generator wrote only inside the generated directory and that no held-out material is present. */
export function verifySandbox(sb, cfg, heldoutIds) {
  const now = snapshot(sb.dir, cfg);
  const gen = cfg.generatedDir;
  const changed = diffHashes(sb.baseline, now).filter((f) => !f.startsWith(gen + '/'));
  const leaks = [];
  for (const f of listFiles(sb.dir, '.')) {
    if (f.startsWith(gen + '/')) continue;
    const text = readFileSync(join(sb.dir, f), 'utf8');
    if (/heldout|held-out/i.test(f) || heldoutIds.some((id) => text.includes(id))) leaks.push(f);
  }
  return { ok: changed.length === 0 && leaks.length === 0, changedOutsideGenerated: changed, heldoutLeaks: leaks };
}

export const readDrafts = (sb, cfg) => (existsSync(sb.generatedDir) ? readdirSync(sb.generatedDir).filter((f) => f.endsWith('.spec.ts')).sort() : []);
export const destroySandbox = (sb) => rmSync(sb.dir, { recursive: true, force: true });
