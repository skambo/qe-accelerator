import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('g1 totals match the approved prices on the contract searches', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const search of contract.searches) {
    const result = await verifySearch(request, sim.url, contract, search);
    expect(result.findings.filter((f) => f.code === 'PRICE_MISMATCH'), 'PRICE_MISMATCH on ' + search.id).toEqual([]);
  }
});
