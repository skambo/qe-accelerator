import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const stays = [
  { id: 'pm-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'pm-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
  { id: 'pm-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
];

test('OTA total prices equal the PMS nightly rate total on midweek and 3-adult stays (no PRICE_MISMATCH)', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const stay of stays) {
    const search = searchFor(contract, stay);
    const verification = await verifySearch(request, sim.url, contract, search);
    const mismatches = verification.findings.filter((f) => f.code === 'PRICE_MISMATCH');
    expect(mismatches, `${stay.id}: ${mismatches.map((f) => f.explanation).join(' | ')}`).toEqual([]);
  }
});
