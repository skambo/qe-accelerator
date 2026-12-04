import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const stays = [
  { id: 'oc-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'oc-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'oc-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'oc-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test('OTA maximum occupancy for each offer matches the approved room capacity', { tag: '@covers:OCCUPANCY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const stay of stays) {
    const search = searchFor(contract, stay);
    const verification = await verifySearch(request, sim.url, contract, search);
    const mismatched = verification.findings.filter((f) => f.code === 'OCCUPANCY_MISMATCH');
    expect(mismatched, `${stay.id}: OTA occupancy differs from the contract`).toEqual([]);
  }
});
