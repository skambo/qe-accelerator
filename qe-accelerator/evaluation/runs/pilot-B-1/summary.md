# Arm B, run 1 (pilot)

Adapter: example-lodge-simulated-integration | property: Example Lodge | arm: B | run: pilot-1-a0

Isolation: protected files unchanged before = true, after = true. Oracle matches contract: true. Impact model vs checker disagreements: 0.

## Coverage of finding codes (dev faults)

| Code | Existing suite | With accepted tests |
|---|---|---|
| RATE_PLAN_UNMAPPED | confirmed | confirmed |
| OFFER_MISSING | inferred | confirmed |
| AVAILABILITY_MISMATCH | inferred | confirmed |
| PRICE_MISMATCH | inferred | confirmed |
| MEAL_PLAN_MISMATCH | inferred | confirmed |
| OCCUPANCY_MISMATCH | inferred | confirmed |
| UNEXPECTED_OFFER | inferred | confirmed |

## Coverage of finding codes (held-out faults)

| Code | Existing suite | With accepted tests |
|---|---|---|
| RATE_PLAN_UNMAPPED | confirmed | confirmed |
| OFFER_MISSING | inferred | confirmed |
| AVAILABILITY_MISMATCH | inferred | confirmed |
| PRICE_MISMATCH | inferred | confirmed |
| MEAL_PLAN_MISMATCH | inferred | confirmed |
| OCCUPANCY_MISMATCH | inferred | confirmed |
| UNEXPECTED_OFFER | inferred | confirmed |

## Fault outcomes: dev

| Suite | Faults | Detected | Diagnosed (specific) | Not exercised | Kill rate | Diagnosis rate | Spurious / unspecific / error fails | Misses |
|---|---|---|---|---|---|---|---|---|
| existing | 8 | 7 | 0 | 1 | 88% | 0% | 0 / 0 / 0 | 0 |
| existing + accepted | 8 | 8 | 7 | 0 | 100% | 88% | 0 / 0 / 0 | 0 |

## Fault outcomes: heldout

| Suite | Faults | Detected | Diagnosed (specific) | Not exercised | Kill rate | Diagnosis rate | Spurious / unspecific / error fails | Misses |
|---|---|---|---|---|---|---|---|---|
| existing | 8 | 7 | 0 | 1 | 88% | 0% | 0 / 0 / 0 | 0 |
| existing + accepted | 8 | 8 | 7 | 0 | 100% | 88% | 0 / 0 / 0 | 0 |

## Generated tests

Static-rejected files: 0. Executed: 6. Accepted: 6. Rejected: 0.
- accepted `generated:availability-mismatch.spec.ts:AVAILABILITY_MISMATCH: OTA unit counts equal PMS stock across varied stays and party sizes`
- accepted `generated:meal-plan-mismatch.spec.ts:MEAL_PLAN_MISMATCH: OTA meal plan labels match the approved rate plans for every offered room`
- accepted `generated:occupancy-mismatch.spec.ts:OCCUPANCY_MISMATCH: OTA max occupancy equals the approved room capacity for every offered room`
- accepted `generated:offer-missing.spec.ts:OFFER_MISSING: every offer the PMS can sell is shown on the OTA across varied stays and party sizes`
- accepted `generated:price-mismatch.spec.ts:PRICE_MISMATCH: OTA total prices equal the PMS nightly rates across midweek, weekend and mixed stays`
- accepted `generated:unexpected-offer.spec.ts:UNEXPECTED_OFFER: the OTA offers only rooms that fit the party, including parties too large for any room`
