# Arm B, run 1 (formal)

Adapter: example-lodge-simulated-integration | property: Example Lodge | arm: B | run: formal-1-a0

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
| existing + accepted | 8 | 7 | 6 | 0 | 88% | 75% | 0 / 0 / 0 | 0 |

## Generated tests

Static-rejected files: 0. Executed: 26. Accepted: 20. Rejected: 6.
- rejected `generated:availability-mismatch.spec.ts:OTA unit counts match the PMS across a seven night stay`: never fails (with a matching, independently confirmed cause) under any dev fault: tautology or untested claim
- rejected `generated:availability-mismatch.spec.ts:OTA unit counts match the PMS for a weekend stay for three adults`: never fails (with a matching, independently confirmed cause) under any dev fault: tautology or untested claim
- rejected `generated:meal-plan-mismatch.spec.ts:OTA meal plan labels match the contract for a weekend stay for three adults`: never fails (with a matching, independently confirmed cause) under any dev fault: tautology or untested claim
- rejected `generated:occupancy-mismatch.spec.ts:OTA room capacities match the contract for a weekend stay for three adults`: never fails (with a matching, independently confirmed cause) under any dev fault: tautology or untested claim
- rejected `generated:occupancy-mismatch.spec.ts:OTA room capacities match the contract for a midweek stay for three adults`: never fails (with a matching, independently confirmed cause) under any dev fault: tautology or untested claim
- rejected `generated:unexpected-offer.spec.ts:a midweek search for two adults offers only rooms the contract lists`: never fails (with a matching, independently confirmed cause) under any dev fault: tautology or untested claim
- accepted `generated:availability-mismatch.spec.ts:OTA unit counts match the PMS for a midweek stay with a partly sold room`
- accepted `generated:availability-mismatch.spec.ts:OTA unit counts match the PMS for the single night that is already partly sold`
- accepted `generated:meal-plan-mismatch.spec.ts:OTA meal plan labels match the contract for a midweek stay`
- accepted `generated:meal-plan-mismatch.spec.ts:OTA meal plan labels match the contract for a weekend stay for two adults`
- accepted `generated:meal-plan-mismatch.spec.ts:OTA meal plan labels match the contract for a three night stay for one adult`
- accepted `generated:occupancy-mismatch.spec.ts:OTA room capacities match the contract for a midweek stay`
- accepted `generated:occupancy-mismatch.spec.ts:OTA room capacities match the contract for a two night stay for one adult`
- accepted `generated:offer-missing.spec.ts:every offer the PMS can sell midweek for two adults reaches the OTA`
- accepted `generated:offer-missing.spec.ts:every offer the PMS can sell on a weekend for three adults reaches the OTA`
- accepted `generated:offer-missing.spec.ts:a single night for one adult shows every sellable room and rate plan`
- accepted `generated:offer-missing.spec.ts:a Friday to Monday stay for two adults shows every sellable room and rate plan`
- accepted `generated:price-mismatch.spec.ts:OTA total prices match the PMS rates for a midweek stay`
- accepted `generated:price-mismatch.spec.ts:OTA total prices match the PMS rates for a weekend stay for three adults`
- accepted `generated:price-mismatch.spec.ts:OTA total prices match the PMS rates for a single Saturday night`
- accepted `generated:price-mismatch.spec.ts:OTA total prices match the PMS rates for a Friday to Monday stay`
- accepted `generated:price-mismatch.spec.ts:OTA total prices match the PMS rates for a Saturday to Sunday stay for two adults`
- accepted `generated:price-mismatch.spec.ts:OTA total prices match the PMS rates for a seven night stay`
- accepted `generated:unexpected-offer.spec.ts:a weekend search for three adults shows no room too small for the party`
- accepted `generated:unexpected-offer.spec.ts:a midweek search for three adults shows no room too small for the party`
- accepted `generated:unexpected-offer.spec.ts:a later weekend search for three adults offers only rooms the contract lists`
