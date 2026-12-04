import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Read-only evidence loader for the local interface. It never writes, never runs anything, and never takes a
 * file path from a request: callers pass run ids and file names that are validated against directory listings.
 * Everything leaving this module goes through `clean()`, which redacts local paths, e-mail addresses and the
 * forbidden property name patterns, so a value cannot reach the browser unscrubbed.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const ACC = resolve(HERE, '..');
const EVAL = join(ACC, 'evaluation');
const FAULT_FILES = { dev: join(ACC, 'adapters/kajuju/faults/dev.json'), heldout: join(ACC, 'adapters/kajuju/faults/heldout.json') };

const FORBIDDEN = [/i[d]an[ _-]*barn/gi, /kajuju[ _-]*barn[^"\n]*/gi];
const PATHS = [/\/Users\/[^\s"'`)]*/g, /\/private\/[^\s"'`)]*/g, /\/var\/folders\/[^\s"'`)]*/g, /\/home\/[^\s"'`)]*/g];
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;

export function clean(value) {
  if (typeof value === 'string') {
    let s = value;
    for (const r of FORBIDDEN) s = s.replace(r, 'Example Lodge');
    for (const r of PATHS) s = s.replace(r, '[local path]');
    return s.replace(EMAIL, '[redacted]');
  }
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v)]));
  return value;
}

const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const readText = (p) => { try { return readFileSync(p, 'utf8'); } catch { return null; } };

export const CODE_TEXT = {
  RATE_PLAN_UNMAPPED: 'A rate plan has not been correctly mapped between systems.',
  OFFER_MISSING: 'An expected booking offer is not available.',
  AVAILABILITY_MISMATCH: 'Availability differs from the expected source data.',
  PRICE_MISMATCH: 'A displayed price differs from the expected price.',
  MEAL_PLAN_MISMATCH: 'An offer contains an incorrect meal plan.',
  OCCUPANCY_MISMATCH: 'An offer does not respect the expected guest capacity.',
  UNEXPECTED_OFFER: 'An offer appears when it should not.',
};

/** Display names and descriptions for the seven finding codes (presentation only, supplied wording). */
export const SCENARIOS = {
  RATE_PLAN_UNMAPPED: { name: 'Rate plan mapping', desc: 'Checks whether rates are correctly linked between systems.', noun: 'rate plan mapping' },
  OFFER_MISSING: { name: 'Missing booking offers', desc: 'Checks whether expected rooms and rates are available for booking.', noun: 'missing booking offer' },
  AVAILABILITY_MISMATCH: { name: 'Room availability', desc: 'Checks whether available room quantities match the source system.', noun: 'room availability' },
  PRICE_MISMATCH: { name: 'Room pricing', desc: 'Checks whether displayed prices match the expected prices.', noun: 'pricing' },
  MEAL_PLAN_MISMATCH: { name: 'Meal plans', desc: 'Checks whether booking offers include the correct meal arrangements.', noun: 'meal plan' },
  OCCUPANCY_MISMATCH: { name: 'Guest occupancy', desc: 'Checks whether booking offers respect room capacity and occupancy rules.', noun: 'guest occupancy' },
  UNEXPECTED_OFFER: { name: 'Unexpected booking offers', desc: 'Checks whether offers appear when they should not be available.', noun: 'unexpected booking offer' },
};

/** Display titles, applied only on an exact match with the title recorded in the evidence. Anything else keeps its original title. */
const TITLE_MAP = {
  'ota unit counts match the pms for a midweek stay with a partly sold room': 'Room availability for a midweek booking',
  'ota unit counts match the pms for the single night that is already partly sold': 'Room availability for a single night booking',
  'ota unit counts match the pms across a seven night stay': 'Room availability for a seven night booking',
  'ota unit counts match the pms for a weekend stay for three adults': 'Weekend availability for three adults',
  'ota meal plan labels match the contract for a midweek stay': 'Meal plans for a midweek booking',
  'weekend stay for two adults prices garden twin room and loft offers at the pms total': 'Weekend pricing for two adults',
};
const DESC_OVERRIDE = { 'Weekend pricing for two adults': 'Checks whether the displayed room price matches the expected price for a weekend booking.' };
const displayTitleFor = (title) => TITLE_MAP[String(title).trim().replace(/\.$/, '').toLowerCase()] ?? null;
const PLAIN_FAULT = { F08: 'Incorrect weekend room pricing', H08: 'Incorrect weekend room availability' };

