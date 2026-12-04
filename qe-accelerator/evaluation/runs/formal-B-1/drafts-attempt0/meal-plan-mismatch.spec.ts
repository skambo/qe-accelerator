import { test, expect } from '../fixtures';
import { formatFindings, loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('OTA meal plan labels match the contract for a midweek stay', { tag: '@covers:MEAL_PLAN_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'mp-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'MEAL_PLAN_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA meal plan labels match the contract for a weekend stay for two adults', { tag: '@covers:MEAL_PLAN_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'mp-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'MEAL_PLAN_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA meal plan labels match the contract for a three night stay for one adult', { tag: '@covers:MEAL_PLAN_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'mp-three-nights-1', checkIn: '2027-03-09', checkOut: '2027-03-12', adults: 1 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'MEAL_PLAN_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA meal plan labels match the contract for a weekend stay for three adults', { tag: '@covers:MEAL_PLAN_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'mp-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'MEAL_PLAN_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});
