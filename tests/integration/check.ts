import type { APIRequestContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Mappings } from './sim/channel-manager';
import type { OtaOffer, OtaSearchResponse } from './sim/ota';
import type { PmsStock } from './sim/pms';

/**
 * Availability check: compares what a guest sees on the simulated OTA with the approved property
 * contract, and works out the cause of any gap by also looking at the channel manager mappings and
 * the PMS. It returns findings and never asserts, so specs and evidence share one source of logic.
 */

export interface ContractRoom { code: string; name: string; inventory: number; maxOccupancy: number }
export interface ContractRatePlan { code: string; name: string; mealPlan: string }
export interface ExpectedOffer { room: string; ratePlan: string; available: number; totalPrice: number }
export interface ContractSearch {
  id: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  note: string;
  expected: ExpectedOffer[];
}
export interface Contract {
  property: string;
  currency: string;
  rooms: ContractRoom[];
  ratePlans: ContractRatePlan[];
  searches: ContractSearch[];
}

export type FindingCode =
  | 'RATE_PLAN_UNMAPPED'
  | 'OFFER_MISSING'
  | 'AVAILABILITY_MISMATCH'
  | 'PRICE_MISMATCH'
  | 'MEAL_PLAN_MISMATCH'
  | 'OCCUPANCY_MISMATCH'
  | 'UNEXPECTED_OFFER';

export interface Finding {
  code: FindingCode;
  room: string;
  ratePlan: string;
  expected: Record<string, unknown>;
  actual: Record<string, unknown>;
  explanation: string;
}

export interface Exchange {
  request: string;
  status: number;
  body: unknown;
}

export interface Verification {
  search: ContractSearch;
  findings: Finding[];
  exchanges: Exchange[];
  otaOffers: OtaOffer[];
}

export function loadContract(): Contract {
  return JSON.parse(readFileSync(resolve('tests/integration/contract/property.json'), 'utf8')) as Contract;
}

const rooms = (n: number) => `${n} ${n === 1 ? 'room' : 'rooms'}`;

