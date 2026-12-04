import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'oc-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'oc-midweek-1', checkIn: '2027-03-02', checkOut: '2027-03-03', adults: 1 },
  { id: 'oc-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
];

test('OTA max occupancy of every offered room matches the contract', { tag: '@covers:OCCUPANCY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    const bad = v.findings.filter((f) => f.code === 'OCCUPANCY_MISMATCH');
    expect(bad, `${q.id}\n${formatFindings(bad)}`).toEqual([]);
  }
});