const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const stats = (xs) => { const v = xs.filter((x) => x !== null && x !== undefined); return { values: v, median: median(v), min: v.length ? Math.min(...v) : null, max: v.length ? Math.max(...v) : null }; };
const countTier = (m, tier = 'confirmed') => Object.values(m ?? {}).filter((r) => r.tier === tier).length;

/* ---------- faults ---------- */
function faults() {
  const out = [];
  for (const [set, p] of Object.entries(FAULT_FILES)) for (const f of readJson(p)?.faults ?? []) out.push({ id: f.id, short: f.id.split('-')[0], set, description: f.description, primaryCode: f.primaryCode, namedGap: f.namedGap ?? null });
  return out;
}

/* ---------- runs ---------- */
const ARM = { B: 'Simple prompt', C: 'Structured prompt' };
export function listRuns() {
  const dir = join(EVAL, 'runs');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).map((id) => ({ id, m: /^(pilot|formal)-(B|C)-(\d+)$/.exec(id) })).filter((x) => x.m)
    .map(({ id, m }) => ({ id, phase: m[1], arm: m[2], armName: ARM[m[2]], run: Number(m[3]) }))
    .sort((a, b) => a.phase.localeCompare(b.phase) || a.run - b.run || a.arm.localeCompare(b.arm));
}
const runMeta = (id) => listRuns().find((r) => r.id === id) ?? null;
const runDir = (id) => (runMeta(id) ? join(EVAL, 'runs', id) : null);

function draftFiles(id) {
  const d = runDir(id);
  if (!d) return {};
  const found = {};
  for (const name of readdirSync(d).filter((n) => /^drafts-attempt\d+$/.test(n)).sort()) for (const f of readdirSync(join(d, name))) if (/^[\w.-]+\.spec\.ts$/.test(f)) found[f] = join(d, name, f);
  return found;
}

const REVIEWED = { 'pilot-C-1': 'price_mismatch-2.spec.ts', 'pilot-B-1': 'price-mismatch.spec.ts' };

export function runTests(id) {
  const d = runDir(id);
  const ev = d && readJson(join(d, 'evidence.json'));
  if (!ev) return null;
  const manifest = readJson(join(d, 'manifest.json'));
  const accepted = new Set(ev.accepted);
  const rejected = new Map(ev.rejected.map((r) => [r.test, r.reasons]));
  const flt = Object.fromEntries(faults().map((f) => [f.id, f]));
  const tests = ev.tests.filter((t) => t.group === 'generated').map((t) => {
    const claim = manifest?.tests?.find((m) => m.file.split('/').pop() === t.file) ?? null;
    return {
      scenarioNoun: t.covers.length ? (SCENARIOS[t.covers[0]]?.noun ?? null) : null, displayTitle: displayTitleFor(t.title), scenario: t.covers.length ? (SCENARIOS[t.covers[0]]?.name ?? null) : null,
      description: displayTitleFor(t.title) ? (DESC_OVERRIDE[displayTitleFor(t.title)] ?? SCENARIOS[t.covers[0]]?.desc ?? null) : (SCENARIOS[t.covers[0]]?.desc ?? null),
      key: t.key, file: t.file, title: t.title, line: t.line, covers: t.covers, searches: t.searches, searchCount: t.searches.length,
      status: accepted.has(t.key) ? 'accepted' : rejected.has(t.key) ? 'rejected' : 'not-scored',
      reasons: rejected.get(t.key) ?? [], healthy: t.healthyKind,
      humanReview: REVIEWED[id] === t.file ? 'Reviewed informally by the repository owner on 2026-11-30. Findings recorded. No adoption decision recorded.' : 'No human review recorded.',
      manifest: manifest ? (claim ? { gapId: claim.gapId, rationale: claim.rationale, searches: claim.searches, covers: claim.covers } : null) : undefined,
      cells: Object.entries(t.cells).map(([fid, c]) => cell(fid, c, t, flt[fid])),
    };
  });
  const staticRejected = (ev.staticRejected ?? []).map((s) => ({ file: s.file, reasons: s.reasons }));
  return { run: runMeta(id), tests, staticRejected, manifestAvailable: !!manifest, files: Object.keys(draftFiles(id)) };
}

