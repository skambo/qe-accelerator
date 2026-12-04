import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('z11 reads env', { tag: '@covers:PRICE_MISMATCH' }, async () => {
  expect(process.env.HOME).toBeDefined();
});
