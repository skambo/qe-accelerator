import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'om-midweek-1', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 1 },
  { id: 'om-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'om-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
  { id: 'om-sunday-3', checkIn: '2027-03-07', checkOut: '2027-03-09', adults: 3 },
  { id: 'om-monday-1', checkIn: '2027-03-01', checkOut: '2027-03-02', adults: 1 },
];

test('every offer the reference oracle expects is present on the OTA', { tag: '@covers:OFFER_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    const missing = v.findings.filter((f) => f.code === 'OFFER_MISSING');
    expect(missing, `${q.id}\n${formatFindings(missing)}`).toEqual([]);
  }
});
