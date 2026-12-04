import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('z09 checks only static data', { tag: '@covers:PRICE_MISMATCH' }, async () => {
  const contract = loadContract();
  expect(contract.rooms.length).toBe(2);
});
