# Human review findings on the pilot's weekend 2-adult tests

Reviewed by the repository owner on 2026-11-30, after reading both generated tests, the contract, the oracle and the verification evidence. These are human observations, recorded as given. They are not measurements. No test, oracle, gate or pilot evidence was changed in response.

1. **Arm C** demonstrates a more targeted test design for the weekend pricing gap.
2. **Arm B** provides more readable diagnostic messages (it names the failing search and prints expected and actual prices), although it performs substantially more searches.
3. **Additional searches are not automatically redundant** if they exercise meaningful boundary conditions. (Arm B's extra searches include a Thursday-to-Saturday stay and a single Friday night, which are boundaries around the weekend rule.)
4. **The shared PMS source is acceptable** within the current integration-verification scope. The accelerator does not independently validate the correctness of the PMS source data.
5. **Separating `PRICE_MISMATCH` from `OFFER_MISSING` is acceptable**, provided the relevant availability coverage exists.
6. **Gate acceptance demonstrates behavioural effectiveness against the selected faults.** It does not demonstrate comprehensive test quality or production readiness.

Context added by the assistant (not part of the review): the pilot's weaker points noted before review were that expected prices share the simulator's PMS source, that a price test passes when an offer is absent, and that arm B's `sent === queries.length` assertion adds nothing.
