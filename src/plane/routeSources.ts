import type { Airport } from '../config/airports';
import type { AirlabsFlight } from '../data/airlabs';
import type { Route, RouteAirport } from '../data/route';
import type { Plane } from '../data/types';
import type { Flight, FlightEnd } from '../schedule/fids';
import { isRoutePlausible } from '../airport/routeCheck';

export type RouteSource = 'menetrend' | 'AirLabs' | 'adsbdb';
export type SourcedRoute = { route: Route; source: RouteSource };
export type AirportLookup = {
  byIcao(icao: string): Airport | undefined;
  byIata(iata: string): Airport | undefined;
};

const toEnd = (a: Airport): RouteAirport => ({ icao: a.icao, iata: a.iata, name: a.name, lat: a.lat, lon: a.lon });

function resolve(lookup: AirportLookup, icao?: string, iata?: string): RouteAirport | undefined {
  const a = (icao && lookup.byIcao(icao)) || (iata && lookup.byIata(iata)) || undefined;
  return a ? toEnd(a) : undefined;
}

const endOf = (e: FlightEnd | undefined, lookup: AirportLookup) => (e ? resolve(lookup, e.icao, e.iata) : undefined);

/** Párosított menetrendi járat → útvonal (érkezőnél a másik reptérről a mienkre). */
export function routeFromFlight(f: Flight, airport: Airport, lookup: AirportLookup): Route {
  const ours = toEnd(airport);
  const other = endOf(f.other, lookup);
  return f.role === 'arr'
    ? { airline: f.airline, origin: other, destination: ours }
    : { airline: f.airline, origin: ours, destination: other };
}

/** AirLabs járat → útvonal a világreptér-táblából; ha egyik vége sem ismert, null. */
export function routeFromAirlabs(a: AirlabsFlight, lookup: AirportLookup): Route | null {
  const origin = resolve(lookup, a.depIcao, a.depIata);
  const destination = resolve(lookup, a.arrIcao, a.arrIata);
  return origin || destination ? { origin, destination } : null;
}

/**
 * A gépadatlap útvonala: menetrend → AirLabs → adsbdb. A hihetetlen útvonal után a következő forrás jön;
 * ha egyik sem hihető, az első nem üres (a lap „bizonytalan” jelzéssel mutatja).
 */
export function createRouteSources(deps: {
  flightOf(hex: string): { flight: Flight; airport: Airport } | undefined;
  airlabs: { getByHex(hex: string, at: { lat: number; lon: number; viewKm: number }): Promise<AirlabsFlight | null> };
  adsbdb: { getRoute(cs: string): Promise<Route | null> };
  view(): { lat: number; lon: number; viewKm: number };
  lookup: AirportLookup;
}) {
  const safe = <T,>(p: Promise<T>) => p.catch(() => null);

  async function getRoute(p: Plane): Promise<SourcedRoute | null> {
    let first: SourcedRoute | null = null;
    const m = deps.flightOf(p.hex);
    if (m) {
      // A menetrendi párosítás is téves lehet (pl. légitárs+szám egyezés): ezt is ellenőrizzük.
      const r: SourcedRoute = { route: routeFromFlight(m.flight, m.airport, deps.lookup), source: 'menetrend' };
      if (isRoutePlausible(p, r.route)) return r;
      first = r;
    }

    // A lekért terület a gép köré kerül (nem a térkép közepére), így a gép biztosan benne van.
    const al = await safe(deps.airlabs.getByHex(p.hex, { lat: p.lat, lon: p.lon, viewKm: deps.view().viewKm }));
    const alRoute = al ? routeFromAirlabs(al, deps.lookup) : null;
    if (alRoute) {
      const r: SourcedRoute = { route: alRoute, source: 'AirLabs' };
      if (isRoutePlausible(p, alRoute)) return r;
      first = r;
    }
    if (p.callsign) {
      const db = await safe(deps.adsbdb.getRoute(p.callsign));
      if (db && (db.origin || db.destination)) {
        const r: SourcedRoute = { route: db, source: 'adsbdb' };
        if (isRoutePlausible(p, db)) return r;
        first = first ?? r;
      }
    }
    return first;
  }

  return { getRoute };
}
