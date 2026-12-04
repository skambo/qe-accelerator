import { formatFindings, loadContract, verifySearch } from './check';
import { attachEvidence, expect, test } from './fixtures';

/**
 * SIMULATED guest availability check. For each approved search in the property contract, asks the
 * simulated OTA what a guest sees and compares it with the contract. The configuration profile comes
 * from SIM_PROFILE (good by default).
 *
 * With SIM_PROFILE=broken this spec fails on purpose: a rate plan is unmapped in the channel manager,
 * so rooms the PMS holds never reach the OTA. That run is a demonstration, not part of the normal suite.
 */

const contract = loadContract();

for (const search of contract.searches) {
  test(`SIMULATED: OTA availability matches approved contract, ${search.id}`, async ({ request, sim }, testInfo) => {
    const result = await verifySearch(request, sim.url, contract, search);
    await attachEvidence(testInfo, sim.profile, contract, result);

    expect(
      result.findings,
      `SIMULATED run, "${sim.profile}" configuration. Guest facing availability does not match the approved property contract:\n${formatFindings(result.findings)}`,
    ).toEqual([]);
  });
}
