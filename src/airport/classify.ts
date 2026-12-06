import type { Airport } from '../config/airports';
import type { Route } from '../data/route';
import type { Plane } from '../data/types';
import { angleDiff, bearingDeg, distanceKm } from './geo';
import { isRoutePlausible } from './routeCheck';

export type Role = 'arr' | 'dep';
export type Classified = { role: Role; source: 'db' | 'est'; distanceKm: number } | null;

const DEFAULT_RADIUS_KM = 200;
/**
 * Csak nagy reptereknél becslünk magasságból és irányból (a világtábla „large” típusa, és a beépített LHBP);
 * kis reptereknél a becslés szinte mindig téves (pl. egy Budapestről felszálló gépet Szegedről indulónak venne).
 */
export const ESTIMATE_AIRPORTS = new Set(['LHBP']);
export const canEstimate = (a: Airport) => a.kind === 'large' || ESTIMATE_AIRPORTS.has(a.icao);
const VRATE_FPM = 100;
const NEAR_KM = 35;
const ARR_MAX_FT = 15_000;
const DEP_MAX_FT = 10_000;
const TOWARDS_DEG = 60;
const AWAY_DEG = 120;

/**
 * Érkező vagy induló az adott reptérhez? Útvonal-adatbázis szerint bárhol;
 * enélkül becslés a hatótávon belül (TECHNIKAI_LEIRAS 1.6, a hatótávra kiterjesztve).
 */
export function classifyForAirport(
  p: Plane,
  airport: Airport,
  route: Route | null | undefined,
  _nowMs: number,
  radiusKm: number = DEFAULT_RADIUS_KM,
): Classified {
  const dist = distanceKm(p, airport);
  // A gép mozgásával ellentmondó adatbázis-útvonal (más járat ugyanazzal a hívójellel) nem számít.
  if (route && !isRoutePlausible(p, route)) route = undefined;
  if (route?.destination?.icao === airport.icao) return { role: 'arr', source: 'db', distanceKm: dist };
  if (route?.origin?.icao === airport.icao) return { role: 'dep', source: 'db', distanceKm: dist };
  // Ha az adatbázis szerint a gép két másik reptér között repül, a becslés nem írja felül.
  if (route?.origin?.icao || route?.destination?.icao) return null;

  if (!canEstimate(airport) || p.onGround || dist > radiusKm) return null;
  const v = p.vrateFpm;
  if (v === undefined || p.track === undefined || !Number.isFinite(v)) return null;
  const diff = angleDiff(p.track, bearingDeg(p, airport));
  const alt = p.altFt ?? Number.POSITIVE_INFINITY;

  if (v < -VRATE_FPM && diff <= TOWARDS_DEG && (alt < ARR_MAX_FT || dist <= NEAR_KM)) {
    return { role: 'arr', source: 'est', distanceKm: dist };
  }
  if (v > VRATE_FPM && diff >= AWAY_DEG && (dist <= NEAR_KM || alt < DEP_MAX_FT)) {
    return { role: 'dep', source: 'est', distanceKm: dist };
  }
  return null;
}