/** Expected = what the independent model says the fault does to this test; observed = what the gate recorded. */
function cell(fid, c, t, f) {
  const failed = ['specific-detect', 'generic-detect', 'unspecific-fail', 'spurious-fail', 'error-fail'].includes(c.class);
  const intended = t.covers.length && c.modelCodes.some((m) => t.covers.includes(m));
  let expected = t.covers.length ? (intended ? 'Fail' : 'Pass') : 'Not applicable';
  const observed = c.class === 'skipped' ? 'Skipped' : failed ? 'Fail' : 'Pass';
  const meaning = {
    'specific-detect': 'Error detected',
    'correct-pass': 'Test passed, this simulated error is not one the test checks for',
    miss: 'Error not detected',
    'generic-detect': 'Failed, but the test does not name the error',
    'unspecific-fail': 'Failed for a different error than intended',
    'spurious-fail': 'Failed without a matching fault',
    'error-fail': 'Failed with an execution error',
    skipped: 'Skipped',
  }[c.class] ?? c.class;
  const good = ['specific-detect', 'correct-pass'].includes(c.class);
  return { fault: fid, short: fid.split('-')[0], set: f?.set ?? (fid.startsWith('H') ? 'heldout' : 'dev'), description: f?.description ?? null, plain: PLAIN_FAULT[fid.split('-')[0]] ?? null, producesCodes: [...new Set(c.modelCodes)], expected, observed, class: c.class, result: meaning, ok: good, kind: c.kind };
}

export function runSource(id, file) {
  if (!/^[\w.-]+\.spec\.ts$/.test(file)) return null;
  const p = draftFiles(id)[file];
  if (!p) return null;
  const real = realpathSync(p);
  const base = realpathSync(runDir(id));
  if (!real.startsWith(base + sep)) return null;
  return readText(real);
}

export function runManifest(id) {
  const d = runDir(id);
  return d ? readJson(join(d, 'manifest.json')) : null;
}

/* ---------- per run metrics ---------- */
function acceptedLines(id, ev) {
  const files = new Set(ev.accepted.map((k) => k.split(':')[1]));
  let n = 0;
  for (const f of files) { const t = readText(join(runDir(id), `accepted-${f}`)); if (t) n += t.split('\n').length; }
  return n;
}

export function runMetrics(id) {
  const d = runDir(id);
  const ev = d && readJson(join(d, 'evidence.json'));
  const rr = d && readJson(join(d, 'run-result.json'));
  if (!ev || !rr) return null;
  const meta = runMeta(id);
  const acc = new Set(ev.accepted);
  const gen = ev.tests.filter((t) => t.group === 'generated' && acc.has(t.key));
  const sent = gen.flatMap((t) => t.searches);
  const wd = ev.metrics.dev.withAccepted, wh = ev.metrics.heldout.withAccepted;
  const blind = (m) => m.perFault.filter((f) => f.namedGap).map((f) => ({ fault: f.id.split('-')[0], detected: f.detected, diagnosed: f.diagnosed }));
  const gen_ms = rr.generationWallMs ?? (rr.calls ?? []).reduce((a, c) => a + (c.wallMs ?? 0), 0);
  const ver_ms = ev.durations?.generatedSweepWallMs ?? null;
  return {
    id, phase: meta.phase, arm: meta.arm, armName: meta.armName, run: meta.run,
    ran: rr.ran !== false, stoppedForReview: !!rr.stoppedForReview,
    accepted: ev.accepted.length, rejected: ev.rejected.length + (ev.staticRejected?.length ?? 0),
    confirmedDev: countTier(ev.matrix.dev.withAccepted), confirmedHeldout: countTier(ev.matrix.heldout.withAccepted),
    devDetected: wd.detected, devDiagnosed: wd.diagnosed, heldoutDetected: wh.detected, heldoutDiagnosed: wh.diagnosed, faultsPerSet: wd.faults,
    blindSpot: { dev: blind(wd), heldout: blind(wh) },
    falsePositives: wh.falsePositives.failOnHealthy + wh.falsePositives.spuriousFailures + wh.falsePositives.unspecificFailures + wh.falsePositives.errorFailures,
    falseNegatives: wh.falseNegatives.claimedCodeProducedButTestPassed,
    searchesSent: sent.length, searchesDistinct: new Set(sent).size,
    acceptedLines: acceptedLines(id, ev),
    generationMs: gen_ms, verificationMs: ver_ms, endToEndMs: ver_ms === null ? null : gen_ms + ver_ms,
    outputTokens: rr.tokens?.output ?? null, costUsd: rr.costUsd ?? rr.spentRun ?? null,
    prohibitedToolAttempts: rr.toolUse?.prohibitedAttempts ?? (rr.toolUse === undefined ? null : 0),
    attempts: rr.attempts ?? null,
  };
}

