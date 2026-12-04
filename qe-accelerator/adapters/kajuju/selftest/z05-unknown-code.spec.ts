import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('z05 invented requirement', { tag: '@covers:PRICE_SURCHARGE_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  const result = await verifySearch(request, sim.url, contract, contract.searches[0]);
  expect(result.findings.filter((f) => f.code === 'PRICE_MISMATCH')).toEqual([]);
});
