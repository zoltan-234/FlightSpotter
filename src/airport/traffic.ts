import type { Airport } from '../config/airports';
import type { Route, RouteAirport } from '../data/route';
import type { Plane } from '../data/types';
import { classifyForAirport, type Classified, type Role } from './classify';
import { isAirliner } from '../map/planeColor';
import { distanceKm } from './geo';
import { isRoutePlausible } from './routeCheck';
import type { Flight } from '../schedule/fids';
import { matchFlights, visibleFlights } from '../schedule/match';

export type TrafficRow = {
  /** Listakulcs: élő gépnél a hex, menetrendi sornál a járat azonosítója. */
  key: string;
  /** Csak ha a gép élőben a térképen van. */
  hex?: string;
  /** A sor fő felirata: hívójel (élő gép, majd menetrend); ha egyik sem ismert, a járatszám. */
  callsign: string;
  /** Igaz, ha a felirat csak a járatszám (nincs ismert hívójel). */
  numberOnly?: boolean;
  /** Lajstrom: a menetrendé, ha nincs, az élő gépé. */
  reg?: string;
  type?: string;
  role: Role;
  source: 'db' | 'est' | 'fids';
  /** Csak élő gépnél. */
  distanceKm?: number;
  altFt?: number;
  vrateFpm?: number;
  gsKt?: number;
  /** Érkezőnél honnan, indulónál hová (városnév vagy IATA). */
  otherEnd?: string;
  /** Menetrendi sornál a járat. */
  flight?: Flight;
};

const fin = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n : undefined);
const placeName = (a?: RouteAirport) => a?.city ?? a?.iata ?? a?.name;
const key = (p: Plane) => p.callsign?.toUpperCase();

/** A becsült szerep ennyi ideig megmarad, hogy a zajos emelkedési adat miatt ne villogjon. */
export const ESTIMATE_HOLD_MS = 30_000;
/** A térképszín szerepe ennyi km-en belül becsülhető (reptér mód). */
export const COLOR_RADIUS_KM = 80;
export type RoleMemory = Map<string, { role: Role; atMs: number }>;

/** Becslésnél a 30 s-on belül megjegyzett szerep marad; az adatbázis mindig nyer. */
function stabilize(
  c: Classified,
  p: Plane,
  airport: Airport,
  route: Route | null | undefined,
  nowMs: number,
  memory?: RoleMemory,
): Classified {
  if (!memory) return c;
  // Ha az adatbázis ismeri az útvonalat, az dönt: a régi becslés nem maradhat meg.
  const routeKnown = !!(route?.origin?.icao || route?.destination?.icao);
  if (c?.source === 'db' || routeKnown) {
    memory.delete(p.hex);
    return c;
  }
  const prev = memory.get(p.hex);
  if (prev && nowMs - prev.atMs < ESTIMATE_HOLD_MS && (!c || c.role !== prev.role)) {
    return { role: prev.role, source: 'est', distanceKm: c?.distanceKm ?? distanceKm(p, airport) };
  }
  if (c) memory.set(p.hex, { role: c.role, atMs: nowMs });
  return c;
}

/**
 * A térképszín szerepe: csak a mozgásból becsülve (ESP32-logika + irány), csak nagyobb, levegőben lévő gépre.
 * Az útvonal-adatbázis és a menetrend nem számít bele; a szerep 30 mp-ig megmarad, hogy ne villogjon.
 */
export function estimateRoles(
  planes: Iterable<Plane>,
  airport: Airport,
  nowMs: number,
  radiusKm: number,
  memory: RoleMemory,
): Map<string, Role> {
  const out = new Map<string, Role>();
  // Csak a reptér közeli körzete: messzebb a szomszéd repterek fel- és leszállói is „ide tartónak” látszanának.
  const r = Math.min(radiusKm, COLOR_RADIUS_KM);
  for (const p of planes) {
    if (p.onGround || !isAirliner(p)) continue;
    const c = stabilize(classifyForAirport(p, airport, undefined, nowMs, r), p, airport, undefined, nowMs, memory);
    if (c) out.set(p.hex, c.role);
  }
  return out;
}

