import type { PmsStock } from './pms';

/**
 * SIMULATED CHANNEL MANAGER. Takes PMS stock and publishes to the OTA only what it has a mapping for.
 * A room type is mapped to an OTA room. A rate plan is mapped per room to an OTA rate plan.
 * Stock with no mapping is silently left behind, exactly as in a real misconfigured setup.
 * The channel manager does not know whether its mappings are right. It only follows them.
 */

export interface RoomMapping {
  pmsRoom: string;
  otaRoomId: string;
  otaRoomName: string;
}

export interface RatePlanMapping {
  pmsRoom: string;
  pmsRatePlan: string;
  otaRatePlanId: string;
  otaRatePlanName: string;
  mealPlan: string;
}

export interface Mappings {
  rooms: RoomMapping[];
  ratePlans: RatePlanMapping[];
}

export interface DistributedStock {
  roomId: string;
  roomName: string;
  ratePlanId: string;
  ratePlanName: string;
  mealPlan: string;
  maxOccupancy: number;
  unitsAvailable: number;
  totalPrice: number;
}

export function distribute(stock: PmsStock[], mappings: Mappings): DistributedStock[] {
  const distributed: DistributedStock[] = [];
  for (const row of stock) {
    const room = mappings.rooms.find((m) => m.pmsRoom === row.room);
    const plan = mappings.ratePlans.find((m) => m.pmsRoom === row.room && m.pmsRatePlan === row.ratePlan);
    if (!room || !plan || row.unitsAvailable <= 0) continue;
    distributed.push({
      roomId: room.otaRoomId,
      roomName: room.otaRoomName,
      ratePlanId: plan.otaRatePlanId,
      ratePlanName: plan.otaRatePlanName,
      mealPlan: plan.mealPlan,
      maxOccupancy: row.maxOccupancy,
      unitsAvailable: row.unitsAvailable,
      totalPrice: row.totalPrice,
    });
  }
  return distributed;
}
