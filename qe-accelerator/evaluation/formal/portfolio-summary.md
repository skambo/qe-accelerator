# Quality Engineering Accelerator: portfolio summary (Example Lodge, synthetic)

## Problem
A rule-based checker compares what a property system says it can sell with what a booking site shows, through a channel manager. It has seven finding codes, but the existing tests mostly *infer* coverage: a generic comparison fails when something is wrong, yet nothing says which code is covered or which searches are never asked. A real blind spot exists: the weekend contract search is for 3 adults, so a weekend-only fault on a room that sleeps two never appears.

## Approach and architecture
1. **Deterministic stage (no AI):** a fault overlay on a local simulator, an independent oracle and impact model, and a coverage matrix that separates *confirmed* from *inferred* coverage, finds the blind spot, and shows that a clean result there is correct, not a checker defect.
2. **AI stage:** a model drafts one targeted test per gap, in an isolated sandbox with scoped tools, a scrubbed environment and a ledger-enforced budget.
3. **Independent gate:** static safety check, then each draft is re-run against a healthy system and 16 injected faults under OS-level confinement. Acceptance uses development faults only; held-out faults are used for reporting. Evidence is machine-readable JSON plus a readable summary.

## Results, kept separate
- **Baseline [M]:** existing tests pass; 7/8 faults detected per set, 0 diagnosed, the weekend fault never exercised; 1 of 7 codes confirmed.
- **Pilot [M], one run per arm:** both AI arms confirmed 7/7 codes and exposed the weekend faults with no false positives. (A pilot claim about gate time was an artefact and is corrected.)
- **Formal [M], three runs per arm:** equal on coverage, detection, diagnosis and false positives. Structured arm: same design each run, no rejections, held-out weekend fault exposed 3/3, about 45% higher cost. Plain prompt: 2/3 on that fault, varied designs (6 to 26 tests), broader search coverage, more readable failure messages [O]. See `results.md`.

## What AI contributed versus the deterministic parts
The matrix, oracle, fault models and gate found the gaps and decided every verdict; they are the same in every arm. The AI wrote candidate tests that the gate verified. It lifted confirmed coverage from 1/7 to 7/7 at about $0.16 to $0.27 per run. The pilot and formal evidence do not show that the AI can discover gaps itself.

## Recommended final architecture
Deterministic matrix and independent gate as the core, plus the structured manifest for traceability; skill and retries optional. A simpler matrix-plus-prompt variant is the natural candidate but was not tested [H].

## Walkthrough
`../pilot/walkthrough.md` follows the weekend 2-adult pricing gap from contract to gate verdict.

## Limitations
Simulated system and a single author; small samples; arm C bundles techniques and receives weekend information through the matrix; the acceptance rule discards some tests that would generalise; PMS data is a shared source; isolation is demonstrated only for synthetic decoys, not as a security boundary; no human review or manual authoring time was measured.

## Applicability to other teams [H]
Any team with a rule-based checker and thin targeted tests could use the same loop (find unconfirmed coverage, draft, verify independently). Nothing here shows it works outside this simulation, and it assumes nothing about any specific team's architecture.

## Before publication: privacy and repository-history concerns (nothing modified)
- `tests/integration/contract/property.json` (line 2, the `property` field) contains a real alternate property name; it is in the baseline commit. Generators never saw it (the sandbox rewrites it) and no experiment output contains it.
- The same pattern appears in 33 tracked files outside the experiment (apps, evaluation tools, site tests) and in a gitignored transcript file.
- This branch sits on 23 earlier commits beyond `main` containing that content, and commit metadata carries a personal email address.
- **Recommendation:** publish from a **standalone sanitised repository** built from `qe-accelerator/`, the integration tests and the skill, with the contract renamed to Example Lodge and fresh history, rather than from this repository's history.
