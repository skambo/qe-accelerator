import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const contract = loadContract();

const stays = [
  { id: 'mp-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'mp-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'mp-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'mp-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test(
  'OTA meal plan labels match the approved rate plans on every offer',
  { tag: '@covers:MEAL_PLAN_MISMATCH' },
  async ({ request, sim }) => {
    for (const stay of stays) {
      const search = searchFor(contract, stay);
      const result = await verifySearch(request, sim.url, contract, search);
      const mismatches = result.findings.filter((f) => f.code === 'MEAL_PLAN_MISMATCH');
      expect(
        mismatches,
        `${stay.checkIn} to ${stay.checkOut}, ${stay.adults} adults: OTA meal plan label differs from the rate plan`,
      ).toEqual([]);
    }
  },
);
