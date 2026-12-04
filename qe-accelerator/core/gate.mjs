import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, copyFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fingerprint, staticCheck, testSourceAt, usesFixedFaultFixture } from './static-check.mjs';
import { parseReport, parseRequestLog } from './report.mjs';
import { diffHashes, hashPaths, readJson, run, sha256, writeJson } from './util.mjs';

/**
 * INDEPENDENT VERIFICATION GATE. Nothing in here trusts generator-authored evidence. For every test it
 * re-runs the test itself against a healthy simulator and against each synthetic fault, records which
 * searches the test really sent (simulator request log), asks the probe what each fault must produce for
 * those searches (independent impact model) and what the checker really produces, then classifies results.
 */
export const loadAdapter = (root) => readJson(resolve(root, 'qe-accelerator/adapters/kajuju/accelerator.config.json'));

export function loadFaults(root, cfg) {
  const out = [];
  for (const [set, rel] of Object.entries(cfg.faultRegistries)) for (const f of readJson(resolve(root, rel)).faults) out.push({ ...f, set });
  return out;
}

export const searchKey = (q) => `${q.checkIn}|${q.checkOut}|${q.adults}`;
const faultSpec = (f) => JSON.stringify({ id: f.id, description: f.description, ops: f.ops });

/** One Playwright invocation of the gate config. Returns parsed tests and the searches each test sent. */
function runSuite(root, cfg, { testDir, ignore, fault, tmp, label }) {
  const report = join(tmp, `${label}.report.json`);
  const log = join(tmp, `${label}.requests.log`);
  rmSync(log, { force: true });
  writeFileSync(log, '');
  const env = {
    ...process.env,
    GATE_TEST_DIR: resolve(root, testDir),
    GATE_TEST_IGNORE: (ignore ?? []).join(','),
    GATE_OUTPUT_DIR: join(tmp, `${label}.out`),
    GATE_REPORT: report,
    SIM_REQUEST_LOG: log,
  };
  delete env.SIM_FAULT_SPEC;
  delete env.SIM_PROFILE;
  if (fault) env.SIM_FAULT_SPEC = faultSpec(fault);
  const t0 = Date.now();
  const r = run('npx', ['playwright', 'test', '-c', cfg.gateConfig], { cwd: root, env });
  const wallMs = Date.now() - t0;
  if (!existsSync(report)) return { tests: [], unexpectedErrors: [`no report produced: ${r.stderr.slice(0, 300)}`], searches: new Map(), wallMs, durationMs: 0 };
  const parsed = parseReport(report, resolve(root, testDir));
  const searches = parseRequestLog(readFileSync(log, 'utf8'));
  return { ...parsed, searches, wallMs };
}

/** Sweeps one test directory: healthy plus every fault. */
export function sweep(root, cfg, faults, { testDir, ignore, tmp, label }) {
  mkdirSync(tmp, { recursive: true });
  const healthy = runSuite(root, cfg, { testDir, ignore, tmp, label: `${label}-healthy` });
  const byFault = {};
  for (const f of faults) byFault[f.id] = runSuite(root, cfg, { testDir, ignore, fault: f, tmp, label: `${label}-${f.id}` });
  return { healthy, byFault };
}

export function runProbe(root, cfg, faults, searches, tmp) {
  const input = join(tmp, 'probe-input.json');
  const output = join(tmp, 'probe-output.json');
  const uniq = [...new Map(searches.map((s) => [searchKey(s), s])).values()];
  writeJson(input, { faults: faults.map((f) => ({ id: f.id, description: f.description, ops: f.ops })), searches: uniq });
  rmSync(output, { force: true });
  const env = { ...process.env, GATE_TEST_DIR: resolve(root, cfg.probeDir), GATE_OUTPUT_DIR: join(tmp, 'probe.out'), GATE_REPORT: join(tmp, 'probe.report.json'), PROBE_INPUT: input, PROBE_OUTPUT: output };
  delete env.SIM_FAULT_SPEC;
  run('npx', ['playwright', 'test', '-c', cfg.gateConfig], { cwd: root, env });
  if (!existsSync(output)) throw new Error('probe produced no output');
  const probe = readJson(output);
  const cell = {};
  for (const c of probe.cells) cell[`${c.fault}::${c.search}`] = c;
  return { probe, cell };
}

/** Codes a fault must produce across a set of searches, according to the independent impact model. */
const modelFor = (cell, faultId, searchKeys) => [...searchKeys].flatMap((s) => cell[`${faultId}::${s}`]?.model ?? []);

