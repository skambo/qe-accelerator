import { test } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { loadContract, verifySearch } from '../../../../tests/integration/check';
import { searchFor } from '../../../../tests/integration/support/oracle';
import { PROFILES } from '../../../../tests/integration/sim/profiles';
import { startSim } from '../../../../tests/integration/sim/server';
import type { Fault } from '../../../../tests/integration/sim/faults';
import { modelCodes } from '../impact';

/**
 * Gate probe (protected). For every fault and every search in PROBE_INPUT it records, independently of any
 * generated test: the codes the impact model says the fault must produce, and the codes the checker really
 * produces against a simulator with that fault. It also checks the oracle against the approved contract.
 */
type Query = { checkIn: string; checkOut: string; adults: number };
const input = JSON.parse(readFileSync(process.env.PROBE_INPUT!, 'utf8')) as { faults: Fault[]; searches: Query[] };
const key = (q: Query) => `${q.checkIn}|${q.checkOut}|${q.adults}`;

test('probe', async ({ request }) => {
  const contract = loadContract();
  const out: Record<string, unknown> = { oracleMatchesContract: true, oracleMismatches: [] as string[], cells: [] as unknown[] };

  for (const s of contract.searches) {
    const built = searchFor(contract, { id: s.id, checkIn: s.checkIn, checkOut: s.checkOut, adults: s.adults });
    if (JSON.stringify(built.expected) !== JSON.stringify(s.expected)) {
      out.oracleMatchesContract = false;
      (out.oracleMismatches as string[]).push(s.id);
    }
  }

  for (const fault of [null, ...input.faults] as Array<Fault | null>) {
    const sim = await startSim(PROFILES.good, fault ?? undefined);
    try {
      for (const q of input.searches) {
        const search = searchFor(contract, { id: key(q), ...q });
        const result = await verifySearch(request, sim.url, contract, search);
        (out.cells as unknown[]).push({
          fault: fault?.id ?? 'healthy',
          search: key(q),
          expectedOffers: search.expected.map((e) => `${e.room}/${e.ratePlan}`),
          model: fault ? modelCodes(contract, search, fault) : [],
          checker: result.findings.map((f) => f.code).sort(),
        });
      }
    } finally {
      await sim.close();
    }
  }
  writeFileSync(process.env.PROBE_OUTPUT!, JSON.stringify(out, null, 2));
});
