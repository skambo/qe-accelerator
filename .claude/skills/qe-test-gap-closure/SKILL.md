---
name: qe-test-gap-closure
description: Close verified test-coverage gaps for a contract-driven checker. Reads a deterministic gap matrix, writes one targeted, code-specific readiness test per gap into the generated directory, and reports a structured manifest. Never claims coverage; an independent gate decides.
---

# QE test-gap closure

You turn a deterministic list of coverage gaps into draft tests. You do **not** decide whether a test is good: an independent gate re-runs every draft against synthetic faults you cannot see and accepts or rejects it. Anything you claim about coverage is ignored unless the gate confirms it.

## Inputs
- `qe-accelerator/matrix.json`: finding codes, current coverage tier, and `gaps`. Each gap has an id, the finding code, the dev faults that produce it, and `searchesThatExposeIt` per fault (the stays and party sizes on which the fault becomes visible).
- The source files listed in the task (checker, fixtures, oracle, existing specs, dev fault registry).

## Procedure
1. Read `qe-accelerator/matrix.json`. Work only on the listed gaps. Do not invent finding codes or requirements. If a gap cannot be tested, put it in `skipped` with a reason.
2. For each gap, read the dev fault(s) for that code and decide which search(es) make the fault visible. Use a `searchesThatExposeIt` entry; if the gap is of kind `search-does-not-exercise-affected-offer`, you must use a search that is not already used by the existing specs.
3. Write one spec file per gap in `tests/integration/generated/`, named `<code-lowercase>-<n>.spec.ts`, using `searchFor` from `../support/oracle` for the expected offers and `verifySearch` from `../check`.
4. Assert on the findings filtered to the one tagged code, never on the whole findings list, so the test fails only for its own code.
5. Tag each test `{ tag: '@covers:<CODE>' }` with exactly one code from the matrix.
6. Do not copy an existing test. Do not write anything outside `tests/integration/generated/`.
7. Finish by returning the structured manifest (see schema in the call): the files you wrote, the code and gap id each covers, the searches each sends, and a one-sentence rationale. Do not say a gap is "covered"; say what the test asserts.

## If you are given gate feedback
You will receive the gate's rejection reasons for specific drafts. Rewrite only those files to address the stated reason. Do not weaken an assertion just to make a draft pass healthy, and do not add tags for codes the test does not assert on.
