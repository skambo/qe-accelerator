import type { Contract, ContractSearch, FindingCode } from '../../../tests/integration/check';
import type { Fault } from '../../../tests/integration/sim/faults';
import { isWeekendNight, nightsBetween } from '../../../tests/integration/sim/dates';

/**
 * INDEPENDENT FAULT IMPACT MODEL. Says which finding codes a fault should produce for a search, derived only
 * from the fault's meaning and the oracle's expected offers (search.expected). It does not call check.ts, so
 * it is a second opinion on the checker, not a copy of it. Any disagreement with the checker is reported as
 * a discrepancy, never silently resolved.
 */
export function modelCodes(contract: Contract, search: ContractSearch, fault: Fault): FindingCode[] {
  const codes: FindingCode[] = [];
  const weekend = nightsBetween(search.checkIn, search.checkOut).some(isWeekendNight);
  const expectedFor = (room: string, ratePlan?: string) => search.expected.filter((e) => e.room === room && (!ratePlan || e.ratePlan === ratePlan));
  const roomMax = (room: string) => contract.rooms.find((r) => r.code === room)!.maxOccupancy;
  const unmappedRooms = new Set(fault.ops.filter((o) => o.op === 'unmapRoom').map((o) => (o as { room: string }).room));

  for (const op of fault.ops) {
    switch (op.op) {
      case 'unmapRatePlan':
        if (!unmappedRooms.has(op.room)) expectedFor(op.room, op.ratePlan).forEach(() => codes.push('RATE_PLAN_UNMAPPED'));
        break;
      case 'unmapRoom':
        expectedFor(op.room).forEach(() => codes.push('OFFER_MISSING'));
        break;
      case 'mealPlanLabel': {
        const real = contract.ratePlans.find((p) => p.code === op.ratePlan)!.mealPlan;
        if (op.mealPlan !== real) expectedFor(op.room, op.ratePlan).forEach(() => codes.push('MEAL_PLAN_MISMATCH'));
        break;
      }
      case 'priceOverride':
        if (op.whenStay === 'includes-weekend-night' && !weekend) break;
        for (const e of expectedFor(op.room, op.ratePlan)) {
          const price = op.totalPrice ?? Math.round(e.totalPrice * (op.factor ?? 1));
          if (price !== e.totalPrice) codes.push('PRICE_MISMATCH');
        }
        break;
      case 'availabilityOverride':
        if (op.whenStay === 'includes-weekend-night' && !weekend) break;
        for (const e of expectedFor(op.room, op.ratePlan)) if (op.available !== e.available) codes.push('AVAILABILITY_MISMATCH');
        break;
      case 'occupancyOverride': {
        const offeredAtThisSize = op.maxOccupancy >= search.adults;
        const expectedRows = expectedFor(op.room);
        if (expectedRows.length) {
          // An expected offer: either it disappears (room now too small for the party) or it shows the wrong maximum.
          expectedRows.forEach(() => codes.push(offeredAtThisSize ? (op.maxOccupancy !== roomMax(op.room) ? 'OCCUPANCY_MISMATCH' : ('' as never)) : 'OFFER_MISSING'));
        } else if (offeredAtThisSize && roomMax(op.room) < search.adults) {
          // The room should not be offered to this party but now is. One offer per rate plan the PMS can sell.
          contract.ratePlans.forEach(() => codes.push('UNEXPECTED_OFFER'));
        }
        break;
      }
      case 'ignoreOccupancyFilter':
        for (const room of contract.rooms) {
          if (room.maxOccupancy < search.adults && !unmappedRooms.has(room.code)) contract.ratePlans.forEach(() => codes.push('UNEXPECTED_OFFER'));
        }
        break;
    }
  }
  return codes.filter(Boolean).sort();
}
