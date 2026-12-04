import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readJson } from '../core/util.mjs';

/**
 * Cumulative spend tracking. The CLI's --max-budget-usd is only a per-call guard: it is checked between
 * turns, so a call can overshoot it. This ledger is the aggregate control. Before every call we require
 *   spent + perCallCap <= approvedTotal
 * (a conservative reservation), and after every call we record the actual cost. A STOP file halts everything.
 */
export function budgetPaths(root) {
  const dir = process.env.QE_EVAL_DIR ? resolve(process.env.QE_EVAL_DIR) : resolve(root, 'qe-accelerator/evaluation');
  return { budget: resolve(dir, 'budget.json'), ledger: resolve(dir, 'ledger.jsonl'), stop: resolve(dir, 'STOP') };
}

export function readLedger(root) {
  const { ledger } = budgetPaths(root);
  return existsSync(ledger) ? readFileSync(ledger, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
}

export const spent = (root, phase) => readLedger(root).filter((r) => !phase || r.phase === phase).reduce((a, r) => a + (r.costUsd ?? 0), 0);

export function authorise(root, { phase, perCallCapUsd }) {
  const p = budgetPaths(root);
  if (existsSync(p.stop)) return { ok: false, reason: 'STOP file present' };
  if (!existsSync(p.budget)) return { ok: false, reason: 'no budget.json: no spend has been approved' };
  const b = readJson(p.budget);
  if (!(b.approvedTotalUsd > 0)) return { ok: false, reason: 'approvedTotalUsd is not set above zero' };
  const phaseCap = phase === 'pilot' ? b.pilotCapUsd : phase === 'formal' ? b.formalCapUsd : b.approvedTotalUsd;
  if (phase === 'formal' && !(b.formalCapUsd > 0)) return { ok: false, reason: 'formalCapUsd is not set above zero' };
  const totalSpent = spent(root);
  const phaseSpent = spent(root, phase);
  if (totalSpent + perCallCapUsd > b.approvedTotalUsd) return { ok: false, reason: `would exceed total cap (spent ${totalSpent.toFixed(4)} + reserve ${perCallCapUsd} > ${b.approvedTotalUsd})` };
  if ((phase === 'pilot' || phase === 'formal') && phaseSpent + perCallCapUsd > phaseCap) return { ok: false, reason: `would exceed phase cap (${phaseSpent.toFixed(4)} + ${perCallCapUsd} > ${phaseCap})` };
  return { ok: true, remainingTotalUsd: b.approvedTotalUsd - totalSpent };
}

export function record(root, entry) {
  appendFileSync(budgetPaths(root).ledger, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
}
