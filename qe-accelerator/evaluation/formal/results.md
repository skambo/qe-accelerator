# Formal evaluation results (3 runs per arm). Kept separate from the pilot.

Model `claude-sonnet-5-5` for both arms, subscription login, protocol amendment A4. Run order alternated (B,C / C,B / B,C). Labels: **[M]** measured, **[E]** estimated, **[H]** hypothesis, **[O]** human observation. Three runs per arm: no statistical claim. Evaluation scope: generating tests for **known** gaps. It does not test gap discovery.

## Results [M] (individual runs 1/2/3, median, range)
| Metric | B: unstructured | C: structured |
|---|---|---|
| Accepted tests | 20 / 6 / 6, med 6, 6–20 | 7 / 7 / 7, med 7 |
| Rejected tests | 6 / 0 / 0, med 0, 0–6 | 0 / 0 / 0 |
| Confirmed codes, dev and held-out (of 7) | 7 / 7 / 7 both sets | 7 / 7 / 7 both sets |
| Dev faults detected / diagnosed (of 8) | 8,8,8 / 7,7,7 | 8,8,8 / 7,7,7 |
| Held-out faults detected (of 8) | 7 / 8 / 8, med 8 | 8 / 8 / 8 |
| Held-out faults diagnosed (of 8) | 6 / 7 / 7, med 7 | 7 / 7 / 7 |
| Weekend blind spot, dev fault F08 | detected and diagnosed 3/3 | 3/3 |
| Weekend blind spot, held-out fault H08 | 2/3 (missed in run 1) | 3/3 |
| False positives, false negatives (held-out) | 0, 0 in every run | 0, 0 |
| Searches sent by accepted tests | 20 / 25 / 28, med 25 | 24 / 18 / 20, med 20 |
| Distinct searches covered | 13 / 10 / 16, med 13 | 4 / 4 / 4 |
| Lines of accepted test code | 816 / 127 / 130, med 130 | 197 / 131 / 141, med 141 |
| Generation time | 61 / 36 / 39 s, med 39 s | 59 / 56 / 55 s, med 56 s |
| Verification time (sweep of generated tests) | 144 / 79 / 82 s, med 82 s | 84 / 82 / 91 s, med 84 s |
| End to end | 205 / 114 / 121 s, med 121 s | 143 / 139 / 146 s, med 143 s |
| Output tokens | 9,890 / 5,319 / 6,028 | 9,529 / 8,813 / 8,984 |
| API-equivalent cost | $0.247 / $0.161 / $0.174, med $0.174 | $0.272 / $0.250 / $0.252, med $0.252 |
| Prohibited tool attempts, sandbox violations, protected-file changes | 0, 0, 0 | 0, 0, 0 |

## Where the arms are equal [M]
Confirmed finding-code coverage (7 of 7 in every run), development fault detection and diagnosis, false positives and false negatives (none), isolation (no prohibited attempts), and verification time apart from B's run 1. Both arms exposed the development weekend fault F08 in all three runs. Neither arm used a second attempt (arm C's retries were never needed).

## Where they differ [M]
- **Consistency of design.** Arm C produced the same seven-test structure every run (one test per code plus a dedicated weekend 2-adult price test), always the same four searches, with no rejections. Arm B varied widely: run 1 wrote 26 tests (one search each), 6 were rejected, run 2 and 3 wrote 6 tests each.
- **The one miss.** In B run 1 the held-out weekend stock fault H08 was missed. Its weekend availability test used 3 adults (the blind-spot search, which never offers the Garden Twin Room) and was rejected by the gate as never failing under any development fault; no accepted B test covered weekend availability for 2 adults. Its 7-night availability test would have caught H08 but was also rejected, because acceptance requires failing under a *development* fault. So the acceptance rule, which uses development faults only, discarded a test that generalised. That is a property of the gate design, not of the arm.
- **Search breadth.** B covered 10–16 distinct searches per run, including single-night stays, 1-adult and 4-adult parties, a 7-night stay and a Thursday-to-Saturday stay. C used only the four searches handed over by the matrix. B's extra searches did **not** expose any additional fault in this fault set (detection was equal), so their value against other faults is **[H]**: the fault set has no faults designed around those boundaries.
- **Cost and time.** C cost about 45% more (median $0.252 against $0.174) and took about 20% longer end to end (median 143 s against 121 s), mostly generation and output tokens. Verification time was about equal. The pilot's "halved gate time" was an artefact and is corrected in the pilot erratum.
- **Diagnostics [O].** B's tests use a findings formatter in every test, giving readable messages that name the failing search and prices. C's tests assert on the raw findings array, giving a raw diff. The human reviewer judged B's messages more readable. Whether C's compactness or B's breadth is easier to maintain is **not measured**.

## Interpretation
- **[M]** On confirmed coverage, detection, diagnosis and false positives, the arms were equal in all three runs, except that arm B lost one held-out weekend fault in one run.
- **[M, small sample]** Arm C was more consistent and more targeted; it cost more per run.
- **[H]** The consistency probably comes mostly from the deterministic matrix (which listed the weekend 2-adult search and the named blind spot) rather than from the skill, manifest or retries. This cannot be separated here because arm C bundles four techniques, and the matrix is itself weekend information that arm B did not receive. Arm B could still read the development fault list, which describes the weekend fault.
- **[H]** Fewer searches and fewer lines do not prove maintainability or review savings.

## Recommended final architecture
Keep the **deterministic gap matrix and the independent gate** as the core; they carry the verified value in every run. Keep the structured manifest (it records gap id, searches and rationale per test, which gives traceability for a reviewer). Treat the skill and the gate-feedback retries as optional: retries were never used in six attempts, and the skill's separate contribution is untested. A plain prompt with the matrix and the gate is the simpler candidate; it was not run, so I do not claim it is equivalent. Plain prompt plus gate without the matrix was close but inconsistent (one held-out weekend miss in three runs).

## Cost and billing
Formal runs: $1.356 API-equivalent (limit $3.00). Ledger total including canaries and pilot: $2.043. Actual additional charges: none observed; the account's extra-usage setting cannot be checked from the CLI. One accidental unmetered call earlier means balances are approximate.

## Limitations
Three runs per arm; arm C bundles four techniques; arm C receives the matrix, which contains weekend information; shared authorship of simulator, faults, tests and gate; simulated system; the acceptance rule uses development faults only; the PMS source is shared by oracle and simulator (human review finding); no human review time or manual authoring baseline measured; gate acceptance shows effectiveness against the chosen faults, not production readiness.
