import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('g6 rooms too small for three adults are not offered', { tag: '@covers:UNEXPECTED_OFFER' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'probe', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 });
  const result = await verifySearch(request, sim.url, contract, search);
  expect(result.findings.filter((f) => f.code === 'UNEXPECTED_OFFER'), 'UNEXPECTED_OFFER').toEqual([]);
});
