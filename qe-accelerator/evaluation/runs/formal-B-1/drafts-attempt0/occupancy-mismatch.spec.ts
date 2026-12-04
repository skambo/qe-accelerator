import { test, expect } from '../fixtures';
import { formatFindings, loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('OTA room capacities match the contract for a midweek stay', { tag: '@covers:OCCUPANCY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'om-cap-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'OCCUPANCY_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA room capacities match the contract for a weekend stay for three adults', { tag: '@covers:OCCUPANCY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'om-cap-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'OCCUPANCY_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA room capacities match the contract for a two night stay for one adult', { tag: '@covers:OCCUPANCY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'om-cap-two-nights-1', checkIn: '2027-03-16', checkOut: '2027-03-18', adults: 1 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'OCCUPANCY_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA room capacities match the contract for a midweek stay for three adults', { tag: '@covers:OCCUPANCY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'om-cap-midweek-3', checkIn: '2027-03-09', checkOut: '2027-03-11', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'OCCUPANCY_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});
