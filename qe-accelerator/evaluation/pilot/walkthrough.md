# End-to-end walkthrough: the weekend two-adult pricing gap (Example Lodge, synthetic)

All data here is synthetic. The property is the fictional "Example Lodge". Labels: **[M]** measured, **[E]** estimated, **[H]** hypothesis.

## 1. The quality requirement
A small checker compares what a property system (PMS) says it can sell with what a guest sees on a booking site (OTA), through a channel manager that maps rooms and rate plans. The approved contract lists two searches: a midweek stay for 2 adults and a weekend stay for 3 adults. For every offer the checker must report any divergence in price, stock, meal plan, occupancy, mapping or unexpected offers, using seven finding codes.

## 2. The gap, found without AI
The deterministic analysis [M] built a matrix of finding code against fault and found that only `RATE_PLAN_UNMAPPED` was behaviourally confirmed by the existing tests; six codes were only inferred (the generic comparison could detect them, but no test targets them). It also found a named blind spot:
the weekend search is for **3** adults, and a party of three cannot use the Garden Twin Room, so that room is never offered on it. Any fault that affects that room only on weekend stays is invisible to the contract. The fault used here (F08): *Garden Twin Room, Room Only, is priced at one tenth of the approved rate on stays that include a weekend night.*

## 3. Why the existing tests miss it
- Midweek 2 adults: the room is offered, but the fault does not apply (no weekend night). Clean, correctly.
- Weekend 3 adults: the fault applies, but the room is not offered at all. Clean, correctly.
Neither result is a checker defect. The checker, an independent impact model and hand-written expectations agree on every cell [M]. The faulty case is simply never asked. The missing search is **weekend, 2 adults**.

## 4. The generated test (arm C, accepted)
```ts
test('weekend stay for two adults prices Garden Twin Room and Loft offers at the PMS total',
  { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => {
  const contract = loadContract();
  const search = searchFor(contract, { id: 'pm-weekend-2', checkIn: '2027-03-05', checkOut: '2027-03-07', adults: 2 });
  const verification = await verifySearch(request, sim.url, contract, search);
  const mispriced = verification.findings.filter((f) => f.code === 'PRICE_MISMATCH');
  expect(mispriced).toEqual([]);
});
```
Meaningful parts: it asks the question the contract never asked (new search); the expected offers come from an independent oracle built from the PMS stock, not from literals; and it asserts only on its own finding code, so unrelated faults do not make it fail.

## 5. Healthy result [M]
Against a healthy simulator the test passes and sends exactly one search (`2027-03-05` to `2027-03-07`, 2 adults), confirmed from the simulator's own request log, not from the test's claim.

## 6. Fault-injected result [M]
With F08 injected the test fails by assertion: the checker reports `PRICE_MISMATCH` for the Garden Twin Room offer (one tenth of the PMS total). Classified `specific-detect`. With the unrelated faults F01 (unmapped rate plan) and the others, the test still passes, which is what makes the failure attributable to price.

## 7. The independent gate's decision [M]
Accepted. Evidence: static check clean (allowed imports only, no file/process/network access, non-trivial assertion); passes healthy; sent a search; not a duplicate; fails by assertion under a development fault whose independently modelled codes include `PRICE_MISMATCH` (F04 and F08); passes under every development fault that does not produce that code; never errored. Held-out faults are used only for reporting.

## 8. The same gap in the other arm (arm B, unstructured prompt)
Arm B also exposed F08. Its single `PRICE_MISMATCH` test loops over 12 searches that include the weekend 2-adult search, and it too was classified `specific-detect` and accepted. Differences [M]: that test sends 12 searches (arm C's dedicated test sends 1) and repeats a similar list of searches in all six of its files.

## 9. What a reviewing engineer should take from it
- The gap was found by a deterministic matrix. The AI wrote the missing test. The gate, not the AI, decided it counted.
- A reviewer reads one short test and one gate verdict: the evidence shows which fault it catches and which it ignores.
- Caveats: the faults, simulator, gate and tests share one author; the property is simulated; one run per arm.
- [H] A similar loop might help a team whose checker has many codes and thin targeted tests. This pilot does not show that.
