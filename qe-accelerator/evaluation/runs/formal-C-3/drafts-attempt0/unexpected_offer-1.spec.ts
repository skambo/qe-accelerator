import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const stays = [
  { id: 'uo-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'uo-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test('rooms too small for a party of 3 are not offered on the OTA (no UNEXPECTED_OFFER)', { tag: '@covers:UNEXPECTED_OFFER' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const stay of stays) {
    const search = searchFor(contract, stay);
    expect(search.expected.length, `${stay.id} should expect offers`).toBeGreaterThan(0);
    const v = await verifySearch(request, sim.url, contract, search);
    const unexpected = v.findings.filter((f) => f.code === 'UNEXPECTED_OFFER');
    expect(unexpected, `${stay.id}: ${unexpected.map((f) => `${f.room}/${f.ratePlan}`).join(', ')}`).toEqual([]);
  }
});
