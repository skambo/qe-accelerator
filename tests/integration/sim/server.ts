import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { appendFileSync } from 'node:fs';
import { distribute, type Mappings } from './channel-manager';
import { isIsoDate } from './dates';
import { applyMappingFaults, applyOfferFaults, ignoresOccupancyFilter, type Fault } from './faults';
import { otaSearch } from './ota';
import { pmsStock } from './pms';

/**
 * Local simulator for a PMS, a channel manager and an OTA. Everything here is fictional and listens on
 * 127.0.0.1 only. It has three views of the same data:
 *
 *   GET /pms/stock?checkIn&checkOut             what the PMS holds
 *   GET /channel-manager/mappings               how the channel manager maps PMS items to OTA items
 *   GET /ota/search?checkIn&checkOut&adults     what a guest sees
 *
 * The OTA response is computed on every request as: PMS stock, filtered through the channel manager
 * mappings, shaped by the OTA. Which mappings are in force is the only thing that differs between runs.
 */

export interface Sim {
  url: string;
  close: () => Promise<void>;
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

/** Name of the test currently running in this worker. Set by an auto fixture, used only for the request log. */
let currentTest: string | null = null;
export function setCurrentTest(title: string | null) {
  currentTest = title;
}

/** Optional request log (JSON lines). Independent evidence of which searches a test actually exercised. */
function logRequest(url: URL) {
  const file = process.env.SIM_REQUEST_LOG;
  if (!file || url.pathname !== '/ota/search') return;
  const line = { test: currentTest, checkIn: url.searchParams.get('checkIn'), checkOut: url.searchParams.get('checkOut'), adults: Number(url.searchParams.get('adults')) };
  try {
    appendFileSync(file, JSON.stringify(line) + '\n');
  } catch {
    /* logging must never change simulator behaviour */
  }
}

function handler(baseMappings: Mappings, fault?: Fault) {
  const mappings = fault ? applyMappingFaults(baseMappings, fault) : baseMappings;
  return (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });
    logRequest(url);

    if (url.pathname === '/channel-manager/mappings') return send(res, 200, mappings);

    const checkIn = url.searchParams.get('checkIn');
    const checkOut = url.searchParams.get('checkOut');
    if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) {
      return send(res, 400, { error: 'checkIn and checkOut must be YYYY-MM-DD with checkOut after checkIn' });
    }

    if (url.pathname === '/pms/stock') return send(res, 200, { checkIn, checkOut, stock: pmsStock(checkIn, checkOut) });

    if (url.pathname === '/ota/search') {
      const adults = Number(url.searchParams.get('adults'));
      if (!Number.isInteger(adults) || adults < 1) return send(res, 400, { error: 'adults must be a whole number of 1 or more' });
      let distributed = distribute(pmsStock(checkIn, checkOut), mappings);
      if (!fault) return send(res, 200, otaSearch(distributed, checkIn, checkOut, adults));
      distributed = applyOfferFaults(distributed, baseMappings, fault, checkIn, checkOut);
      const response = otaSearch(distributed, checkIn, checkOut, ignoresOccupancyFilter(fault) ? 1 : adults);
      return send(res, 200, { ...response, adults });
    }

    return send(res, 404, { error: 'not found' });
  };
}

/** Starts the simulator on a random free port. The caller must close it. */
export async function startSim(mappings: Mappings, fault?: Fault): Promise<Sim> {
  const server: Server = createServer(handler(mappings, fault));
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}
