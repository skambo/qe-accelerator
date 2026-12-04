import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('weekend stay for 2 adults: Garden Twin Room prices match the PMS (no PRICE_MISMATCH)', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 });
  const verification = await verifySearch(request, sim.url, contract, search);
  const mismatches = verification.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(mismatches, mismatches.map((f) => f.explanation).join(' | ')).toEqual([]);
});
