import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { deriveGaps, renderSummary, toEvidence } from '../core/evidence.mjs';
import { loadFaults, runGate } from '../core/gate.mjs';
import { mean, median, readJson, writeJson } from '../core/util.mjs';
import { readLedger } from './budget.mjs';
import { callClaude } from './run.mjs';
import { addArmCMaterial, createSandbox, destroySandbox, readDrafts, verifySandbox } from './sandbox.mjs';

const evalDir = (root) => (process.env.QE_EVAL_DIR ? resolve(process.env.QE_EVAL_DIR) : resolve(root, 'qe-accelerator/evaluation'));

const read = (root, rel) => readFileSync(resolve(root, rel), 'utf8');

function promptFor(root, arm, matrix, attempt, feedback) {
  const common = read(root, 'qe-accelerator/ai/prompts/common.md');
  if (arm === 'B') {
    const codes = Object.entries(matrix.coverage).filter(([, t]) => t !== 'confirmed').map(([c]) => c);
    return `${common}\n\nTask: improve the test coverage of the availability checker. These finding codes have no explicit test today: ${codes.join(', ')}. Write the test files now, then reply with one short line.`;
  }
  if (attempt === 0) return `${common}\n\nTask: follow the qe-test-gap-closure procedure (given in your system instructions) for every gap in qe-accelerator/matrix.json. Write the files, then return the structured manifest.`;
  return `${common}\n\nThe independent gate rejected some of your drafts. Rewrite ONLY the rejected files named below, addressing the stated reasons, then return the full structured manifest for the files that now exist.\n\n${feedback}`;
}

const feedbackFrom = (result) => [
  ...result.staticRejected.map((r) => `- ${r.file}: ${r.reasons.join('; ')}`),
  ...result.rejected.map((r) => `- ${r.test.replace(/^generated:/, '')}: ${r.reasons.join('; ')}`),
].join('\n');

function rejectedFiles(result) {
  return [...new Set([...result.staticRejected.map((r) => r.file), ...result.rejected.map((r) => r.test.split(':')[1])])];
}

/** One independent run of one arm. Fresh sandbox, fresh conversations, nothing carried between runs. */
export function oneRun(root, cfg, { arm, runId, phase, model, runCapUsd, frozenPath, matrix, tmp, existingCache, scratch }) {
  const faults = loadFaults(root, cfg);
  const heldoutIds = faults.filter((f) => f.set === 'heldout').map((f) => f.id);
  const sb = createSandbox(root, cfg, { arm, runId });
  if (arm === 'C') addArmCMaterial(root, cfg, sb);
  const skill = arm === 'C' ? readFileSync(join(sb.dir, '.claude/skills/qe-test-gap-closure/SKILL.md'), 'utf8') : undefined;
  const schema = arm === 'C' ? readJson(resolve(root, 'qe-accelerator/ai/manifest.schema.json')) : undefined;
  const outDir = join(evalDir(root), 'runs', `${phase}-${arm}-${runId}`);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  let spentRun = 0;
  const calls = [];
  let result = null;
  let manifest = null;
  const toolUseLog = [];
  let stopped = null;
  const maxAttempts = arm === 'C' ? 3 : 1;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const remaining = +(runCapUsd - spentRun).toFixed(4);
    if (attempt > 0 && remaining < runCapUsd * 0.15) break;
    const feedback = attempt > 0 ? feedbackFrom(result) : '';
    if (attempt > 0) for (const f of rejectedFiles(result)) rmSync(join(sb.generatedDir, f), { force: true });
    const call = callClaude(root, cfg, { sandboxDir: sb.dir, prompt: promptFor(root, arm, matrix, attempt, feedback), systemAppend: skill, model, perCallCapUsd: remaining, phase, label: `${arm}-${runId}-attempt${attempt}`, arm, runId, jsonSchema: schema });
    if (call.skipped) { calls.push({ attempt, skipped: true, reason: call.reason }); break; }
    calls.push({ attempt, ...call.entry });
    spentRun += call.entry.costUsd ?? 0;
    writeFileSync(join(outDir, `attempt${attempt}-final-response.txt`), call.resultText ?? '');
    if (call.structured) writeJson(join(outDir, `attempt${attempt}-structured-output.json`), call.structured);
    toolUseLog.push({ attempt, ...call.scan });
    writeJson(join(outDir, 'tool-use.json'), { note: 'Every tool use by the generator, resolved against the real sandbox boundaries. Contents are not stored.', calls: toolUseLog });
    if (call.scan.prohibitedAttempts > 0 || call.entry.symlinksAfter) {
      stopped = { attempt, reason: 'unexpected tool use outside the permitted area (attempted or successful) or a symlink appeared', prohibitedAttempts: call.scan.prohibitedAttempts, prohibitedSucceeded: call.scan.prohibitedSucceeded };
      break;
    }
    if (call.structured) manifest = call.structured;
    const draftsDir = join(outDir, `drafts-attempt${attempt}`);
    mkdirSync(draftsDir, { recursive: true });
    for (const f of readDrafts(sb, cfg)) cpSync(join(sb.generatedDir, f), join(draftsDir, f));
    const iso = verifySandbox(sb, cfg, heldoutIds);
    result = runGate(root, cfg, { srcDir: sb.generatedDir, arm, runId: `${phase}-${runId}-a${attempt}`, tmp, frozenPath, existingCache });
    existingCache = result._internal.existingSweep;
    result.sandbox = iso;
    if (!iso.ok || (result.rejected.length === 0 && result.staticRejected.length === 0)) break;
  }
  const iso = verifySandbox(sb, cfg, heldoutIds);
  if (stopped) {
    destroySandbox(sb);
    const record = { arm, runId, phase, ran: false, stoppedForReview: stopped, calls, spentRun, sandboxOk: iso.ok };
    writeJson(join(outDir, 'run-result.json'), record);
    return { record, existingCache };
  }
  if (result) {
    const claimed = (manifest?.tests ?? []).map((t) => t.file.split('/').pop());
    if (manifest) writeJson(join(outDir, 'manifest.json'), manifest);
    const acceptedFiles = new Set(result.accepted.map((k) => k.split(':')[1]));
    const claimedButNotAccepted = claimed.filter((f) => !acceptedFiles.has(f));
    const faultsAll = loadFaults(root, cfg);
    const gaps = deriveGaps(result, cfg, faultsAll, result._internal.cell);
    writeJson(join(outDir, 'evidence.json'), toEvidence(result, { sandbox: iso, calls, claimed: { files: claimed, claimedButNotAccepted }, gaps: undefined }));
    writeFileSync(join(outDir, 'summary.md'), renderSummary(result, `Arm ${arm}, run ${runId} (${phase})`));
    for (const k of result.accepted) { const f = k.split(':')[1]; cpSync(join(sb.generatedDir, f), join(outDir, `accepted-${f}`)); }
    const acceptedLoc = result.accepted.map((k) => k.split(':')[1]).reduce((a, f) => a + readFileSync(join(sb.generatedDir, f), 'utf8').split('\n').length, 0);
    const record = summarise(result, { acceptedLoc, toolUseLog, arm, runId, phase, calls, iso, claimedCount: claimed.length, claimedButNotAccepted: claimedButNotAccepted.length, spentRun });
    writeJson(join(outDir, 'run-result.json'), record);
    destroySandbox(sb);
    return { record, existingCache };
  }
  destroySandbox(sb);
  const record = { arm, runId, phase, ran: false, calls, spentRun, sandboxOk: iso.ok };
  writeJson(join(outDir, 'run-result.json'), record);
  return { record, existingCache };
}