function classify(test, kind, codes) {
  const exposed = codes.length > 0;
  const covers = test.covers;
  if (kind === 'pass') return covers.length && covers.some((c) => codes.includes(c)) ? 'miss' : 'correct-pass';
  if (kind === 'assertion') {
    if (!exposed) return 'spurious-fail';
    if (!covers.length) return 'generic-detect';
    return covers.some((c) => codes.includes(c)) ? 'specific-detect' : 'unspecific-fail';
  }
  if (kind === 'skipped') return 'skipped';
  return 'error-fail';
}

/**
 * Builds per-test records for one group of tests (existing or generated) from its sweep.
 */
function buildTests(root, cfg, group, srcAbs, sw, faults, cell) {
  const tests = [];
  for (const t of sw.healthy.tests) {
    const key = `${group}:${t.file}:${t.title}`;
    const abs = resolve(srcAbs, t.file);
    const src = existsSync(abs) ? readFileSync(abs, 'utf8') : '';
    const testSrc = testSourceAt(src, t.file, t.line);
    const sc = staticCheck(src, t.file, cfg.findingCodes);
    const covers = t.tags.filter((x) => x.startsWith('covers:')).map((x) => x.slice(7));
    const searchesUsed = sw.healthy.searches.get(t.title) ?? new Set();
    const cells = {};
    for (const f of faults) {
      const run = sw.byFault[f.id]?.tests.find((x) => x.file === t.file && x.title === t.title);
      const used = sw.byFault[f.id]?.searches.get(t.title) ?? searchesUsed;
      const codes = modelFor(cell, f.id, used);
      cells[f.id] = { kind: run?.kind ?? 'error', class: classify({ covers }, run?.kind ?? 'error', codes), modelCodes: codes.sort() };
    }
    tests.push({
      key, group, file: t.file, title: t.title, line: t.line, covers, healthyKind: t.kind, searches: [...searchesUsed].sort(),
      selfContained: usesFixedFaultFixture(testSrc),
      referencedCodes: scReferenced(testSrc, cfg),
      fingerprint: fingerprint(testSrc), cells,
    });
  }
  return tests;
}
const scReferenced = (testSrc, cfg) => cfg.findingCodes.filter((c) => (testSrc ?? '').includes(`'${c}'`) || (testSrc ?? '').includes(`"${c}"`) || (testSrc ?? '').includes(`covers:${c}`));

/** Acceptance decision for a generated test. Uses DEV faults only, so held-out faults stay a clean measure. */
function decide(t, existing, accepted, devIds, cfg) {
  const reasons = [];
  if (!t.covers.length) reasons.push('no @covers:<CODE> tag');
  for (const c of t.covers) if (!cfg.findingCodes.includes(c)) reasons.push(`@covers references unknown finding code "${c}"`);
  if (t.healthyKind !== 'pass') reasons.push(`does not pass on a healthy configuration (${t.healthyKind})`);
  if (!t.searches.length) reasons.push('sent no search to the simulator, so it exercised nothing');
  const dupOf = [...existing, ...accepted].find((o) => o.fingerprint && o.fingerprint === t.fingerprint);
  if (dupOf) reasons.push(`duplicate of ${dupOf.key}`);
  const sig = (x) => JSON.stringify([[...x.covers].sort(), x.searches]);
  const dupSig = accepted.find((o) => sig(o) === sig(t));
  if (dupSig) reasons.push(`same covered code and searches as ${dupSig.key}`);
  const dev = devIds.map((id) => t.cells[id]);
  const bad = devIds.filter((id) => ['unspecific-fail', 'spurious-fail', 'error-fail', 'skipped'].includes(t.cells[id].class));
  if (bad.length) reasons.push(`fails or errors for the wrong reason under ${bad.join(', ')} (${[...new Set(bad.map((i) => t.cells[i].class))].join(', ')})`);
  if (!dev.some((c) => c.class === 'specific-detect')) reasons.push('never fails (with a matching, independently confirmed cause) under any dev fault: tautology or untested claim');
  const miss = devIds.filter((id) => t.cells[id].class === 'miss');
  if (miss.length) reasons.push(`passes although its claimed code is produced under ${miss.join(', ')}`);
  return { accepted: reasons.length === 0, reasons };
}

