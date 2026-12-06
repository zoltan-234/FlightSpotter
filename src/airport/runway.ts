import { posAt } from '../data/deadReckoning';
import type { Plane } from '../data/types';
import type { Wind } from '../weather/metar';
import { angleDiff, distanceKm, type LatLon } from './geo';

export type RunwayEnd = { ident: string; hdg: number; lat?: number; lon?: number };
export type RunwayGuess = { ident: string; basis: 'planes'; count: number } | { ident: string; basis: 'wind' } | null;

/** Azonos-e két becslés (ha igen, nem kell újrarajzolni). */
export function sameGuess(a: RunwayGuess, b: RunwayGuess): boolean {
  if (a === null || b === null) return a === b;
  return a.ident === b.ident && a.basis === b.basis && (a.basis !== 'planes' || b.basis !== 'planes' || a.count === b.count);
}

/** Csak a reptér körüli, alacsonyan járó le- vagy felszálló gép szavaz. */
const NEAR_KM = 15;
const LOW_FT = 4000;
/** A gép iránya legfeljebb ennyivel térhet el a pálya irányától. */
const MAX_OFF_DEG = 30;
/** Ennél gyengébb szélnél a szélből nem becsülünk. */
const MIN_WIND_KT = 3;

type Row = [string, number, number | null, number | null, string, number, number | null, number | null];
let table: Record<string, Row[]> | undefined;

/** A reptér pályái (nagy és közepes repterek, OurAirports); ismeretlen reptérnél üres. */
export function runwaysOf(icao: string): [RunwayEnd, RunwayEnd][] {
  table ??= require('../../assets/data/runways.json') as Record<string, Row[]>;
  const rows = table[icao.toUpperCase()];
  if (!Array.isArray(rows)) return [];
  const end = (ident: string, hdg: number, lat: number | null, lon: number | null): RunwayEnd =>
    lat !== null && lon !== null ? { ident, hdg, lat, lon } : { ident, hdg };
  return rows.map((r) => [end(r[0], r[1], r[2], r[3]), end(r[4], r[5], r[6], r[7])]);
}

/** A pont távolsága (km) a pálya középvonalának egyenesétől; koordináta nélkül 0. */
function offCenterKm(p: LatLon, a: RunwayEnd, b: RunwayEnd): number {
  if (a.lat === undefined || a.lon === undefined || b.lat === undefined || b.lon === undefined) return 0;
  const kx = 111.32 * Math.cos((p.lat * Math.PI) / 180);
  const ky = 110.574;
  const ax = a.lon * kx, ay = a.lat * ky, bx = b.lon * kx, by = b.lat * ky, px = p.lon * kx, py = p.lat * ky;
  const len = Math.hypot(bx - ax, by - ay);
  return len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
}

/**
 * A használt pálya becslése: a reptér közelében alacsonyan járó le- és felszálló gépek iránya szavaz
 * (párhuzamos pályáknál a gép helyzetéhez legközelebbi). Gép nélkül a szél: amelyik pályavég leginkább szembe néz vele.
 */
export function estimateRunway(o: {
  runways: [RunwayEnd, RunwayEnd][];
  airport: LatLon;
  planes: Iterable<Plane>;
  roles: Map<string, 'arr' | 'dep'>;
  wind?: Wind;
  nowMs: number;
}): RunwayGuess {
  if (o.runways.length === 0) return null;
  const votes = new Map<string, number>();
  for (const p of o.planes) {
    if (p.onGround || !o.roles.has(p.hex) || p.track === undefined || (p.altFt ?? Infinity) > LOW_FT) continue;
    const pos = posAt(p, o.nowMs);
    if (distanceKm(pos, o.airport) > NEAR_KM) continue;
    let best: { ident: string; off: number } | undefined;
    for (const [a, b] of o.runways) {
      for (const e of [a, b]) {
        if (angleDiff(p.track, e.hdg) > MAX_OFF_DEG) continue;
        const off = offCenterKm(pos, a, b);
        if (!best || off < best.off) best = { ident: e.ident, off };
      }
    }
    if (best) votes.set(best.ident, (votes.get(best.ident) ?? 0) + 1);
  }
  if (votes.size > 0) {
    const [ident, count] = [...votes].sort((x, y) => y[1] - x[1])[0];
    return { ident, basis: 'planes', count };
  }

  const w = o.wind;
  if (!w || w.dirDeg === 'VRB' || w.speedKt < MIN_WIND_KT) return null;
  const dir = w.dirDeg;
  const ends = o.runways.flat();
  const bestOff = Math.min(...ends.map((e) => angleDiff(dir, e.hdg)));
  const idents = [...new Set(ends.filter((e) => angleDiff(dir, e.hdg) <= bestOff + 5).map((e) => e.ident))].sort();
  return { ident: idents.join('/'), basis: 'wind' };
}
