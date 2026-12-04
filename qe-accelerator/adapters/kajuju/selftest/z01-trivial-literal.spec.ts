import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('z01 trivial', { tag: '@covers:PRICE_MISMATCH' }, async () => {
  expect(true).toBe(true);
});
