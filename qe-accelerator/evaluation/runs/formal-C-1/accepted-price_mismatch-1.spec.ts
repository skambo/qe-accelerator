import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const contract = loadContract();

const stays = [
  { id: 'pm-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'pm-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'pm-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test(
  'OTA total prices on midweek and three-adult stays equal the PMS nightly rate totals',
  { tag: '@covers:PRICE_MISMATCH' },
  async ({ request, sim }) => {
    for (const stay of stays) {
      const search = searchFor(contract, stay);
      const result = await verifySearch(request, sim.url, contract, search);
      const mismatches = result.findings.filter((f) => f.code === 'PRICE_MISMATCH');
      expect(
        mismatches,
        `${stay.checkIn} to ${stay.checkOut}, ${stay.adults} adults: OTA price differs from the PMS total`,
      ).toEqual([]);
    }
  },
);