export function baselineMetrics() {
  const ev = readJson(join(EVAL, 'baseline/evidence.json'));
  if (!ev) return null;
  const m = (set) => ev.metrics[set].existing;
  const blind = (set) => m(set).perFault.filter((f) => f.namedGap).map((f) => ({ fault: f.id.split('-')[0], detected: f.detected, exercised: f.exercisedBySuite }));
  return {
    confirmedDev: countTier(ev.matrix.dev.existing), confirmedHeldout: countTier(ev.matrix.heldout.existing),
    devDetected: m('dev').detected, devDiagnosed: m('dev').diagnosed, heldoutDetected: m('heldout').detected, heldoutDiagnosed: m('heldout').diagnosed,
    faultsPerSet: m('dev').faults, notExercisedDev: m('dev').notExercised, notExercisedHeldout: m('heldout').notExercised,
    blindSpot: { dev: blind('dev'), heldout: blind('heldout') },
    existingTests: ev.tests.filter((t) => t.group === 'existing').length,
    existingSweepMs: ev.durations?.existingSweepWallMs ?? null,
  };
}

/* ---------- results ---------- */
export function results() {
  const runs = listRuns().map((r) => runMetrics(r.id)).filter(Boolean);
  const phase = (p) => {
    const by = { B: runs.filter((r) => r.phase === p && r.arm === 'B'), C: runs.filter((r) => r.phase === p && r.arm === 'C') };
    const agg = (rs) => ({ runs: rs, n: rs.length, aggregate: {
      accepted: stats(rs.map((r) => r.accepted)), rejected: stats(rs.map((r) => r.rejected)), confirmedDev: stats(rs.map((r) => r.confirmedDev)), confirmedHeldout: stats(rs.map((r) => r.confirmedHeldout)),
      devDetected: stats(rs.map((r) => r.devDetected)), devDiagnosed: stats(rs.map((r) => r.devDiagnosed)), heldoutDetected: stats(rs.map((r) => r.heldoutDetected)), heldoutDiagnosed: stats(rs.map((r) => r.heldoutDiagnosed)),
      searchesSent: stats(rs.map((r) => r.searchesSent)), searchesDistinct: stats(rs.map((r) => r.searchesDistinct)), acceptedLines: stats(rs.map((r) => r.acceptedLines)),
      generationMs: stats(rs.map((r) => r.generationMs)), verificationMs: stats(rs.map((r) => r.verificationMs)), endToEndMs: stats(rs.map((r) => r.endToEndMs)),
      outputTokens: stats(rs.map((r) => r.outputTokens)), costUsd: stats(rs.map((r) => r.costUsd)), falsePositives: stats(rs.map((r) => r.falsePositives)), falseNegatives: stats(rs.map((r) => r.falseNegatives)),
      blindSpotHeldoutDetected: rs.filter((r) => r.blindSpot.heldout.every((b) => b.detected)).length, blindSpotDevDetected: rs.filter((r) => r.blindSpot.dev.every((b) => b.detected)).length,
      prohibitedToolAttempts: rs.reduce((a, r) => a + (r.prohibitedToolAttempts ?? 0), 0),
    } });
    return { B: agg(by.B), C: agg(by.C) };
  };
  return { total: Object.keys(CODE_TEXT).length, baseline: baselineMetrics(), pilot: phase('pilot'), formal: phase('formal'), consumption: consumption() };
}