/** Pure comparison. Takes the three system views as data and returns findings. */
export function compareSearch(
  contract: Contract,
  search: ContractSearch,
  pms: PmsStock[],
  mappings: Mappings,
  ota: OtaSearchResponse,
): Finding[] {
  const findings: Finding[] = [];
  const stay = `${search.checkIn} to ${search.checkOut}`;
  const matched = new Set<OtaOffer>();

  for (const exp of search.expected) {
    const room = contract.rooms.find((r) => r.code === exp.room)!;
    const plan = contract.ratePlans.find((p) => p.code === exp.ratePlan)!;
    const label = `${room.name} / ${plan.name}`;
    const base = { room: room.name, ratePlan: plan.name };
    const offer = ota.offers.find((o) => o.roomName === room.name && o.ratePlanName === plan.name);

    if (!offer) {
      const held = pms.find((s) => s.room === exp.room && s.ratePlan === exp.ratePlan)?.unitsAvailable ?? 0;
      const mapped = mappings.ratePlans.some((m) => m.pmsRoom === exp.room && m.pmsRatePlan === exp.ratePlan);
      if (held > 0 && !mapped) {
        findings.push({
          code: 'RATE_PLAN_UNMAPPED',
          ...base,
          expected: { available: exp.available, totalPrice: exp.totalPrice },
          actual: { available: 0, pmsRoomsHeld: held, ratePlanMappedInChannelManager: false },
          explanation:
            `${label}: the PMS holds ${rooms(held)} for ${stay}, but the channel manager has no mapping for this rate plan, ` +
            `so ${rooms(held)} ${held === 1 ? 'was' : 'were'} not distributed to the OTA. Guests see no availability for a room that should be bookable.`,
        });
      } else {
        findings.push({
          code: 'OFFER_MISSING',
          ...base,
          expected: { available: exp.available, totalPrice: exp.totalPrice },
          actual: { available: 0, pmsRoomsHeld: held, ratePlanMappedInChannelManager: mapped },
          explanation: `${label}: expected ${exp.available} available for ${stay} but the OTA shows none, and the mappings do not explain it.`,
        });
      }
      continue;
    }

    matched.add(offer);
    if (offer.available !== exp.available) {
      findings.push({
        code: 'AVAILABILITY_MISMATCH', ...base,
        expected: { available: exp.available }, actual: { available: offer.available },
        explanation: `${label}: the OTA shows ${offer.available} available for ${stay}, expected ${exp.available}.`,
      });
    }
    if (offer.totalPrice !== exp.totalPrice) {
      findings.push({
        code: 'PRICE_MISMATCH', ...base,
        expected: { totalPrice: exp.totalPrice, currency: contract.currency },
        actual: { totalPrice: offer.totalPrice, currency: offer.currency },
        explanation: `${label}: the OTA price for ${stay} is ${offer.totalPrice} ${offer.currency}, expected ${exp.totalPrice} ${contract.currency}.`,
      });
    }
    if (offer.mealPlan !== plan.mealPlan) {
      findings.push({
        code: 'MEAL_PLAN_MISMATCH', ...base,
        expected: { mealPlan: plan.mealPlan }, actual: { mealPlan: offer.mealPlan },
        explanation: `${label}: the OTA labels this rate as ${offer.mealPlan}, expected ${plan.mealPlan}.`,
      });
    }
    if (offer.maxOccupancy !== room.maxOccupancy) {
      findings.push({
        code: 'OCCUPANCY_MISMATCH', ...base,
        expected: { maxOccupancy: room.maxOccupancy }, actual: { maxOccupancy: offer.maxOccupancy },
        explanation: `${label}: the OTA allows ${offer.maxOccupancy} guests, expected ${room.maxOccupancy}.`,
      });
    }
  }

  for (const offer of ota.offers.filter((o) => !matched.has(o))) {
    findings.push({
      code: 'UNEXPECTED_OFFER',
      room: offer.roomName,
      ratePlan: offer.ratePlanName,
      expected: { offered: false },
      actual: { offered: true, available: offer.available, totalPrice: offer.totalPrice },
      explanation: `${offer.roomName} / ${offer.ratePlanName} is offered for ${stay} with ${search.adults} adults, but the approved contract does not list it.`,
    });
  }
  return findings;
}

/** Queries the three simulated views over HTTP, then compares them. Refuses any host except localhost. */
export async function verifySearch(request: APIRequestContext, simUrl: string, contract: Contract, search: ContractSearch): Promise<Verification> {
  const host = new URL(simUrl).hostname;
  if (host !== '127.0.0.1' && host !== 'localhost') throw new Error(`Integration checks may only call localhost, got ${host}.`);

  const exchanges: Exchange[] = [];
  const get = async <T>(path: string): Promise<T> => {
    const response = await request.get(`${simUrl}${path}`);
    const body = await response.json();
    exchanges.push({ request: `GET ${path}`, status: response.status(), body });
    if (!response.ok()) throw new Error(`GET ${path} returned ${response.status()}: ${JSON.stringify(body)}`);
    return body as T;
  };

  const dates = `checkIn=${search.checkIn}&checkOut=${search.checkOut}`;
  const pms = await get<{ stock: PmsStock[] }>(`/pms/stock?${dates}`);
  const mappings = await get<Mappings>('/channel-manager/mappings');
  const ota = await get<OtaSearchResponse>(`/ota/search?${dates}&adults=${search.adults}`);

  return { search, findings: compareSearch(contract, search, pms.stock, mappings, ota), exchanges, otaOffers: ota.offers };
}

export function formatFindings(findings: Finding[]): string {
  if (!findings.length) return 'No discrepancies: the OTA matches the approved property contract.';
  return findings
    .map((f, i) =>
      [
        `${i + 1}. ${f.code}  ${f.room} / ${f.ratePlan}`,
        `   Expected: ${JSON.stringify(f.expected)}`,
        `   Actual:   ${JSON.stringify(f.actual)}`,
        `   ${f.explanation}`,
      ].join('\n'),
    )
    .join('\n');
}
