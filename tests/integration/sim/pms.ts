import { isWeekendNight, nightsBetween } from './dates';

/**
 * SIMULATED PMS. The source of truth for room inventory, bookings and nightly rates.
 * All data is fictional. The PMS knows nothing about the channel manager or the OTA.
 */

export interface PmsRoom {
  code: string;
  name: string;
  units: number;
  maxOccupancy: number;
}

export interface PmsRatePlan {
  code: string;
  name: string;
}

export interface PmsStock {
  room: string;
  ratePlan: string;
  maxOccupancy: number;
  /** Units free on every night of the stay, so the lowest nightly count. */
  unitsAvailable: number;
  totalPrice: number;
}

const ROOMS: PmsRoom[] = [
  { code: 'GTR', name: 'Garden Twin Room', units: 2, maxOccupancy: 2 },
  { code: 'LOFT', name: 'Loft Suite', units: 1, maxOccupancy: 3 },
];

const RATE_PLANS: PmsRatePlan[] = [
  { code: 'RO', name: 'Room Only' },
  { code: 'BB', name: 'Bed and Breakfast' },
];

/** Nightly rate per room and rate plan: [weekday, weekend]. */
const NIGHTLY_RATES: Record<string, Record<string, [number, number]>> = {
  GTR: { RO: [8000, 9500], BB: [9500, 11000] },
  LOFT: { RO: [14000, 16000], BB: [16000, 18000] },
};

/** Units already sold, by night then room. */
const BOOKED: Record<string, Record<string, number>> = {
  '2027-03-03': { GTR: 1 },
};

export function pmsStock(checkIn: string, checkOut: string): PmsStock[] {
  const nights = nightsBetween(checkIn, checkOut);
  const stock: PmsStock[] = [];
  for (const room of ROOMS) {
    const unitsAvailable = Math.min(...nights.map((n) => room.units - (BOOKED[n]?.[room.code] ?? 0)));
    for (const plan of RATE_PLANS) {
      const [weekday, weekend] = NIGHTLY_RATES[room.code][plan.code];
      const totalPrice = nights.reduce((sum, n) => sum + (isWeekendNight(n) ? weekend : weekday), 0);
      stock.push({
        room: room.code,
        ratePlan: plan.code,
        maxOccupancy: room.maxOccupancy,
        unitsAvailable: nights.length ? Math.max(unitsAvailable, 0) : 0,
        totalPrice,
      });
    }
  }
  return stock;
}
