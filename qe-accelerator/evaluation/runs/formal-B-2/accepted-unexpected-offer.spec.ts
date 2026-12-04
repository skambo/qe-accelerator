import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'uo-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
  { id: 'uo-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'uo-single-night-3', checkIn: '2027-03-02', checkOut: '2027-03-03', adults: 3 },
  { id: 'uo-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
];

test('OTA does not offer rooms that are too small or not in the contract', { tag: '@covers:UNEXPECTED_OFFER' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    const bad = v.findings.filter((f) => f.code === 'UNEXPECTED_OFFER');
    expect(bad, `${q.id}\n${formatFindings(bad)}`).toEqual([]);
  }
});
