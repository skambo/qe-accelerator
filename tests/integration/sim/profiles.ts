import type { Mappings } from './channel-manager';

/**
 * Channel manager configuration profiles. Both are plain mapping data. The simulator has no concept
 * of a "good" or "broken" run: the broken profile is the good one with a single mapping missing.
 */

export type ProfileName = 'good' | 'broken';

export const GOOD_MAPPINGS: Mappings = {
  rooms: [
    { pmsRoom: 'GTR', otaRoomId: 'OTA-ROOM-1', otaRoomName: 'Garden Twin Room' },
    { pmsRoom: 'LOFT', otaRoomId: 'OTA-ROOM-2', otaRoomName: 'Loft Suite' },
  ],
  ratePlans: [
    { pmsRoom: 'GTR', pmsRatePlan: 'RO', otaRatePlanId: 'OTA-RATE-10', otaRatePlanName: 'Room Only', mealPlan: 'room_only' },
    { pmsRoom: 'GTR', pmsRatePlan: 'BB', otaRatePlanId: 'OTA-RATE-11', otaRatePlanName: 'Bed and Breakfast', mealPlan: 'bed_and_breakfast' },
    { pmsRoom: 'LOFT', pmsRatePlan: 'RO', otaRatePlanId: 'OTA-RATE-20', otaRatePlanName: 'Room Only', mealPlan: 'room_only' },
    { pmsRoom: 'LOFT', pmsRatePlan: 'BB', otaRatePlanId: 'OTA-RATE-21', otaRatePlanName: 'Bed and Breakfast', mealPlan: 'bed_and_breakfast' },
  ],
};

/** The Garden Twin Room's Bed and Breakfast rate plan was never mapped. Nothing else differs. */
export const BROKEN_MAPPINGS: Mappings = {
  rooms: GOOD_MAPPINGS.rooms,
  ratePlans: GOOD_MAPPINGS.ratePlans.filter((m) => !(m.pmsRoom === 'GTR' && m.pmsRatePlan === 'BB')),
};

export const PROFILES: Record<ProfileName, Mappings> = {
  good: GOOD_MAPPINGS,
  broken: BROKEN_MAPPINGS,
};

export function parseProfileName(value: string | undefined): ProfileName {
  const name = (value ?? 'good').trim().toLowerCase();
  if (name === 'good' || name === 'broken') return name;
  throw new Error(`SIM_PROFILE must be "good" or "broken", got "${value}".`);
}
