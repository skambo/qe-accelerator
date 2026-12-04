import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const stays = [
  { id: 'om-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'om-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'om-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'om-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test('every offer the PMS can sell for the party appears on the OTA (no OFFER_MISSING)', { tag: '@covers:OFFER_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const stay of stays) {
    const search = searchFor(contract, stay);
    expect(search.expected.length, `${stay.id} should expect offers`).toBeGreaterThan(0);
    const v = await verifySearch(request, sim.url, contract, search);
    const missing = v.findings.filter((f) => f.code === 'OFFER_MISSING');
    expect(missing, `${stay.id}: ${missing.map((f) => `${f.room}/${f.ratePlan}`).join(', ')}`).toEqual([]);
  }
});
