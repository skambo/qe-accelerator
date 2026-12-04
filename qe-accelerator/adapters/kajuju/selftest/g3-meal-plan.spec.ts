import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('g3 meal plan labels match the contract midweek', { tag: '@covers:MEAL_PLAN_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'probe', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 });
  const result = await verifySearch(request, sim.url, contract, search);
  expect(result.findings.filter((f) => f.code === 'MEAL_PLAN_MISMATCH'), 'MEAL_PLAN_MISMATCH').toEqual([]);
});
