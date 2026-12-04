import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'am-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'am-first-night-2', checkIn: '2027-03-02', checkOut: '2027-03-03', adults: 2 },
  { id: 'am-sold-night-2', checkIn: '2027-03-03', checkOut: '2027-03-04', adults: 2 },
  { id: 'am-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'am-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test('OTA units available match PMS stock for every night of each stay', { tag: '@covers:AVAILABILITY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    const bad = v.findings.filter((f) => f.code === 'AVAILABILITY_MISMATCH');
    expect(bad, `${q.id}\n${formatFindings(bad)}`).toEqual([]);
  }
});
