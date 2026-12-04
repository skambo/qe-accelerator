import { loadContract, verifySearch } from './check';
import { attachEvidence, expect, test } from './fixtures';

/**
 * SIMULATED proof that the check detects the central failure. It always uses fixed profiles, whatever
 * SIM_PROFILE says, so it is green in every run: it passes only because the failure is found.
 */

const contract = loadContract();
const search = contract.searches.find((s) => s.id === 'midweek-2-adults')!;

test('SIMULATED: detects an unmapped rate plan as RATE_PLAN_UNMAPPED', async ({ request, brokenSim }, testInfo) => {
  const result = await verifySearch(request, brokenSim.url, contract, search);
  await attachEvidence(testInfo, brokenSim.profile, contract, result);

  expect(result.findings.map((f) => f.code), 'only the unmapped rate plan should be reported').toEqual(['RATE_PLAN_UNMAPPED']);
  const [finding] = result.findings;
  expect(finding.room).toBe('Garden Twin Room');
  expect(finding.ratePlan).toBe('Bed and Breakfast');
  expect(finding.actual).toMatchObject({ available: 0, pmsRoomsHeld: 1, ratePlanMappedInChannelManager: false });
  expect(finding.explanation).toContain('not distributed to the OTA');
});

test('SIMULATED: the same check is clean once the mapping is corrected', async ({ request, goodSim }, testInfo) => {
  const result = await verifySearch(request, goodSim.url, contract, search);
  await attachEvidence(testInfo, goodSim.profile, contract, result);

  expect(result.findings).toEqual([]);
});
