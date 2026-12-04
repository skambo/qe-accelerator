import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test.skip('z10 skipped', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const result = await verifySearch(request, sim.url, contract, contract.searches[0]);
  expect(result.findings).toEqual([]);
});
