# Arm C, run 1 (formal)

Adapter: example-lodge-simulated-integration | property: Example Lodge | arm: C | run: formal-1-a0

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
- accepted `generated:availability_mismatch-1.spec.ts:OTA units available equal the PMS units sellable for the whole stay (no AVAILABILITY_MISMATCH)`
- accepted `generated:meal_plan_mismatch-1.spec.ts:OTA meal plan labels match the approved rate plans on every offer`
- accepted `generated:occupancy_mismatch-1.spec.ts:OTA maximum occupancy on each offered room equals the approved room occupancy`
- accepted `generated:offer_missing-1.spec.ts:every offer the reference oracle expects is present on the OTA (no OFFER_MISSING)`
- accepted `generated:price_mismatch-1.spec.ts:OTA total prices on midweek and three-adult stays equal the PMS nightly rate totals`
- accepted `generated:price_mismatch-2.spec.ts:OTA prices for Garden Twin Room and Loft Suite on a weekend stay for two adults equal the PMS totals`
- accepted `generated:unexpected_offer-1.spec.ts:OTA offers no room and rate plan beyond what the oracle expects for the party size`
