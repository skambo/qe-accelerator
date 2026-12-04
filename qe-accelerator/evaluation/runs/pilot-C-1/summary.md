# Arm C, run 1 (pilot)

Adapter: example-lodge-simulated-integration | property: Example Lodge | arm: C | run: pilot-1-a0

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
- accepted `generated:availability_mismatch-1.spec.ts:OTA units available match the PMS units for each offer on every stay`
- accepted `generated:meal_plan_mismatch-1.spec.ts:OTA meal plan labels match the approved rate plans on every stay`
- accepted `generated:occupancy_mismatch-1.spec.ts:OTA maximum occupancy for each offer matches the approved room capacity`
- accepted `generated:offer_missing-1.spec.ts:every offer the PMS can sell reaches the OTA across midweek and weekend stays and party sizes`
- accepted `generated:price_mismatch-1.spec.ts:OTA total prices match the PMS nightly rates on midweek stays and the three-adult weekend stay`
- accepted `generated:price_mismatch-2.spec.ts:weekend stay for two adults prices Garden Twin Room and Loft offers at the PMS total`
- accepted `generated:unexpected_offer-1.spec.ts:OTA does not offer rooms too small for a party of three adults`
