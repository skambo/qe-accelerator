import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'am-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'am-sold-night', checkIn: '2027-03-03', checkOut: '2027-03-04', adults: 2 },
  { id: 'am-free-night', checkIn: '2027-03-01', checkOut: '2027-03-02', adults: 2 },
  { id: 'am-week-1', checkIn: '2027-03-02', checkOut: '2027-03-09', adults: 1 },
  { id: 'am-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test('available unit counts on the OTA equal the PMS-derived counts', { tag: '@covers:AVAILABILITY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    const mismatches = v.findings.filter((f) => f.code === 'AVAILABILITY_MISMATCH');
    expect(mismatches, `${q.id}\n${formatFindings(mismatches)}`).toEqual([]);
  }
});
