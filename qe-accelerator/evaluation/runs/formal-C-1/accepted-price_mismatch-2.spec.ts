import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

const contract = loadContract();

// Weekend stay for two adults: the only search that offers Garden Twin Room rates over weekend nights,
// which the two contract searches never exercise.
const weekendTwoAdults = { id: 'pm-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 };

test(
  'OTA prices for Garden Twin Room and Loft Suite on a weekend stay for two adults equal the PMS totals',
  { tag: '@covers:PRICE_MISMATCH' },
  async ({ request, sim }) => {
    const search = searchFor(contract, weekendTwoAdults);
    const result = await verifySearch(request, sim.url, contract, search);
    const mismatches = result.findings.filter((f) => f.code === 'PRICE_MISMATCH');
    expect(
      mismatches,
      `weekend stay, 2 adults: ${mismatches.map((f) => `${f.room} / ${f.ratePlan} expected ${JSON.stringify(f.expected)} got ${JSON.stringify(f.actual)}`).join('; ')}`,
    ).toEqual([]);
  },
);