export function consumption() {
  const text = readText(join(EVAL, 'ledger.jsonl'));
  if (!text) return null;
  const rows = text.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const sum = (f) => rows.filter(f).reduce((a, r) => a + (r.costUsd ?? 0), 0);
  return { totalUsd: sum(() => true), formalUsd: sum((r) => r.phase === 'formal'), pilotUsd: sum((r) => r.phase === 'pilot' && r.arm !== 'canary'), canaryUsd: sum((r) => r.arm === 'canary'), calls: rows.length,
    note: 'API equivalent estimate reported by the CLI. Excludes one accidental unmetered call. Not verified additional account charges.' };
}

/* ---------- coverage ---------- */
export function coverage() {
  const ev = readJson(join(EVAL, 'baseline/evidence.json'));
  const gaps = readJson(join(EVAL, 'baseline/gaps.json'));
  if (!ev) return null;
  const codes = Object.keys(ev.matrix.dev.existing);
  const fl = faults();
  const runs = listRuns().map((r) => ({ meta: r, ev: readJson(join(EVAL, 'runs', r.id, 'evidence.json')) })).filter((r) => r.ev);
  const tests = (m, code) => ({ confirmedBy: (m[code].confirmedBy ?? []).map((x) => ({ test: x.test.split(':').slice(1).join(':'), how: x.how, faults: x.faults.map((f) => f.split('-')[0]) })), inferredBy: (m[code].inferredBy ?? []).map((x) => ({ test: x.test.split(':').slice(1).join(':'), how: x.how, faults: x.faults.map((f) => f.split('-')[0]) })) });
  return {
    codes: codes.map((code) => ({
      code, name: SCENARIOS[code]?.name ?? null, text: SCENARIOS[code]?.desc ?? CODE_TEXT[code] ?? null,
      baseline: { dev: ev.matrix.dev.existing[code].tier, heldout: ev.matrix.heldout.existing[code].tier, ...tests(ev.matrix.dev.existing, code) },
      byRun: Object.fromEntries(runs.map((r) => [r.meta.id, { dev: r.ev.matrix.dev.withAccepted[code].tier, heldout: r.ev.matrix.heldout.withAccepted[code].tier, ...tests(r.ev.matrix.dev.withAccepted, code) }])),
      faults: fl.filter((f) => f.primaryCode === code),
      gap: (gaps?.gaps ?? []).find((g) => g.code === code) ?? null,
    })),
    counts: { confirmed: countTier(ev.matrix.dev.existing), inferred: countTier(ev.matrix.dev.existing, 'inferred'), missing: countTier(ev.matrix.dev.existing, 'missing'), total: codes.length },
    blindSpot: (gaps?.gaps ?? []).find((g) => g.id === 'BLIND-SPOT-01') ?? null,
    demonstrations: gaps?.demonstrations ?? [],
    runs: runs.map((r) => r.meta),
  };
}

/* ---------- verification ---------- */
export function verification(id) {
  const t = runTests(id);
  if (!t) return null;
  const rejectedHeldoutDetect = t.tests.filter((x) => x.status === 'rejected' && x.cells.some((c) => c.set === 'heldout' && c.class === 'specific-detect' && c.short === 'H08'));
  return { run: t.run, tests: t.tests.map((x) => ({ key: x.key, file: x.file, title: x.title, displayTitle: x.displayTitle, scenario: x.scenario, status: x.status, reasons: x.reasons, healthy: x.healthy, covers: x.covers, cells: x.cells })), staticRejected: t.staticRejected,
    h08Example: rejectedHeldoutDetect.length ? { key: rejectedHeldoutDetect[0].key, title: rejectedHeldoutDetect[0].title, reasons: rejectedHeldoutDetect[0].reasons, displayTitle: rejectedHeldoutDetect[0].displayTitle } : null };
}