function summarise(result, { acceptedLoc = null, toolUseLog = [], arm, runId, phase, calls, iso, claimedCount, claimedButNotAccepted, spentRun }) {
  const tiers = (m) => Object.values(m).filter((r) => r.tier === 'confirmed').length;
  const real = calls.filter((c) => !c.skipped);
  const sum = (k) => real.reduce((a, c) => a + (c[k] ?? 0), 0);
  const tok = (k) => real.reduce((a, c) => a + (c.tokens?.[k] ?? 0), 0);
  const m = result.metrics;
  return {
    arm, runId, phase, ran: true,
    sandboxOk: iso.ok, protectedAfterOk: result.isolation.protectedAfter.ok,
    draftsStaticRejected: result.counts.staticRejected, draftsExecuted: result.counts.generatedRuns, accepted: result.counts.accepted, rejected: result.counts.rejected,
    claimedTests: claimedCount, claimedButNotAccepted,
    confirmedCodes: { dev: tiers(result.matrix.dev.withAccepted), heldout: tiers(result.matrix.heldout.withAccepted), outOf: 7 },
    dev: pick(m.dev.withAccepted), heldout: pick(m.heldout.withAccepted),
    attempts: real.length,
    costUsd: sum('costUsd'), costEstimatedAnyCall: real.some((c) => c.costEstimated),
    tokens: { input: tok('input'), output: tok('output'), cacheRead: tok('cacheRead'), cacheCreate: tok('cacheCreate') },
    generationWallMs: sum('wallMs'), gateWallMs: result.meta.gateWallMs,
    toolUse: { prohibitedAttempts: toolUseLog.reduce((a, c) => a + c.prohibitedAttempts, 0), prohibitedSucceeded: toolUseLog.reduce((a, c) => a + c.prohibitedSucceeded, 0), permitted: toolUseLog.reduce((a, c) => a + c.permitted, 0) },
    acceptedLoc,
    searches: searchStats(result),
    blindSpot: { dev: blind(m.dev.withAccepted), heldout: blind(m.heldout.withAccepted) },
    verificationWallMs: result.durations.generatedSweepWallMs,
    endToEndWallMs: sum('wallMs') + result.durations.generatedSweepWallMs,
    humanReviewMinutes: null,
  };
}
const blind = (m) => (m.perFault ?? []).filter((f) => f.namedGap).map((f) => ({ fault: f.id, detected: f.detected, diagnosed: f.diagnosed }));
/** Search requests sent by accepted generated tests: total sends, and the distinct searches they cover. */
function searchStats(result) {
  const acc = new Set(result.accepted);
  const tests = result.tests.filter((t) => t.group === 'generated' && acc.has(t.key));
  const all = tests.flatMap((t) => t.searches);
  return { totalSent: all.length, distinct: new Set(all).size, perTest: Object.fromEntries(tests.map((t) => [t.file, t.searches.length])), distinctList: [...new Set(all)].sort() };
}
const pick = (m) => ({ faults: m.faults, detected: m.detected, diagnosed: m.diagnosed, notExercised: m.notExercised, faultKillRate: m.faultKillRate, diagnosisRate: m.diagnosisRate, falsePositives: m.falsePositives, falseNegatives: m.falseNegatives });

