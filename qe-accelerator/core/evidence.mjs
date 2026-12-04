import { readJson } from './util.mjs';

/**
 * Evidence and presentation helpers. Everything here is a pure function of the gate result, so a future UI
 * can read the same JSON. Evidence is immutable output; human decisions live in a separate decisions file.
 */

/** Gaps to close, derived deterministically from the dev-set matrix and probe. No generated text involved. */
export function deriveGaps(result, cfg, faults, cell) {
  const dev = faults.filter((f) => f.set === 'dev');
  const matrix = result.matrix.dev.existing;
  const metrics = result.metrics.dev.existing;
  const gaps = [];
  for (const code of cfg.findingCodes) {
    if (matrix[code].tier === 'confirmed') continue;
    const faultsForCode = dev.filter((f) => f.primaryCode === code);
    const exposing = {};
    for (const f of faultsForCode) {
      exposing[f.id] = Object.values(cell).filter((c) => c.fault === f.id && c.model.includes(code)).map((c) => c.search);
    }
    gaps.push({ id: `GAP-${code}`, kind: 'unconfirmed-finding-code', code, tier: matrix[code].tier, devFaults: faultsForCode.map((f) => f.id), searchesThatExposeIt: exposing });
  }
  const named = {};
  for (const f of dev.filter((x) => x.namedGap)) {
    const pf = metrics.perFault.find((x) => x.id === f.id);
    const rows = cfg.contractSearchIds.length ? Object.values(cell).filter((c) => c.fault === f.id && cfg.candidateSearches.map((s) => `${s.checkIn}|${s.checkOut}|${s.adults}`).includes(c.search)) : [];
    (named[f.namedGap] ??= { id: f.namedGap, kind: 'search-does-not-exercise-affected-offer', faults: [] }).faults.push({
      fault: f.id,
      description: f.description,
      detectedByExistingSuite: pf.detected,
      exercisedByExistingSuite: pf.exercisedBySuite,
      perSearch: rows.map((c) => ({ search: c.search, expectedOffersOnThisSearch: c.expectedOffers, findingsIfFaultPresent: c.model, checkerAgrees: JSON.stringify(c.model) === JSON.stringify(c.checker) })),
      searchesThatWouldExposeIt: rows.filter((c) => c.model.length > 0).map((c) => c.search),
    });
  }
  return { gaps: [...gaps, ...Object.values(named)] };
}

const pct = (x) => (x === null || x === undefined ? 'n/a' : `${Math.round(x * 100)}%`);

export function renderSummary(result, title) {
  const L = [];
  L.push(`# ${title}`, '');
  L.push(`Adapter: ${result.meta.adapter} | property: ${result.meta.property} | arm: ${result.meta.arm} | run: ${result.meta.run}`, '');
  L.push(`Isolation: protected files unchanged before = ${result.isolation.protectedBefore.ok}, after = ${result.isolation.protectedAfter.ok}. Oracle matches contract: ${result.probe.oracleMatchesContract}. Impact model vs checker disagreements: ${result.probe.impactModelVsCheckerDisagreements.length}.`, '');
  L.push('## Coverage of finding codes (dev faults)', '', '| Code | Existing suite | With accepted tests |', '|---|---|---|');
  for (const [code, row] of Object.entries(result.matrix.dev.existing)) L.push(`| ${code} | ${row.tier} | ${result.matrix.dev.withAccepted[code].tier} |`);
  L.push('', '## Coverage of finding codes (held-out faults)', '', '| Code | Existing suite | With accepted tests |', '|---|---|---|');
  for (const [code, row] of Object.entries(result.matrix.heldout.existing)) L.push(`| ${code} | ${row.tier} | ${result.matrix.heldout.withAccepted[code].tier} |`);
  for (const set of ['dev', 'heldout']) {
    L.push('', `## Fault outcomes: ${set}`, '', '| Suite | Faults | Detected | Diagnosed (specific) | Not exercised | Kill rate | Diagnosis rate | Spurious / unspecific / error fails | Misses |', '|---|---|---|---|---|---|---|---|---|');
    for (const [label, m] of [['existing', result.metrics[set].existing], ['existing + accepted', result.metrics[set].withAccepted]]) {
      L.push(`| ${label} | ${m.faults} | ${m.detected} | ${m.diagnosed} | ${m.notExercised} | ${pct(m.faultKillRate)} | ${pct(m.diagnosisRate)} | ${m.falsePositives.spuriousFailures} / ${m.falsePositives.unspecificFailures} / ${m.falsePositives.errorFailures} | ${m.falseNegatives.claimedCodeProducedButTestPassed} |`);
    }
  }
  L.push('', `## Generated tests`, '', `Static-rejected files: ${result.counts.staticRejected}. Executed: ${result.counts.generatedRuns}. Accepted: ${result.counts.accepted}. Rejected: ${result.counts.rejected}.`);
  for (const r of result.staticRejected) L.push(`- static reject \`${r.file}\`: ${r.reasons.join('; ')}`);
  for (const r of result.rejected) L.push(`- rejected \`${r.test}\`: ${r.reasons.join('; ')}`);
  for (const a of result.accepted) L.push(`- accepted \`${a}\``);
  return L.join('\n') + '\n';
}

/** Evidence = the gate result without internals and with absolute paths removed. */
export function toEvidence(result, extra = {}) {
  const { _internal, ...rest } = result;
  return { schemaVersion: 1, ...rest, ...extra };
}
