import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const contract = loadContract();

const stays = [
  { id: 'uo-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'uo-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
  { id: 'uo-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'uo-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
];

test(
  'OTA offers no room and rate plan beyond what the oracle expects for the party size',
  { tag: '@covers:UNEXPECTED_OFFER' },
  async ({ request, sim }) => {
    for (const stay of stays) {
      const search = searchFor(contract, stay);
      const result = await verifySearch(request, sim.url, contract, search);
      const extra = result.findings.filter((f) => f.code === 'UNEXPECTED_OFFER');
      expect(
        extra,
        `${stay.checkIn} to ${stay.checkOut}, ${stay.adults} adults: unexpected offers ${extra.map((f) => `${f.room} / ${f.ratePlan}`).join(', ')}`,
      ).toEqual([]);
    }
  },
);