const stats = (xs) => ({ n: xs.length, values: xs, mean: mean(xs), median: median(xs), min: xs.length ? Math.min(...xs) : null, max: xs.length ? Math.max(...xs) : null });

/** Aggregates formal runs only. Pilot runs are never included. */
export function report(root) {
  const dir = join(evalDir(root), 'runs');
  const runs = existsSync(dir) ? readdirSync(dir).filter((d) => d.startsWith('formal-')).map((d) => readJson(join(dir, d, 'run-result.json'))).filter((r) => r.ran) : [];
  const base = readJson(join(evalDir(root), 'baseline/evidence.json'));
  const bm = base.metrics;
  const arms = {};
  for (const arm of ['B', 'C']) {
    const rs = runs.filter((r) => r.arm === arm);
    if (!rs.length) continue;
    arms[arm] = {
      runs: rs.length,
      perRun: rs.map((r) => ({ runId: r.runId, accepted: r.accepted, rejected: r.rejected, confirmedDev: r.confirmedCodes.dev, confirmedHeldout: r.confirmedCodes.heldout, devDetected: r.dev.detected, devDiagnosed: r.dev.diagnosed, heldoutDetected: r.heldout.detected, heldoutDiagnosed: r.heldout.diagnosed, costUsd: r.costUsd, attempts: r.attempts })),
      accepted: stats(rs.map((r) => r.accepted)),
      rejected: stats(rs.map((r) => r.rejected)),
      claimedButNotAccepted: stats(rs.map((r) => r.claimedButNotAccepted)),
      confirmedCodesDev: stats(rs.map((r) => r.confirmedCodes.dev)),
      confirmedCodesHeldout: stats(rs.map((r) => r.confirmedCodes.heldout)),
      devFaultsDiagnosed: stats(rs.map((r) => r.dev.diagnosed)),
      heldoutFaultsDetected: stats(rs.map((r) => r.heldout.detected)),
      heldoutFaultsDiagnosed: stats(rs.map((r) => r.heldout.diagnosed)),
      heldoutNotExercised: stats(rs.map((r) => r.heldout.notExercised)),
      falsePositivesHeldout: stats(rs.map((r) => r.heldout.falsePositives.spuriousFailures + r.heldout.falsePositives.unspecificFailures + r.heldout.falsePositives.errorFailures)),
      falseNegativesHeldout: stats(rs.map((r) => r.heldout.falseNegatives.claimedCodeProducedButTestPassed)),
      costUsd: stats(rs.map((r) => r.costUsd)),
      tokensOutput: stats(rs.map((r) => r.tokens.output)),
      acceptedLoc: stats(rs.map((r) => r.acceptedLoc)),
      searchesTotalSent: stats(rs.map((r) => r.searches.totalSent)),
      searchesDistinct: stats(rs.map((r) => r.searches.distinct)),
      blindSpot: rs.map((r) => ({ runId: r.runId, dev: r.blindSpot.dev, heldout: r.blindSpot.heldout })),
      generationWallMs: stats(rs.map((r) => r.generationWallMs)),
      verificationWallMs: stats(rs.map((r) => r.verificationWallMs)),
      endToEndWallMs: stats(rs.map((r) => r.endToEndWallMs)),
      tokensInputCacheCreate: stats(rs.map((r) => r.tokens.cacheCreate)),
      prohibitedToolAttempts: rs.reduce((a, r) => a + (r.toolUse?.prohibitedAttempts ?? 0), 0),
      sandboxViolations: rs.filter((r) => !r.sandboxOk || r.protectedAfterOk === false).length,
    };
  }
  const out = {
    schemaVersion: 1,
    note: 'Formal runs only. Small sample: no statistical claim is made. Null means not measured.',
    armA: { source: 'baseline/evidence.json', dev: pick(bm.dev.existing), heldout: pick(bm.heldout.existing), confirmedCodes: { dev: Object.values(base.matrix.dev.existing).filter((r) => r.tier === 'confirmed').length, heldout: Object.values(base.matrix.heldout.existing).filter((r) => r.tier === 'confirmed').length, outOf: 7 }, costUsd: 0, humanReviewMinutes: null },
    arms,
    humanReviewMinutes: { measured: false, value: null },
    manualAuthoringBaseline: { measured: false, value: null },
  };
  writeJson(join(evalDir(root), 'results.json'), out);
  return out;
}

export const loadMatrix = (root) => readJson(join(evalDir(root), 'generator-input/matrix.json'));
export { evalDir };
