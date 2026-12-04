# Evaluation protocol amendment A4 (before the formal evaluation)

Date: 2026-11-30. Approved by the repository owner. Pilot results stay as recorded and are not made comparable retrospectively. Faults, expected outcomes, held-out faults, gate logic and acceptance criteria are unchanged (verified by hash in the frozen manifest, amendment A4).

## What the formal evaluation asks
Does a structured workflow (deterministic gap matrix plus a skill plus a structured manifest plus gate-feedback retries) produce more targeted tests than a plain prompt, without losing fault detection, diagnosis or confirmed coverage? It concerns generating tests for gaps that are already known. It does not evaluate autonomous gap discovery.

## Design
- 3 independent runs per arm, `claude-sonnet-5-5` for both, existing subscription login only.
- Cap of $0.50 API-equivalent per run; $3.00 additional for the whole formal phase (`formalCapUsd`), enforced by the ledger before every call. Unreadable costs are charged at the full reservation. This is not authorisation for additional charges.
- Execution order alternates between run pairs: run 1 B then C, run 2 C then B, run 3 B then C.
- Each run has a fresh sandbox and a fresh conversation. The sandbox is built only from the generator-visible file list, so no pilot or earlier formal output can enter it, and it is checked for symlinks and held-out material.
- Same gate, same fault registries (development faults for acceptance, held-out faults for reporting only), same confinement and isolation checks, same stop-for-review rule on any prohibited tool attempt.

## Corrections made for fairness
1. **Arm B no longer receives the extra weekend hint** that the pilot prompt contained ("the weekend-3-adults search never offers the Garden Twin Room, consider whether other searches are needed"). Neither arm gets a weekend hint in its prompt.
2. **Both arms** receive the same shared prompt (`prompts/common.md`), the same files (checker, fixtures, oracle, contract, both existing specs, the development fault list) and the same target codes (the six not behaviourally confirmed).
3. **Saved outputs for every run:** the final model response and the structured output (`attemptN-final-response.txt`, `attemptN-structured-output.json`), the manifest for arm C (`manifest.json`), the tool-use log, the drafts of every attempt, the accepted tests, the evidence and the run result.
4. **Reporting fixes:** the claimed-versus-accepted comparison (fixed in A3); time metrics are reported as generation time, verification time (the sweep of the generated tests only) and end-to-end (the two added); new metrics saved per run: searches sent (total and distinct), lines of accepted test code, blind-spot outcomes, prohibited tool attempts.

## What is deliberately still different between arms (the thing under test)
Arm C additionally receives the deterministic matrix (`qe-accelerator/matrix.json`), the `qe-test-gap-closure` skill, a required structured manifest, and up to two gate-feedback retries inside the same $0.50 cap. Arm B gets one prompt and one attempt. The four techniques are bundled, so the evaluation cannot attribute any difference to a single one.

## Known asymmetries to keep in mind
- **The matrix itself is weekend information.** It lists which searches expose each development fault (including the weekend 2-adult search for the weekend price fault) and the named blind spot. That is the intended product of the deterministic stage, so it stays in arm C. But arm B can also see the development fault list, which describes the weekend fault, so the information is derivable by both arms. Any difference in weekend coverage is therefore not attributable to a hint in the prompt, but it may be attributable to the matrix.
- Neither arm can run its own tests during generation.
- One author wrote the simulator, faults, tests and gate.
- Three runs per arm: no statistical claims.

## Metrics reported (individual runs, median, range; each labelled measured, estimated or hypothesis)
Confirmed codes; development and held-out faults detected and diagnosed; weekend blind-spot faults (F08, H08); accepted and rejected tests; false positives and false negatives; searches sent (total and distinct); lines of accepted tests; generation, verification and end-to-end time; tokens; API-equivalent cost; prohibited tool attempts. Diagnostic readability is a qualitative human observation, never a measurement. Fewer lines, fewer searches or shorter time are not treated as proof of maintainability or review savings.

## Erratum to pilot reporting
The pilot summary said the structured arm "halved gate time" (178 s against 92 s). That was an artefact: arm B's gate figure included the 85.7 s sweep of the existing tests, and arm C reused that cached sweep. The generated-test sweeps took 87.4 s (B) and 87.6 s (C), which is equal. The raw pilot evidence was correct; my interpretation was wrong. The erratum is added to the pilot results file.
