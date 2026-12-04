import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
  { id: 'weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'midweek-1', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 1 },
  { id: 'midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'sold-night-2', checkIn: '2027-03-03', checkOut: '2027-03-04', adults: 2 },
  { id: 'early-2', checkIn: '2027-03-01', checkOut: '2027-03-03', adults: 2 },
  { id: 'thu-sat-2', checkIn: '2027-03-04', checkOut: '2027-03-06', adults: 2 },
  { id: 'sat-mon-1', checkIn: '2027-03-06', checkOut: '2027-03-08', adults: 1 },
  { id: 'long-3', checkIn: '2027-03-09', checkOut: '2027-03-13', adults: 3 },
];

test('OFFER_MISSING: every offer the PMS can sell is shown on the OTA across varied stays and party sizes', { tag: '@covers:OFFER_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  const problems: string[] = [];
  let sent = 0;
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    sent++;
    const hits = v.findings.filter((f) => f.code === 'OFFER_MISSING');
    if (hits.length) problems.push(`${q.id}:\n${formatFindings(hits)}`);
  }
  expect(sent).toBe(queries.length);
  expect(problems, problems.join('\n')).toEqual([]);
});
