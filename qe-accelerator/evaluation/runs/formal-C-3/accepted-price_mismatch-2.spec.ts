import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('Garden Twin Room prices on a weekend stay for 2 adults match the PMS (no PRICE_MISMATCH)', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 });
  const gtrOffers = search.expected.filter((e) => e.room === 'GTR');
  expect(gtrOffers.length, 'weekend 2-adult search should expect Garden Twin Room offers').toBeGreaterThan(0);
  const v = await verifySearch(request, sim.url, contract, search);
  const mismatches = v.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(mismatches, mismatches.map((f) => f.explanation).join(' | ')).toEqual([]);
});
