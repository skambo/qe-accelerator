# Baseline: existing conventional automation (arm A)

Adapter: example-lodge-simulated-integration | property: Example Lodge | arm: A | run: baseline

Isolation: protected files unchanged before = true, after = true. Oracle matches contract: true. Impact model vs checker disagreements: 0.

## Coverage of finding codes (dev faults)

| Code | Existing suite | With accepted tests |
|---|---|---|
| RATE_PLAN_UNMAPPED | confirmed | confirmed |
| OFFER_MISSING | inferred | inferred |
| AVAILABILITY_MISMATCH | inferred | inferred |
| PRICE_MISMATCH | inferred | inferred |
| MEAL_PLAN_MISMATCH | inferred | inferred |
| OCCUPANCY_MISMATCH | inferred | inferred |
| UNEXPECTED_OFFER | inferred | inferred |

## Coverage of finding codes (held-out faults)

| Code | Existing suite | With accepted tests |
|---|---|---|
| RATE_PLAN_UNMAPPED | confirmed | confirmed |
| OFFER_MISSING | inferred | inferred |
| AVAILABILITY_MISMATCH | inferred | inferred |
| PRICE_MISMATCH | inferred | inferred |
| MEAL_PLAN_MISMATCH | inferred | inferred |
| OCCUPANCY_MISMATCH | inferred | inferred |
| UNEXPECTED_OFFER | inferred | inferred |

## Fault outcomes: dev

| Suite | Faults | Detected | Diagnosed (specific) | Not exercised | Kill rate | Diagnosis rate | Spurious / unspecific / error fails | Misses |
|---|---|---|---|---|---|---|---|---|
| existing | 8 | 7 | 0 | 1 | 88% | 0% | 0 / 0 / 0 | 0 |
| existing + accepted | 8 | 7 | 0 | 1 | 88% | 0% | 0 / 0 / 0 | 0 |

## Fault outcomes: heldout

| Suite | Faults | Detected | Diagnosed (specific) | Not exercised | Kill rate | Diagnosis rate | Spurious / unspecific / error fails | Misses |
|---|---|---|---|---|---|---|---|---|
| existing | 8 | 7 | 0 | 1 | 88% | 0% | 0 / 0 / 0 | 0 |
| existing + accepted | 8 | 7 | 0 | 1 | 88% | 0% | 0 / 0 / 0 | 0 |

## Generated tests

Static-rejected files: 0. Executed: 0. Accepted: 0. Rejected: 0.
