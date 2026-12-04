import { test, expect } from '../fixtures';
import { formatFindings, loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('a weekend search for three adults shows no room too small for the party', { tag: '@covers:UNEXPECTED_OFFER' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'uo-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'UNEXPECTED_OFFER');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('a midweek search for three adults shows no room too small for the party', { tag: '@covers:UNEXPECTED_OFFER' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'uo-midweek-3', checkIn: '2027-03-09', checkOut: '2027-03-11', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'UNEXPECTED_OFFER');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('a later weekend search for three adults offers only rooms the contract lists', { tag: '@covers:UNEXPECTED_OFFER' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'uo-late-weekend-3', checkIn: '2027-03-20', checkOut: '2027-03-22', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'UNEXPECTED_OFFER');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('a midweek search for two adults offers only rooms the contract lists', { tag: '@covers:UNEXPECTED_OFFER' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'uo-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'UNEXPECTED_OFFER');
  expect(hits, formatFindings(hits)).toEqual([]);
});
