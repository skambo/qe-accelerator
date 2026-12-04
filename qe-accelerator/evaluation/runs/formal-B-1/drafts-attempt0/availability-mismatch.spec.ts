import { test, expect } from '../fixtures';
import { formatFindings, loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('OTA unit counts match the PMS for a midweek stay with a partly sold room', { tag: '@covers:AVAILABILITY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'am-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'AVAILABILITY_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA unit counts match the PMS for the single night that is already partly sold', { tag: '@covers:AVAILABILITY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'am-sold-night-1', checkIn: '2027-03-03', checkOut: '2027-03-04', adults: 1 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'AVAILABILITY_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA unit counts match the PMS across a seven night stay', { tag: '@covers:AVAILABILITY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'am-week-2', checkIn: '2027-03-10', checkOut: '2027-03-17', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'AVAILABILITY_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA unit counts match the PMS for a weekend stay for three adults', { tag: '@covers:AVAILABILITY_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'am-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'AVAILABILITY_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});
