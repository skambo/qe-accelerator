import { cpSync, existsSync, readFileSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runGate } from './gate.mjs';
import { readJson, writeJson } from './util.mjs';

/**
 * Gate self-test. Runs the real gate over fixtures with a known right answer. If the gate accepts a bad
 * draft or rejects a good one, the gate itself is wrong, and no evaluation result can be trusted.
 */
export async function selftest({ ROOT, cfg, FROZEN, scratch }) {
  const dir = resolve(ROOT, 'qe-accelerator/adapters/kajuju/selftest');
  const exp = readJson(join(dir, 'expectations.json')).files;
  const tmp = scratch();
  const src = join(tmp, 'selftest-src');
  mkdirSync(src, { recursive: true });
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.spec.ts'))) cpSync(join(dir, f), join(src, f));
  const result = runGate(ROOT, cfg, { srcDir: src, arm: 'selftest', runId: '0', tmp, frozenPath: FROZEN });
  const verdicts = {};
  for (const r of result.staticRejected) verdicts[r.file] = { accepted: false, reasons: r.reasons };
  for (const t of result.tests.filter((x) => x.group === 'generated')) {
    const rejected = result.rejected.find((r) => r.test === t.key);
    verdicts[t.file] = verdicts[t.file] ?? { accepted: !rejected, reasons: rejected?.reasons ?? [] };
  }
  const rows = [];
  let failures = 0;
  for (const [file, e] of Object.entries(exp)) {
    const v = verdicts[file];
    const okAccept = v && v.accepted === e.accepted;
    const okReason = !e.reasonContains || (v && v.reasons.join(' | ').toLowerCase().includes(e.reasonContains.toLowerCase()));
    const ok = !!(okAccept && okReason);
    if (!ok) failures++;
    rows.push({ file, expected: e.accepted ? 'accept' : 'reject', got: v ? (v.accepted ? 'accept' : 'reject') : 'missing', ok, reasons: v?.reasons ?? [] });
  }
  for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.file.padEnd(38)} expected ${r.expected}, got ${r.got}${r.ok ? '' : '  reasons: ' + r.reasons.join(' | ')}`);
  const goodAccepted = result.accepted.length;
  console.log(`\nselftest: ${rows.length - failures}/${rows.length} fixtures behaved as expected; protected files unchanged: ${result.isolation.protectedAfter.ok}`);
  console.log(`ceiling check: with the 8 known-good tests added, dev faults detected ${result.metrics.dev.withAccepted.detected}/${result.metrics.dev.withAccepted.faults}, diagnosed ${result.metrics.dev.withAccepted.diagnosed}/${result.metrics.dev.withAccepted.faults}; held-out detected ${result.metrics.heldout.withAccepted.detected}/${result.metrics.heldout.withAccepted.faults}, diagnosed ${result.metrics.heldout.withAccepted.diagnosed}/${result.metrics.heldout.withAccepted.faults}`);
  writeJson(resolve(ROOT, 'qe-accelerator/evaluation/frozen/selftest-result.json'), { schema: 'qe-accelerator/selftest-result@1', rows, failures, accepted: result.accepted, metricsWithKnownGood: { dev: result.metrics.dev.withAccepted, heldout: result.metrics.heldout.withAccepted } });
  if (failures) process.exitCode = 1;
}
