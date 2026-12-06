import { createCachedJson } from './cachedFetch';

export type RouteAirport = { iata?: string; icao?: string; name: string; city?: string; lat: number; lon: number };
export type Route = { airline?: string; origin?: RouteAirport; destination?: RouteAirport };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);

function parseAirport(v: unknown): RouteAirport | undefined {
  if (!isObj(v)) return undefined;
  const lat = num(v.latitude);
  const lon = num(v.longitude);
  const name = str(v.name);
  if (lat === undefined || lon === undefined || !name) return undefined;
  return { iata: str(v.iata_code), icao: str(v.icao_code), name, city: str(v.municipality), lat, lon };
}

/** adsbdb.com „flightroute” válasz → útvonal. Megbízhatatlan bemenet. */
export function parseRoute(json: unknown): Route | null {
  if (!isObj(json) || !isObj(json.response) || !isObj(json.response.flightroute)) return null;
  const fr = json.response.flightroute;
  const route: Route = {
    airline: isObj(fr.airline) ? str(fr.airline.name) : undefined,
    origin: parseAirport(fr.origin),
    destination: parseAirport(fr.destination),
  };
  return route.airline || route.origin || route.destination ? route : null;
}

const TTL_MS = 30 * 60_000;

export function createRouteClient(deps: { fetchFn: (url: string, init?: RequestInit) => Promise<Response>; nowMs?: () => number }) {
  const c = createCachedJson({ fetchFn: deps.fetchFn, parse: parseRoute, ttlMs: TTL_MS, nowMs: deps.nowMs });
  return {
    getRoute: (callsign: string) =>
      c.get(callsign.toUpperCase(), `https://api.adsbdb.com/v0/callsign/${encodeURIComponent(callsign.toUpperCase())}`),
  };
}
