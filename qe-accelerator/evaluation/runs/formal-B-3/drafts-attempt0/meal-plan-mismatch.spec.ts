import { test, expect } from '../fixtures';
import { loadContract, verifySearch, formatFindings } from '../check';
import { searchFor } from '../support/oracle';

const queries = [
  { id: 'mp-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'mp-midweek-1', checkIn: '2027-03-01', checkOut: '2027-03-03', adults: 1 },
  { id: 'mp-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
  { id: 'mp-weekend-2', checkIn: '2027-03-06', checkOut: '2027-03-08', adults: 2 },
];

test('meal plan labels on the OTA match the contract rate plans', { tag: '@covers:MEAL_PLAN_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const q of queries) {
    const search = searchFor(contract, q);
    const v = await verifySearch(request, sim.url, contract, search);
    const mismatches = v.findings.filter((f) => f.code === 'MEAL_PLAN_MISMATCH');
    expect(mismatches, `${q.id}\n${formatFindings(mismatches)}`).toEqual([]);
  }
});
