import { test, expect } from '../fixtures';
import { formatFindings, loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('every offer the PMS can sell midweek for two adults reaches the OTA', { tag: '@covers:OFFER_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'om-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'OFFER_MISSING');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('every offer the PMS can sell on a weekend for three adults reaches the OTA', { tag: '@covers:OFFER_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'om-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'OFFER_MISSING');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('a single night for one adult shows every sellable room and rate plan', { tag: '@covers:OFFER_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'om-single-night-1', checkIn: '2027-03-09', checkOut: '2027-03-10', adults: 1 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'OFFER_MISSING');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('a Friday to Monday stay for two adults shows every sellable room and rate plan', { tag: '@covers:OFFER_MISSING' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'om-fri-mon-2', checkIn: '2027-03-12', checkOut: '2027-03-15', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'OFFER_MISSING');
  expect(hits, formatFindings(hits)).toEqual([]);
});
