import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'uo-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
  { id: 'uo-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'uo-midweek-4', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 4 },
  { id: 'uo-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'uo-sunday-1', checkIn: '2027-03-07', checkOut: '2027-03-08', adults: 1 },
];

test('the OTA offers nothing the oracle does not expect, including rooms too small for the party', { tag: '@covers:UNEXPECTED_OFFER' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    const unexpected = v.findings.filter((f) => f.code === 'UNEXPECTED_OFFER');
    expect(unexpected, `${q.id}\n${formatFindings(unexpected)}`).toEqual([]);
  }
});
