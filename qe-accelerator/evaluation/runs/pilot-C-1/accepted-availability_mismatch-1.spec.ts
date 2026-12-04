import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const stays = [
  { id: 'am-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'am-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'am-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'am-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test('OTA units available match the PMS units for each offer on every stay', { tag: '@covers:AVAILABILITY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const stay of stays) {
    const search = searchFor(contract, stay);
    const verification = await verifySearch(request, sim.url, contract, search);
    const mismatched = verification.findings.filter((f) => f.code === 'AVAILABILITY_MISMATCH');
    expect(mismatched, `${stay.id}: availability differs from the PMS`).toEqual([]);
  }
});