/** Coverage tiers per finding code for a set of tests, considering only the given fault ids. */
export function computeMatrix(tests, faultIds, codes) {
  const rows = {};
  for (const code of codes) {
    const confirmed = [];
    const inferred = [];
    for (const t of tests) {
      if (t.healthyKind !== 'pass') continue;
      const specific = faultIds.filter((id) => t.cells[id]?.class === 'specific-detect' && t.cells[id].modelCodes.includes(code) && t.covers.includes(code));
      const generic = faultIds.filter((id) => t.cells[id]?.class === 'generic-detect' && t.cells[id].modelCodes.includes(code));
      if (specific.length) confirmed.push({ test: t.key, how: 'env-driven, tagged and independently confirmed', faults: specific });
      else if (t.selfContained && t.referencedCodes.includes(code) && t.healthyKind === 'pass') confirmed.push({ test: t.key, how: 'self-contained fault fixture, asserts the code', faults: [] });
      if (generic.length) inferred.push({ test: t.key, how: 'fails under a fault that produces this code, but never asserts which code', faults: generic });
    }
    rows[code] = { tier: confirmed.length ? 'confirmed' : inferred.length ? 'inferred' : 'missing', confirmedBy: confirmed, inferredBy: inferred };
  }
  return rows;
}

/** Fault level outcomes for a suite (list of tests) over the faults of one set. */
export function suiteMetrics(tests, faults, cell) {
  const perFault = faults.map((f) => {
    const cs = tests.map((t) => ({ t, c: t.cells[f.id] }));
    const exposedBySuite = cs.some(({ t }) => modelFor(cell, f.id, new Set(t.searches)).length > 0);
    return {
      id: f.id, primaryCode: f.primaryCode, namedGap: f.namedGap ?? null,
      exercisedBySuite: exposedBySuite,
      detected: cs.some(({ c }) => c.class === 'generic-detect' || c.class === 'specific-detect'),
      diagnosed: cs.some(({ c }) => c.class === 'specific-detect'),
    };
  });
  const n = perFault.length;
  const cellsAll = tests.flatMap((t) => faults.map((f) => t.cells[f.id].class));
  const count = (k) => cellsAll.filter((x) => x === k).length;
  return {
    faults: n,
    detected: perFault.filter((x) => x.detected).length,
    diagnosed: perFault.filter((x) => x.diagnosed).length,
    notExercised: perFault.filter((x) => !x.exercisedBySuite).length,
    faultKillRate: n ? perFault.filter((x) => x.detected).length / n : null,
    diagnosisRate: n ? perFault.filter((x) => x.diagnosed).length / n : null,
    falsePositives: { failOnHealthy: tests.filter((t) => t.healthyKind !== 'pass').length, spuriousFailures: count('spurious-fail'), unspecificFailures: count('unspecific-fail'), errorFailures: count('error-fail') },
    falseNegatives: { claimedCodeProducedButTestPassed: count('miss') },
    perFault,
  };
}

/** Copies statically-clean generated specs into the transient run dir. Returns reports for rejected files. */
export function stageGenerated(root, cfg, srcDir) {
  const run = resolve(root, cfg.transientRunDir);
  rmSync(run, { recursive: true, force: true });
  mkdirSync(run, { recursive: true });
  const staticRejected = [];
  const staged = [];
  const patterns = cfg.forbiddenPatterns.map((p) => new RegExp(p, 'i'));
  const titles = new Set();
  for (const name of existsSync(srcDir) ? readdirSync(srcDir).sort() : []) {
    if (name === '.gitkeep' || name === '.gitignore') continue;
    const full = join(srcDir, name);
    if (!name.endsWith('.spec.ts')) { staticRejected.push({ file: name, reasons: ['only *.spec.ts files are allowed in the generated directory'] }); continue; }
    const src = readFileSync(full, 'utf8');
    const sc = staticCheck(src, name, cfg.findingCodes);
    const reasons = [...sc.reasons];
    for (const p of patterns) if (p.test(src)) reasons.push('contains a forbidden (privacy) pattern');
    if (reasons.length) { staticRejected.push({ file: name, reasons }); continue; }
    const found = [...src.matchAll(/\btest\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]);
    const clash = found.filter((t) => titles.has(t));
    if (clash.length) { staticRejected.push({ file: name, reasons: [`duplicate test title: ${clash[0]}`] }); continue; }
    found.forEach((t) => titles.add(t));
    copyFileSync(full, join(run, name));
    staged.push(name);
  }
  return { staged, staticRejected, run };
}

export function protectedHashes(root, cfg) {
  return hashPaths(root, cfg.protected);
}

export function checkProtected(root, cfg, frozenPath) {
  const now = protectedHashes(root, cfg);
  if (!existsSync(frozenPath)) return { ok: null, changed: [], note: 'no frozen manifest yet', now };
  const frozen = readJson(frozenPath).protectedHashes;
  const changed = diffHashes(frozen, now);
  return { ok: changed.length === 0, changed, now };
}