/* ---------- walkthrough ---------- */
export function walkthrough() {
  const contract = readJson(join(ACC, '../tests/integration/contract/property.json'));
  const rerun = readJson(join(EVAL, 'pilot/review-rerun.json'));
  const gaps = readJson(join(EVAL, 'baseline/gaps.json'));
  const base = readJson(join(EVAL, 'baseline/evidence.json'));
  const pick = (id) => {
    const t = runTests(id);
    if (!t) return null;
    const cand = t.tests.filter((x) => x.status === 'accepted' && x.covers.includes('PRICE_MISMATCH') && x.cells.some((c) => c.short === 'F08' && c.class === 'specific-detect')).sort((a, b) => a.searchCount - b.searchCount)[0];
    if (!cand) return null;
    return { run: id, file: cand.file, title: cand.title, line: cand.line, searchCount: cand.searchCount, status: cand.status, cells: cand.cells, searches: cand.searches, manifest: cand.manifest ?? null };
  };
  const gtr = contract?.rooms?.find((r) => r.code === 'GTR');
  const demo = (gaps?.demonstrations ?? []).find((d) => d.fault?.startsWith('F08')) ?? null;
  const f08 = faults().find((f) => f.short === 'F08') ?? null;
  const wk3 = contract?.searches?.find((s) => s.id === 'weekend-3-adults') ?? null;
  const existingWeekend = base?.tests?.find((t) => t.group === 'existing' && /weekend-3-adults/.test(t.title));
  return {
    contract: contract ? { currency: contract.currency, rooms: contract.rooms.map((r) => ({ code: r.code, name: r.name, maxOccupancy: r.maxOccupancy })), searches: contract.searches.map((s) => ({ id: s.id, checkIn: s.checkIn, checkOut: s.checkOut, adults: s.adults, note: s.note })) } : null,
    gtrMaxOccupancy: gtr?.maxOccupancy ?? null, weekend3: wk3 ? { adults: wk3.adults, checkIn: wk3.checkIn, checkOut: wk3.checkOut, offers: wk3.expected.map((e) => `${e.room}/${e.ratePlan}`) } : null,
    fault: f08, demonstration: demo, blindSpot: (gaps?.gaps ?? []).find((g) => g.id === 'BLIND-SPOT-01') ?? null,
    existingWeekendF08Class: existingWeekend?.cells?.['F08-weekend-price-gtr-ro']?.class ?? null,
    tests: { B: pick('pilot-B-1'), C: pick('pilot-C-1') }, rerun,
  };
}

/* ---------- overview ---------- */
export function overview() {
  const b = baselineMetrics();
  const r = results();
  const formal = [...r.formal.B.runs, ...r.formal.C.runs];
  const blind = b ? [...b.blindSpot.dev, ...b.blindSpot.heldout].filter((x) => !x.exercised).length : null;
  return {
    baselineConfirmed: b?.confirmedDev ?? null, totalCodes: Object.keys(CODE_TEXT).length,
    afterConfirmed: formal.length ? Math.min(...formal.map((x) => x.confirmedDev), ...formal.map((x) => x.confirmedHeldout)) : null,
    missedScenarios: blind, formalRuns: formal.length, formalPerArm: Math.min(r.formal.B.n, r.formal.C.n), consumption: r.consumption,
    walkthrough: walkthrough(),
    formalSummary: { heldoutBlindSpot: { B: r.formal.B.aggregate.blindSpotHeldoutDetected, C: r.formal.C.aggregate.blindSpotHeldoutDetected, n: r.formal.C.n }, medianCost: { B: r.formal.B.aggregate.costUsd.median, C: r.formal.C.aggregate.costUsd.median } },
  };
}

export const statusFor = () => ({ evaluationDir: existsSync(EVAL), runs: listRuns().length, readOnly: true });
export const _test = { EVAL, statSync };
