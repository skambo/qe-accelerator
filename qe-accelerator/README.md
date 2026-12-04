# QE accelerator: evidence-gated test-gap closure (experiment E1)

An experiment, not a product. Question it tries to answer:

> Does a structured, evidence-gated AI workflow close test-coverage gaps in a contract-driven integration check **measurably better** than the existing automation and than a single unstructured AI prompt, at comparable cost?

Everything runs on a **synthetic, local simulator** of a PMS, channel manager and OTA for a fictional property ("Example Lodge"). No live system, real guest data, credentials or commercially sensitive rates are used or needed.

**Status.** The deterministic pipeline (matrix, fault injection, gate, baseline, self-test) is built and measured. **No paid AI call has been made.** Arms B and C have no results yet; see [Results](#measured-results).

## What it does

1. **Deterministic traceability.** For each of the 7 finding codes the checker can emit, classify coverage as `confirmed` (a test asserts that specific code, and it is independently shown to fail only for faults that produce it), `inferred` (some test fails under a fault that produces it but never asserts which code), or `missing`.
2. **Gaps.** List codes that are not confirmed, plus *search blind spots*: faults that no existing search even exercises.
3. **Generation (AI, separate).** A Claude Code skill drafts one targeted readiness test per gap. Drafts must tag a contract finding code (`@covers:<CODE>`). Invented codes are rejected.
4. **Independent verification (deterministic, no AI).** The gate re-runs every draft against a healthy simulator and every synthetic fault, and decides from its own evidence.
5. **Evidence.** Machine-readable `evidence.json` plus a short `summary.md`. Human decisions are stored separately.

## Architecture

```
qe-accelerator/
  core/                  reusable, product-agnostic (plain ESM, no dependencies beyond typescript's parser)
    gate.mjs             sweep (healthy + every fault), classify, accept/reject, matrix, metrics
    static-check.mjs     AST allowlist check run BEFORE any draft executes
    report.mjs           Playwright JSON report -> flat records; assertion vs error classification
    evidence.mjs         gaps, evidence.json, summary.md (pure functions of the gate result)
    selftest.mjs         proves the gate accepts good drafts and rejects bad ones
    schemas/             evidence + decisions JSON Schemas (the contract a future UI reads)
  adapters/kajuju/       everything specific to this product
    accelerator.config.json   contract path, finding codes, protected paths, generator-visible files
    faults/dev.json           faults the generator may see (8)
    faults/heldout.json       faults it never sees (8), used only for reporting
    impact.ts, probe/         independent fault impact model + probe (second opinion on the checker)
    selftest/                 gate validation fixtures (NOT an evaluation arm, never shown to a generator)
    playwright.gate.config.ts config used only by the gate
  ai/                    AI execution layer (kept apart from verification)
    run.mjs              one headless `claude -p` call: restricted tools, per-call budget, ledger
    sandbox.mjs          throwaway copy of the repo that physically lacks held-out material
    budget.mjs           aggregate spend control (ledger.jsonl, STOP file)
    evaluate.mjs         arms B and C orchestration, aggregation
    prompts/, manifest.schema.json, fake-claude.mjs (offline test double)
  cli.mjs                preflight | freeze | analyse | gate | selftest | canary | evaluate | report
  evaluation/            frozen manifest, baseline, generator input, runs, results
.claude/skills/qe-test-gap-closure/SKILL.md      the skill used by arm C
tests/integration/       simulator, checker, contract, specs (+ sim/faults.ts overlay, support/oracle.ts)
```

Layers: **core QE logic** (core/), **AI execution** (ai/), **deterministic verification** (core/gate.mjs, adapters/), **presentation** (none yet; see [Local UI](#next-step-local-ui)). The gate never imports the AI layer.

### Fault injection

A fault is data (`sim/faults.ts`): unmap a rate plan or room, relabel a meal plan, override a price or availability (optionally only for stays with a weekend night), override a room's maximum occupancy, or make the OTA ignore party size. It is applied through `SIM_FAULT_SPEC` on the `sim` fixture only. With no fault set, behaviour is unchanged (verified: the existing 4 tests pass, and the `broken` profile still gives 3 pass / 1 fail).

Each fault carries hand-written expected finding codes per contract search. Before freezing, `preflight` requires **three independent sources to agree** on all 16 faults x 4 searches: the hand-written expectations, an independent impact model that does not call `check.ts`, and the real checker. Result: 0 disagreements. The oracle also reproduces both contract searches exactly.

### The gate: what it accepts

A draft is accepted only if **all** hold (decided on dev faults only; held-out faults are never used for acceptance):

1. Static check passes: allowlisted imports only (`@playwright/test`, `../fixtures`, `../check`, `../support/oracle`); no `process`, `require`, `eval`, `fetch`, URL literals, `test.skip/fixme/fail/only/slow`, no direct `request` use; at least one non-trivial `expect`; unique titles.
2. Tagged `@covers:<CODE>` with a code that exists in the contract.
3. Passes on healthy and actually sent at least one search (request log written by the simulator, not by the test).
4. Not a duplicate of an existing or already accepted test (normalised source fingerprint, or same code and searches).
5. Fails **by assertion** under at least one dev fault whose independently modelled codes, for the searches the test sent, include a covered code.
6. **Specific:** passes under every dev fault that does not produce a covered code, and never errors or is skipped.
7. Does not pass under a dev fault that produces its covered code on its own searches.

A failure counts as detection only if the error location is inside the spec and the code frame points at an expect matcher. Timeouts, thrown helper errors and setup failures are classified `error-fail` and never count.

## Prerequisites

Node 24 (see `.nvmrc`; `engines` allows 24 and 25). Install pinned dependencies once with `npm ci`: Playwright 1.58.2, TypeScript 5.9.3 and `@types/node`. The deterministic commands need no API key and make no network calls after install. The UI browser check (`qe:ui:verify`) needs Playwright's Chromium: `npx playwright install chromium` (a one-time download). AI arms (`evaluate`, `canary` in `cli.mjs`) need the `claude` CLI, an approved budget and `--confirm-spend`; they are not needed to use or verify this repository.

## Run it (deterministic, free)

```bash
npm ci
npm run test:integration   # 4 simulated integration tests (existing suite)
npm run qe:preflight   # oracle vs contract; hand-written vs impact model vs checker (~15 s)
npm run qe:selftest    # gate against 20 known-good/known-bad fixtures (~5 min)
npm run qe:analyse     # baseline: matrix, gaps, evidence.json, summary.md (~2 min)
npm run qe:gate -- --dir path/to/drafts --arm X --run 1   # verify any directory of draft specs
```

`qe:preflight`, `qe:selftest` and `qe:analyse` rewrite files under `qe-accelerator/evaluation/`, which holds the recorded evidence. Run them in a scratch copy if you want to keep the recorded files unchanged. `qe:freeze` would overwrite the frozen manifest and must not be run on this repository (see `docs/EXTRACTION.md`).

Each gate run starts 35 Playwright invocations (healthy + 16 faults, existing and drafts, plus the probe), roughly 2 to 3 minutes.

## Evaluation design

| Arm | What it is | Same for B and C |
|---|---|---|
| A | Existing automation, no AI | n/a, deterministic |
| B | One straightforward prompt. Gap codes in prose. No skill, no matrix, no retry. | Same exact model, same sandbox contents (source, contract, dev faults), same format and scoring rules text, same tool restrictions, same per-run budget cap |
| C | Matrix-driven skill with structured manifest, plus up to two gate-feedback retries inside the same per-run cap | as above |

Fairness notes (read these before trusting any comparison):

- Both arms get the **scoring rules text**, so C's advantage cannot come merely from knowing the rules. C's differences are: the deterministic matrix (including which searches expose each dev fault, from the probe), the skill procedure, structured output, and the gate-feedback retries. Those are bundled, so a C-over-B result cannot say *which* part helped.
- Neither arm can run tests during generation (no Bash). This protects held-out isolation but handicaps both arms equally compared with normal interactive use.
- Generation is a fresh sandbox and fresh conversation per run (`--no-session-persistence`, new directory). Nothing is carried between runs. The gate's existing-suite sweep is the only thing reused (it is deterministic).
- Pilot runs are labelled `pilot-*` and **excluded** from the formal report; only `formal-*` runs are aggregated.

### Metrics

Measured by the gate: confirmed codes (dev and held-out), faults detected, faults diagnosed (specific), fault-kill rate, diagnosis rate, accepted/rejected drafts, claimed-but-not-accepted tests (unsubstantiated coverage claims), false positives (failures on healthy, spurious, unspecific or error failures), false negatives (a test claims code X, the fault produces X on its searches, the test passed), gate and generation wall time. Measured by the runner from the CLI result: tokens and cost (null if unreadable; an unreadable cost is charged at the full per-call reservation, never zero). **Human review time is `null` unless you time it yourself** (below). "Detected" means a test fails; "diagnosed" means a test that asserts the specific code fails for the right reason.

### Manual-authoring baseline (for you to measure; nothing here is estimated)

1. Check out a clean copy at the frozen commit. Do not read `qe-accelerator/evaluation/` or the dev/held-out registries beyond `dev.json`.
2. Start a timer. Using `baseline/summary.md` and `generator-input/matrix.json` as your only inputs, write tests for the listed gaps in a scratch directory, tagging each `@covers:<CODE>`.
3. Stop the timer when you consider the set done. Record minutes in `evaluation/human-baseline.json` as `{ "authoringMinutes": N, "tests": M }`.
4. Run `npm run qe:gate -- --dir <your dir> --arm H --run 1` and keep the output. Separately time how long you take to review a gate-accepted AI draft set, and record it as `reviewMinutes` in a decisions file (schema in `core/schemas/decisions.schema.json`).

## Measured results

### Arm A, baseline (deterministic, measured 2026-11-30)

Existing 4 tests: all pass on healthy. Gate run: about 93 s (one run, not repeated).

| | Dev faults (8) | Held-out faults (8) |
|---|---|---|
| Detected (a test fails) | 7 / 8 | 7 / 8 |
| Diagnosed (a test asserts the right code) | 0 / 8 | 0 / 8 |
| Not exercised by any existing search | 1 (F08) | 1 (H08) |
| Spurious / unspecific / error failures | 0 / 0 / 0 | 0 / 0 / 0 |

Finding-code coverage: **1 of 7 confirmed** (`RATE_PLAN_UNMAPPED`, by the self-contained detection spec), 6 inferred, 0 missing.

What this says: the existing generic availability spec already *detects* almost every injected fault, which is more than the project's earlier assessment assumed. What it cannot do is *diagnose*: no env-driven test asserts which finding the checker produced. And one fault per set is invisible to every existing search (next section).

### Named blind spot: weekend-3-adults

Observation: under the `broken` profile (GTR / Bed and Breakfast unmapped) the `weekend-3-adults` search passes.

- **Why:** a party of 3 adults cannot use the Garden Twin Room (sleeps 2), so the oracle expects only the Loft Suite for that search. The affected offer is never expected on it, so a clean result is correct. The checker is behaving correctly; nothing is wrong with the search or the checker. This is **missing fault exposure**, not a checker defect.
- **Does the search exercise the affected offer?** No. For F01 the `midweek-2-adults` search does, and reports `RATE_PLAN_UNMAPPED`.
- **When it becomes a real gap:** F08 (Garden Twin Room Room Only priced at one tenth, weekend stays only) and H08 (its Bed and Breakfast stock shown as 0, weekend stays only). Neither contract search exposes them: midweek has no weekend night, and weekend-3-adults never offers the Garden Twin Room. They are exposed only by a weekend search for 2 adults, which the contract does not contain. All detail is derived mechanically in `evaluation/baseline/gaps.json` (`BLIND-SPOT-01` and `demonstrations`), with the checker confirmed to agree with the independent model on each cell.
- **Does the workflow address it?** Not yet measured. The skill is told that gaps of this kind need a search the existing specs do not use, and `oracle.ts` lets a draft build the expected result for any stay. Whether Claude does so, and whether the gate then confirms it, is what arms B and C will show.

### Gate self-test (measured)

20 of 20 fixtures behaved as expected: 8 known-good tests accepted, 12 known-bad rejected for the intended reason (trivial assertion, runtime tautology, fails on healthy, unspecific, invented code, filesystem import, duplicate, claim mismatch, no request, `test.skip`, env access, no tag). The first self-test run found a real gate bug (duplicate detection read a deleted directory); it was fixed before freezing.

Ceiling: with the 8 known-good tests added the suite detects and diagnoses 8/8 dev and 7/8 held-out faults, so the held-out set is not trivially saturated and a perfect hand-written set still misses one. These fixtures validate the gate; they are not a human-effort baseline and are never shown to a generator.

### Arms B and C

**Not run.** No paid AI execution has been approved or performed. The orchestration was exercised end to end against an offline stub (`fake-claude.mjs`) in a throwaway evaluation directory: sandbox isolation checks passed, the ledger and per-call cap shrank as designed (0.50, 0.49, 0.48), the retry loop ran, and the aggregate report was produced. That exercised the machinery only; stub numbers are not results.

| Metric | Status |
|---|---|
| Fault detection, diagnosis, confirmed coverage (B, C) | Unavailable until formal runs |
| Tokens and cost (B, C) | Unavailable until runs; the runner records them from the CLI JSON |
| Human review time | Unavailable; null unless measured by you |
| Manual authoring baseline | Unavailable; procedure above |
| Statistical comparison | Not claimed. 3 to 5 runs per arm cannot support it |

## Privacy and isolation safeguards

- Property name in all outputs and AI inputs is "Example Lodge". The contract copy handed to a generator is rewritten; the committed contract file is not modified. `cli.mjs` scans every evidence and summary file for forbidden name patterns (stored as obfuscated regexes so the config itself does not contain the name) and exits non-zero on a hit.
- The generator runs in a throwaway copy that **physically does not contain** held-out faults, the gate, the probe, the impact model, self-test fixtures, earlier runs or results (`sandbox.mjs`). After generation the sandbox is checked for any change outside `generated/` and for any held-out identifier.
- The generator's tools are `Read, Write, Glob, Grep` only. `Write` is allowed only under `tests/integration/generated/`. No Bash, no MCP, no web, no skills or slash commands, no session persistence, project-level settings only.
- Protected files (checker, fixtures, contract, simulator, oracle, existing specs, Playwright config, core, adapters, ai, skills) are hash-checked against `frozen/manifest.json` before and after every gate run.
- Drafts are statically checked before they execute; the simulator fixture and `verifySearch` refuse non-localhost URLs.
- The gate computes its own evidence (simulator request log, independent probe). Generator-authored evidence and the generator's manifest are never used to accept a test; the manifest is only compared afterwards to count unsubstantiated claims.
- Fault definitions, expected outcomes and acceptance rules are frozen by hash before any generation.

## Known limitations

1. **Not truly blind in every sense.** Isolation is strong on disk and tools, but the generator is a model that can reason about what faults a checker "should" cover, so held-out generalisation is a partial measure. A `canary` command (one tiny paid call) checks from inside a real sandbox whether protected paths or personal configuration are reachable; until it has run, **path-read isolation of absolute paths outside the sandbox is untested**. Do not describe the evaluation as blind before that.
2. The static check is an allowlist, not an OS sandbox. Network is not blocked at OS level; the localhost restriction is enforced in code (`verifySearch`, simulator binding to 127.0.0.1).
3. The simulator and the faults were written by the same author as the tests and the gate. The oracle reads the same PMS tables the simulator uses. Three-way agreement guards against typos, not against a shared misconception.
4. Only 8 + 8 faults and 7 codes. Faults are mostly one operation each. The checker sometimes reports a different code than the root cause (a too-small published occupancy yields `OFFER_MISSING`, not an occupancy finding); the model treats that as correct checker behaviour.
5. The matrix tier for self-contained tests (`brokenSim` fixture plus code string) is a static heuristic, applied to one existing test.
6. Cost enforcement: the CLI `--max-budget-usd` is checked between turns and can overshoot, so a call may exceed its cap slightly. The ledger reserves the per-call cap before each call and records actual cost afterwards; if a result's cost cannot be read, the full reservation is charged. Aggregate enforcement is therefore approximate to within one call's overshoot.
7. The `claude` CLI installed locally is v2.1.20. Flags used (`--json-schema`, `--max-budget-usd`, `--tools`, `--allowedTools`, `--setting-sources`, `--strict-mcp-config`) exist in its help output; the exact JSON field names for cost and usage, and whether `--json-schema` returns `structured_output`, are **unverified until the pilot**. The runner falls back safely (full-reservation charge) if fields are missing.
8. The pinned model identifier has not been exercised with this CLI version yet.
9. Held-out detection for B and C will be reported as raw counts per run. A single faulty draft or a lucky search choice can swing a run.
10. Implementation effort was not timed. No effort claim is made.

## Transferability

The core only needs: (a) a list of typed finding codes, (b) a way to run tests under an injected fault (an environment variable carrying a fault spec), (c) tests emitting a JSON report, and (d) an independent statement of what each fault should produce. To adapt it to another product: copy `adapters/kajuju/` and replace the config, fault registries, impact model and probe; keep `core/` unchanged. Nothing assumes any particular organisation's tooling, test management system or architecture. Where a real system has requirement IDs (tickets, test-case IDs), they can replace finding codes as the closed vocabulary that stops invented requirements.

## Proposed next steps

1. Approve a pilot budget, run the `canary`, then one pilot run per arm to measure real cost and verify the CLI result fields.
2. Decide 3 or 5 formal runs per arm from the pilot's measured cost.
3. Time your own manual authoring against the same gaps.
4. Only then consider the UI.

### Next step: local UI

Not built. The outputs are already the interface: `evidence.json` (immutable), a separate `decisions.json`, `gaps.json`, `results.json`. A first version needs no dependency: a Node `http` server bound to `127.0.0.1` serving one static HTML page and read-only JSON endpoints for a fixed allowlist of evidence files (no path parameters, no command execution), views for the coverage matrix, gaps, verification results and baseline-versus-workflow comparison, and later approve/reject buttons that only append to `decisions.json` (bound to the evidence hash). Starting AI generation from the UI is out of scope for a first version. Estimated 2 to 3 hours, unmeasured.

## Pilot (one run per arm, 2026-11-30)

Not a formal evaluation. See `evaluation/pilot/pilot-results.md` (numbers, limits, labels) and `evaluation/pilot/walkthrough.md` (one gap end to end).

- Both AI arms (model `claude-sonnet-5-5`, subscription login, $0.22 and $0.24 API-equivalent) took confirmed coverage from 1 to 7 of 7 codes and exposed both weekend-scoped faults, with no false positives. Arm A (existing tests) detects 7/8 faults per set and never exercises the weekend two-adult case.
- The simple prompt matched the structured workflow on these metrics; the structured arm wrote leaner tests (the pilot's "halved gate time" claim was an artefact, see the erratum in `pilot-results.md`). One run each: no claim about which is better.
- Isolation: confinement of generated tests with `sandbox-exec` (14 checks) and a decoy canary for the generator, both limited to what they exercise. Not a security boundary. The generator keeps the real HOME because the subscription login lives in the macOS keychain.
- Frozen-manifest amendments A1 to A3 (runner hardening and one reporting fix) are recorded in `evaluation/frozen/manifest.json`; faults, expected outcomes, gate logic and acceptance rules are unchanged.

## Formal evaluation (3 runs per arm, 2026-11-30)

See `evaluation/formal/results.md` (numbers, individual runs, limits), `evaluation/formal/protocol-amendment.md`, `evaluation/formal/human-review-findings.md` and `evaluation/formal/portfolio-summary.md`. Summary: equal coverage, detection, diagnosis and false positives in both arms; the structured arm was more consistent (one held-out weekend miss for the plain prompt in one run of three) and cost about 45% more. Three runs: no statistical claim.

## Local interface (read only)

```bash
npm run qe:ui          # serves http://127.0.0.1:4173/ (set QE_UI_PORT to change the port)
npm run qe:ui:verify   # 126 checks (measured on Node 24): server safety, privacy scan of every response, browser pass
```

A static HTML, CSS and vanilla JavaScript interface over the existing evidence, served by a Node built-in `http` server bound to 127.0.0.1. It has no dependencies, makes no AI calls, runs nothing and writes nothing. Views: Overview, Coverage and Gaps, Generated Tests, Verification, Results, Walkthrough, Architecture; each is bookmarkable by hash. `ui/data.mjs` is the evidence loading layer (allowlisted files, run ids and file names validated against directory listings, every response scrubbed of local paths, e-mail addresses and forbidden names); `ui/server.mjs` is GET only; `ui/public/` is the presentation. Historical evidence is never modified. `evaluation/pilot/review-rerun.json` records the read-only re-run of the two pilot weekend tests used for the walkthrough prices.

### Static demo (Vercel)

```bash
npm run build:demo   # writes ./dist: the same pages plus every API response as a JSON file; no server needed
```

`vercel.json` sets `buildCommand` to `npm run build:demo` and `outputDirectory` to `dist`. Navigation uses `#/` routes, so deep links need no rewrites. The page shows recorded evidence only; nothing runs live. See `docs/EXTRACTION.md` for settings.