/** Érkezők és indulók (távolság szerint) az adott reptérhez: útvonal-adatbázis, enélkül becslés. */
export function buildTraffic(
  planes: Iterable<Plane>,
  airport: Airport,
  routes: Map<string, Route | null>,
  nowMs: number,
  radiusKm: number,
  memory?: RoleMemory,
): { arrivals: TrafficRow[]; departures: TrafficRow[] } {
  const arrivals: TrafficRow[] = [];
  const departures: TrafficRow[] = [];
  for (const p of planes) {
    const k = key(p);
    const known = k ? routes.get(k) : undefined;
    const route = known && isRoutePlausible(p, known) ? known : undefined;
    const c = stabilize(classifyForAirport(p, airport, route, nowMs, radiusKm), p, airport, route, nowMs, memory);
    if (!c) continue;
    const row: TrafficRow = {
      key: p.hex,
      hex: p.hex,
      callsign: p.callsign ?? p.reg ?? p.hex.toUpperCase(),
      type: p.type,
      role: c.role,
      source: c.source,
      distanceKm: c.distanceKm,
      altFt: fin(p.altFt),
      vrateFpm: fin(p.vrateFpm),
      gsKt: fin(p.gsKt),
      otherEnd: route ? placeName(c.role === 'arr' ? route.origin : route.destination) : undefined,
    };
    (c.role === 'arr' ? arrivals : departures).push(row);
  }
  const byDist = (a: TrafficRow, b: TrafficRow) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
  return { arrivals: arrivals.sort(byDist), departures: departures.sort(byDist) };
}

/** Reptér mód a menetrendből: a lista a járatoké; a párosított élő gép adja a hívójelet, helyet és Ugrás-t. */
export function buildScheduleTraffic(
  flights: Flight[],
  planes: Iterable<Plane>,
  airport: Airport,
  nowMs: number,
): { arrivals: TrafficRow[]; departures: TrafficRow[] } {
  const list = [...planes];
  const matched = matchFlights(flights, list, nowMs);
  const planeOf = new Map<string, Plane>();
  for (const p of list) {
    const f = matched.get(p.hex);
    if (f) planeOf.set(f.id, p);
  }
  const rows = (role: 'arr' | 'dep') =>
    visibleFlights(flights, role, nowMs).map((f): TrafficRow => {
      const p = planeOf.get(f.id);
      const cs = p?.callsign?.trim() || f.callsign?.trim();
      return {
        key: f.id,
        hex: p?.hex,
        callsign: cs || f.number,
        numberOnly: !cs,
        reg: f.reg ?? p?.reg,
        type: f.model ?? p?.type,
        role,
        source: 'fids',
        distanceKm: p ? distanceKm(p, airport) : undefined,
        altFt: p ? fin(p.altFt) : undefined,
        vrateFpm: p ? fin(p.vrateFpm) : undefined,
        gsKt: p ? fin(p.gsKt) : undefined,
        otherEnd: f.other?.name ?? f.other?.iata,
        flight: f,
      };
    });
  return { arrivals: rows('arr'), departures: rows('dep') };
}

/** Mely hívójelek útvonalát kérjük le legközelebb: levegőben, ismeretlen útvonalú, legközelebbi elöl. */
export function routeQueue(planes: Iterable<Plane>, airport: Airport, known: Set<string>, limit: number): string[] {
  const cands: { cs: string; d: number }[] = [];
  for (const p of planes) {
    const k = key(p);
    if (!k || p.onGround || known.has(k)) continue;
    cands.push({ cs: k, d: distanceKm(p, airport) });
  }
  return cands.sort((a, b) => a.d - b.d).slice(0, limit).map((c) => c.cs);
}
