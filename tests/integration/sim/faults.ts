import type { DistributedStock, Mappings } from './channel-manager';
import { isWeekendNight, nightsBetween } from './dates';

/**
 * SYNTHETIC FAULT OVERLAY for the simulator. A fault is plain data: a list of operations applied on top of
 * the normal PMS -> channel manager -> OTA pipeline. With no fault configured, nothing here runs and the
 * simulator behaves exactly as before.
 *
 * Mapping operations change what the channel manager publishes. Offer operations change what the OTA shows
 * after distribution. `ignoreOccupancyFilter` makes the OTA ignore the number of adults when filtering rooms.
 */

type Target = { room: string; ratePlan: string };
/** 'includes-weekend-night' restricts an operation to stays that contain at least one Friday or Saturday night. */
type Scope = { whenStay?: 'includes-weekend-night' };

export type FaultOp =
  | ({ op: 'unmapRatePlan' } & Target)
  | { op: 'unmapRoom'; room: string }
  | ({ op: 'mealPlanLabel'; mealPlan: string } & Target)
  | ({ op: 'priceOverride'; totalPrice?: number; factor?: number } & Target & Scope)
  | ({ op: 'availabilityOverride'; available: number } & Target & Scope)
  | { op: 'occupancyOverride'; room: string; maxOccupancy: number }
  | { op: 'ignoreOccupancyFilter' };

export interface Fault {
  id: string;
  description: string;
  ops: FaultOp[];
}

const OPS = new Set(['unmapRatePlan', 'unmapRoom', 'mealPlanLabel', 'priceOverride', 'availabilityOverride', 'occupancyOverride', 'ignoreOccupancyFilter']);

/** Parses and validates a fault. Throws on anything unknown so a typo can never silently mean "no fault". */
export function parseFault(json: string): Fault {
  const fault = JSON.parse(json) as Fault;
  if (!fault || typeof fault.id !== 'string' || !Array.isArray(fault.ops) || fault.ops.length === 0) {
    throw new Error('A fault needs an id and at least one op.');
  }
  for (const op of fault.ops) {
    if (!op || !OPS.has(op.op)) throw new Error(`Unknown fault op "${(op as { op?: string })?.op}" in fault ${fault.id}.`);
  }
  return fault;
}

export function applyMappingFaults(mappings: Mappings, fault: Fault): Mappings {
  let rooms = [...mappings.rooms];
  let ratePlans = mappings.ratePlans.map((m) => ({ ...m }));
  for (const op of fault.ops) {
    if (op.op === 'unmapRatePlan') ratePlans = ratePlans.filter((m) => !(m.pmsRoom === op.room && m.pmsRatePlan === op.ratePlan));
    if (op.op === 'unmapRoom') rooms = rooms.filter((m) => m.pmsRoom !== op.room);
    if (op.op === 'mealPlanLabel') {
      for (const m of ratePlans) if (m.pmsRoom === op.room && m.pmsRatePlan === op.ratePlan) m.mealPlan = op.mealPlan;
    }
  }
  return { rooms, ratePlans };
}

function inScope(op: Scope, checkIn: string, checkOut: string): boolean {
  return op.whenStay === 'includes-weekend-night' ? nightsBetween(checkIn, checkOut).some(isWeekendNight) : true;
}

/** `mappings` are the unfaulted mappings, used only to translate PMS codes into OTA ids. */
export function applyOfferFaults(distributed: DistributedStock[], mappings: Mappings, fault: Fault, checkIn: string, checkOut: string): DistributedStock[] {
  const rows = distributed.map((d) => ({ ...d }));
  const ids = (room: string, ratePlan?: string) => ({
    roomId: mappings.rooms.find((m) => m.pmsRoom === room)?.otaRoomId,
    ratePlanId: ratePlan ? mappings.ratePlans.find((m) => m.pmsRoom === room && m.pmsRatePlan === ratePlan)?.otaRatePlanId : undefined,
  });
  for (const op of fault.ops) {
    if (op.op === 'priceOverride' || op.op === 'availabilityOverride') {
      if (!inScope(op, checkIn, checkOut)) continue;
      const { roomId, ratePlanId } = ids(op.room, op.ratePlan);
      for (const r of rows) {
        if (r.roomId !== roomId || r.ratePlanId !== ratePlanId) continue;
        if (op.op === 'priceOverride') r.totalPrice = op.totalPrice ?? Math.round(r.totalPrice * (op.factor ?? 1));
        else r.unitsAvailable = op.available;
      }
    }
    if (op.op === 'occupancyOverride') {
      const { roomId } = ids(op.room);
      for (const r of rows) if (r.roomId === roomId) r.maxOccupancy = op.maxOccupancy;
    }
  }
  return rows;
}

export const ignoresOccupancyFilter = (fault: Fault | undefined): boolean => !!fault?.ops.some((o) => o.op === 'ignoreOccupancyFilter');
