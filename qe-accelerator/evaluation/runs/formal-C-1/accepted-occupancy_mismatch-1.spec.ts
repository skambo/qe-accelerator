import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const contract = loadContract();

const stays = [
  { id: 'oc-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'oc-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'oc-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'oc-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test(
  'OTA maximum occupancy on each offered room equals the approved room occupancy',
  { tag: '@covers:OCCUPANCY_MISMATCH' },
  async ({ request, sim }) => {
    for (const stay of stays) {
      const search = searchFor(contract, stay);
      const result = await verifySearch(request, sim.url, contract, search);
      const mismatches = result.findings.filter((f) => f.code === 'OCCUPANCY_MISMATCH');
      expect(
        mismatches,
        `${stay.checkIn} to ${stay.checkOut}, ${stay.adults} adults: OTA occupancy differs from the contract`,
      ).toEqual([]);
    }
  },
);
