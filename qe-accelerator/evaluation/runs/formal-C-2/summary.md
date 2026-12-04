# Arm C, run 2 (formal)

Adapter: example-lodge-simulated-integration | property: Example Lodge | arm: C | run: formal-2-a0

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

Static-rejected files: 0. Executed: 7. Accepted: 7. Rejected: 0.
- accepted `generated:availability_mismatch-1.spec.ts:OTA unit counts equal the PMS units free for every night (no AVAILABILITY_MISMATCH)`
- accepted `generated:meal_plan_mismatch-1.spec.ts:every OTA offer carries the meal plan of its approved rate plan (no MEAL_PLAN_MISMATCH)`
- accepted `generated:occupancy_mismatch-1.spec.ts:OTA max occupancy per room equals the approved contract (no OCCUPANCY_MISMATCH)`
- accepted `generated:offer_missing-1.spec.ts:every offer the PMS can sell reaches the OTA (no OFFER_MISSING)`
- accepted `generated:price_mismatch-1.spec.ts:OTA total prices equal the PMS nightly rate total on midweek and 3-adult stays (no PRICE_MISMATCH)`
- accepted `generated:price_mismatch-2.spec.ts:weekend stay for 2 adults: Garden Twin Room prices match the PMS (no PRICE_MISMATCH)`
- accepted `generated:unexpected_offer-1.spec.ts:rooms too small for a party of 3 are not offered by the OTA (no UNEXPECTED_OFFER)`
