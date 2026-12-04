import type { DistributedStock } from './channel-manager';

/**
 * SIMULATED OTA. Builds the guest facing search response purely from what the channel manager
 * distributed. It has no access to the PMS, so anything the channel manager did not send is invisible.
 */

export interface OtaOffer {
  roomId: string;
  roomName: string;
  ratePlanId: string;
  ratePlanName: string;
  mealPlan: string;
  maxOccupancy: number;
  available: number;
  totalPrice: number;
  currency: string;
}

export interface OtaSearchResponse {
  checkIn: string;
  checkOut: string;
  adults: number;
  currency: string;
  offers: OtaOffer[];
}

export function otaSearch(distributed: DistributedStock[], checkIn: string, checkOut: string, adults: number): OtaSearchResponse {
  const currency = 'KES';
  const offers = distributed
    .filter((d) => d.maxOccupancy >= adults)
    .map((d) => ({
      roomId: d.roomId,
      roomName: d.roomName,
      ratePlanId: d.ratePlanId,
      ratePlanName: d.ratePlanName,
      mealPlan: d.mealPlan,
      maxOccupancy: d.maxOccupancy,
      available: d.unitsAvailable,
      totalPrice: d.totalPrice,
      currency,
    }));
  return { checkIn, checkOut, adults, currency, offers };
}
