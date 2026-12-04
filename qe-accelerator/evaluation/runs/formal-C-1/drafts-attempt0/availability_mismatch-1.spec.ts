import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const contract = loadContract();

const stays = [
  { id: 'am-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'am-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'am-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'am-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test(
  'OTA units available equal the PMS units sellable for the whole stay (no AVAILABILITY_MISMATCH)',
  { tag: '@covers:AVAILABILITY_MISMATCH' },
  async ({ request, sim }) => {
    for (const stay of stays) {
      const search = searchFor(contract, stay);
      const result = await verifySearch(request, sim.url, contract, search);
      const mismatches = result.findings.filter((f) => f.code === 'AVAILABILITY_MISMATCH');
      expect(
        mismatches,
        `${stay.checkIn} to ${stay.checkOut}, ${stay.adults} adults: OTA availability differs from the PMS`,
      ).toEqual([]);
    }
  },
);
