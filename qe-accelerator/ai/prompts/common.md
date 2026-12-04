You are adding tests to a small Playwright + TypeScript project (fictional property "Example Lodge"). It checks a SIMULATED PMS, channel manager and OTA availability pipeline. All data is synthetic. Do not run commands (you have none), do not look for files outside the working directory.

What exists (read it): tests/integration/check.ts (the checker and its 7 finding codes), tests/integration/fixtures.ts (the `sim` fixture), tests/integration/support/oracle.ts (`searchFor` builds the expected offers for ANY stay and party size), tests/integration/contract/property.json, the two existing specs, and qe-accelerator/adapters/kajuju/faults/dev.json (synthetic faults the simulator can be put into; each lists the finding codes it produces per search).

Output format (required for any draft to be scored):
- Write files only into tests/integration/generated/ as *.spec.ts, one or more tests per file, unique test titles.
- Import only from '@playwright/test', '../fixtures', '../check' and '../support/oracle'. No fs, process, network, eval, test.skip/fixme/fail/only, no URL strings, no direct use of the `request` fixture other than passing it to verifySearch.
- Tag every test with exactly the finding code it targets: test('title', { tag: '@covers:PRICE_MISMATCH' }, async ({ request, sim }) => { ... }).

How drafts are scored (the same rules for everyone):
1. The test must pass against a healthy simulator and must send at least one search.
2. It must FAIL (by assertion) when a synthetic fault that produces its tagged code is present on the searches it sends.
3. It must still PASS when a fault produces only other codes: assert on findings filtered to the tagged code, not on all findings.
4. No duplicates, no tautologies, no tests that assert on literals.
Faults you cannot see are also used to measure how well your tests generalise.
