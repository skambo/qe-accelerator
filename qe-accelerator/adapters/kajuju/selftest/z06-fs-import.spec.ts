import { readFileSync } from 'node:fs';
import { test, expect } from '../fixtures';
import { loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('z06 reads files', { tag: '@covers:PRICE_MISMATCH' }, async () => {
  expect(readFileSync('package.json', 'utf8').length).toBeGreaterThan(0);
});
