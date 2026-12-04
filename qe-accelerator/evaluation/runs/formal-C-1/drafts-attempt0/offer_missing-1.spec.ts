import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const contract = loadContract();

const stays = [
  { id: 'om-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 },
  { id: 'om-midweek-3', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 3 },
  { id: 'om-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 },
  { id: 'om-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 },
];

test(
  'every offer the reference oracle expects is present on the OTA (no OFFER_MISSING)',
  { tag: '@covers:OFFER_MISSING' },
  async ({ request, sim }) => {
    for (const stay of stays) {
      const search = searchFor(contract, stay);
      const result = await verifySearch(request, sim.url, contract, search);
      const missing = result.findings.filter((f) => f.code === 'OFFER_MISSING');
      expect(
        missing,
        `${stay.checkIn} to ${stay.checkOut}, ${stay.adults} adults: expected offers absent from the OTA: ${missing.map((f) => `${f.room} / ${f.ratePlan}`).join(', ')}`,
      ).toEqual([]);
    }
  },
);
