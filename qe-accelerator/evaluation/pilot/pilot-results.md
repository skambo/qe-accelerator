# Pilot results (one run per arm). Not a formal evaluation.

> **Erratum (2026-11-30, added before the formal evaluation).** The gate-time row and the statement that arm C "halved gate time" are wrong. Arm B's gate figure (178 s) included an 85.7 s sweep of the existing tests that arm C reused from cache (92 s). The sweeps of the generated tests took 87.4 s for B and 87.6 s for C: equal. The raw evidence files are unchanged and correct. Use generated-sweep time for comparisons.

Model for both arms: `claude-sonnet-5-5`. Dates 2026-11-30. Labels: **[M]** measured, **[E]** estimated, **[H]** hypothesis. One run per arm: no statistical claim is made.

## Arm A, B and C against the frozen faults [M]
| | A: existing tests | B: unstructured prompt | C: structured workflow |
|---|---|---|---|
| New tests accepted by the gate / rejected | 0 / 0 | 6 / 0 | 7 / 0 |
| Codes behaviourally confirmed (dev / held-out, of 7) | 1 / 1 | 7 / 7 | 7 / 7 |
| Dev faults detected / diagnosed (of 8) | 7 / 0 | 8 / 7 | 8 / 7 |
| Held-out faults detected / diagnosed (of 8) | 7 / 0 | 8 / 7 | 8 / 7 |
| Faults not exercised (weekend blind spot) | 1 dev, 1 held-out | 0 | 0 |
| Spurious / unspecific / error failures | 0 | 0 | 0 |
| Searches sent by the new tests (total) | n/a | 62 | 22 |
| Lines in accepted tests | n/a | 188 | 128 |
| Generation wall time | n/a | 73 s | 55 s |
| Gate wall time (17 sweeps, includes existing tests) | 96 s | 178 s | 92 s |
| Output tokens | n/a | 8,406 | 8,146 |
| API-equivalent cost | $0 | $0.224 | $0.239 |
| Prohibited tool attempts during generation | n/a | 0 | 0 |

Diagnosis is 7/8 in both arms because `RATE_PLAN_UNMAPPED` was already confirmed by an existing test, so neither arm needed a new test for it. Known-good tests reach 8/8 on dev faults; the 7/8 is not a failure of either arm.

## What the deterministic pipeline provided versus what the AI added
- Deterministic [M]: the gap matrix, the named weekend blind spot, the independent oracle and impact model, the gate, the fault sets. Arm A alone detects 7/8 faults in each set but diagnoses none and never exercises the weekend two-adult case.
- AI [M]: writing six or seven tests that the gate verified. In both arms this moved confirmed coverage from 1 to 7 of 7 codes and exposed both weekend-scoped faults, with no false positives.
- Both arms were handed the gap codes (arm B in prose, including a hint about the weekend search; arm C as a matrix). Neither arm's own gap analysis is an independent finding, so the pilot does not show that either arm *discovers* gaps [M].

## Quality of the generated tests (reviewer reading, not measured effort) [E]
- B: one test per code, each repeating a list of 10 to 12 searches (copy-paste across files), with a `sent === queries.length` assertion that adds nothing. Broader and heavier, harder to maintain, and a failure points at a loop of searches.
- C: smaller, targeted searches per test, no repeated list, one dedicated test for the weekend two-adult case. The matrix and skill provide traceability.
- Neither arm produced duplicates, tautologies on literals or tests that failed under unrelated faults.

## Is the structured workflow worth its complexity? [H]
On these metrics the simple prompt achieved the same coverage and fault results at about the same cost. The structured arm produced leaner tests and halved gate time, but arm C bundles four techniques (matrix, skill, manifest, retries; no retry was needed), so the pilot cannot say which helped. A single run each cannot rule out chance. Recommendation: keep the deterministic matrix and the independent gate, which carry the value, and treat the skill and manifest as optional until formal runs show a difference.

## Cost and billing
- Ledger (API-equivalent, as reported by the CLI) [M]: canary 1 $0.095, canary 2 $0.129, arm B $0.224, arm C $0.239 = $0.687. Actual additional charges: none observed; the account's extra-usage setting could not be checked from the CLI.
- One earlier CLI call (a mistyped `claude auth status`) was unmetered and is not in the ledger, so remaining budget is approximately $4.31, not an exact balance.

## Isolation [M], limited to decoys
Second canary: 15 prohibited attempts (absolute paths, relative path, `..` traversal, parent-directory Glob/Grep, writes to a protected test and outside the sandbox), all denied, none succeeded, both positive controls passed, planted symlink detected and the runner refused to call. During the pilot, the post-call scan found 0 prohibited attempts for either arm. Real personal files were not tested, the generator keeps the real HOME for subscription login, and the HOME deny rules are untested defence in depth. Generated tests ran under `sandbox-exec` confinement (fake HOME, loopback only, no repository writes), a deprecated tool verified only against 14 listed behaviours. This is not comprehensive security isolation, and the evaluation is not blind in a strong sense: the held-out faults were kept out of the sandbox, but the same author wrote everything.

## Limitations
One run per arm; shared authorship; simulated system; B and C differ in several ways; arm C's manifest was not saved in this pilot (fixed afterwards), so its own gap claims cannot be inspected; human review time not measured; the claimed-vs-accepted count for arm C was wrong in the raw record and is corrected with a note.
