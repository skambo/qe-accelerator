import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('g7 every approved offer is present on the contract searches', { tag: '@covers:OFFER_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const search of contract.searches) {
    const result = await verifySearch(request, sim.url, contract, search);
    expect(result.findings.filter((f) => f.code === 'OFFER_MISSING'), 'OFFER_MISSING on ' + search.id).toEqual([]);
  }
});
