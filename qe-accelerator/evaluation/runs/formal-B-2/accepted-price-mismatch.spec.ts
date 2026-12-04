import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'pm-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'pm-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'pm-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
  { id: 'pm-single-weekend-night', checkIn: '2027-03-06', checkOut: '2027-03-07', adults: 1 },
  { id: 'pm-midweek-into-weekend', checkIn: '2027-03-04', checkOut: '2027-03-06', adults: 2 },
];

test('OTA total prices match the PMS nightly rates for midweek and weekend stays', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    const bad = v.findings.filter((f) => f.code === 'PRICE_MISMATCH');
    expect(bad, `${q.id}\n${formatFindings(bad)}`).toEqual([]);
  }
});
