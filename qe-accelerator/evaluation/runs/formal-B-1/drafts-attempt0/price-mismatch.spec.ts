import { test, expect } from '../fixtures';
import { formatFindings, loadContract, verifySearch } from '../check';
import { searchFor } from '../support/oracle';

test('OTA total prices match the PMS rates for a midweek stay', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-midweek-2', checkIn: '2027-03-02', checkOut: '2027-03-04', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA total prices match the PMS rates for a weekend stay for three adults', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-weekend-3', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 3 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA total prices match the PMS rates for a single Saturday night', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-saturday-1', checkIn: '2027-03-06', checkOut: '2027-03-07', adults: 1 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA total prices match the PMS rates for a Friday to Monday stay', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-fri-mon-2', checkIn: '2027-03-12', checkOut: '2027-03-15', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA total prices match the PMS rates for a Saturday to Sunday stay for two adults', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-sat-sun-2', checkIn: '2027-03-20', checkOut: '2027-03-21', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});

test('OTA total prices match the PMS rates for a seven night stay', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-week-2', checkIn: '2027-03-10', checkOut: '2027-03-17', adults: 2 });
  const v = await verifySearch(request, sim.url, contract, search);
  const hits = v.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(hits, formatFindings(hits)).toEqual([]);
});
