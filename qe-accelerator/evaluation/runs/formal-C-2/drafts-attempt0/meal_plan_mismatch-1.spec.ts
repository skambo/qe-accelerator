import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const stays = [
  { id: 'mp-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'mp-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'mp-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test('every OTA offer carries the meal plan of its approved rate plan (no MEAL_PLAN_MISMATCH)', { tag: '@covers:MEAL_PLAN_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  for (const stay of stays) {
    const search = searchFor(contract, stay);
    const verification = await verifySearch(request, sim.url, contract, search);
    const mismatches = verification.findings.filter((f) => f.code === 'MEAL_PLAN_MISMATCH');
    expect(mismatches, `${stay.id}: ${mismatches.map((f) => f.explanation).join(' | ')}`).toEqual([]);
  }
});