/**
 * The full gate. `srcDir` holds the draft specs. Returns the immutable result object.
 */
export function runGate(root, cfg, { srcDir, arm, runId, tmp, frozenPath, existingCache }) {
  const faults = loadFaults(root, cfg);
  const dev = faults.filter((f) => f.set === 'dev');
  const held = faults.filter((f) => f.set === 'heldout');
  const before = checkProtected(root, cfg, frozenPath);
  const t0 = Date.now();

  const existingSweep = existingCache ?? sweep(root, cfg, faults, { testDir: cfg.existingTests.dir, ignore: cfg.existingTests.ignore, tmp, label: 'existing' });
  const { staged, staticRejected, run: runDir } = stageGenerated(root, cfg, srcDir);
  const genSweep = staged.length ? sweep(root, cfg, faults, { testDir: cfg.transientRunDir, ignore: [], tmp, label: 'generated' }) : null;
  rmSync(runDir, { recursive: true, force: true });

  const allSearches = [...cfg.candidateSearches];
  for (const sw of [existingSweep, genSweep].filter(Boolean)) for (const r of [sw.healthy, ...Object.values(sw.byFault)]) for (const set of r.searches.values()) for (const k of set) { const [checkIn, checkOut, a] = k.split('|'); allSearches.push({ checkIn, checkOut, adults: Number(a) }); }
  const { probe, cell } = runProbe(root, cfg, faults, allSearches, tmp);

  const existing = buildTests(root, cfg, 'existing', resolve(root, cfg.existingTests.dir), existingSweep, faults, cell);
  const generated = genSweep ? buildTests(root, cfg, 'generated', resolve(srcDir), genSweep, faults, cell) : [];
  const devIds = dev.map((f) => f.id);
  const accepted = [];
  for (const t of generated) {
    const verdict = decide(t, existing, accepted, devIds, cfg);
    t.verdict = verdict;
    if (verdict.accepted) accepted.push(t);
  }

  const discrepancies = probe.cells.filter((c) => c.fault !== 'healthy' && JSON.stringify(c.model) !== JSON.stringify(c.checker)).map((c) => ({ fault: c.fault, search: c.search, model: c.model, checker: c.checker }));
  const after = checkProtected(root, cfg, frozenPath);
  const suiteEx = existing;
  const suiteAll = [...existing, ...accepted];
  const ids = (fs) => fs.map((f) => f.id);

  return {
    schema: 'qe-accelerator/gate-result@1',
    meta: { arm, run: runId, adapter: cfg.name, property: cfg.publicPropertyName, gateWallMs: Date.now() - t0 },
    isolation: { protectedBefore: { ok: before.ok, changed: before.changed }, protectedAfter: { ok: after.ok, changed: after.changed } },
    staticRejected,
    probe: { oracleMatchesContract: probe.oracleMatchesContract, impactModelVsCheckerDisagreements: discrepancies },
    tests: [...existing, ...generated].map(({ cells, ...rest }) => ({ ...rest, cells })),
    accepted: accepted.map((t) => t.key),
    rejected: generated.filter((t) => !t.verdict.accepted).map((t) => ({ test: t.key, reasons: t.verdict.reasons })),
    matrix: {
      dev: { existing: computeMatrix(suiteEx, ids(dev), cfg.findingCodes), withAccepted: computeMatrix(suiteAll, ids(dev), cfg.findingCodes) },
      heldout: { existing: computeMatrix(suiteEx, ids(held), cfg.findingCodes), withAccepted: computeMatrix(suiteAll, ids(held), cfg.findingCodes) },
    },
    metrics: {
      dev: { existing: suiteMetrics(suiteEx, dev, cell), withAccepted: suiteMetrics(suiteAll, dev, cell) },
      heldout: { existing: suiteMetrics(suiteEx, held, cell), withAccepted: suiteMetrics(suiteAll, held, cell) },
    },
    counts: { staticRejected: staticRejected.length, generatedRuns: generated.length, accepted: accepted.length, rejected: generated.length - accepted.length },
    durations: { existingSweepWallMs: sumWall(existingSweep), generatedSweepWallMs: genSweep ? sumWall(genSweep) : 0 },
    _internal: { existingSweep, cell },
  };
}
const sumWall = (sw) => sw.healthy.wallMs + Object.values(sw.byFault).reduce((a, r) => a + r.wallMs, 0);
export { sha256 };
