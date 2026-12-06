import { distanceKm, type LatLon } from '../airport/geo';

/**
 * A reptér-ikonra koppintáskor ki nyer: a reptér, vagy egy mellette álló földi gép? Az, amelyik közelebb van
 * az ujjhoz – de gép csak akkor, ha legfeljebb `maxM` méterre van a koppintástól (kb. fél ikonnyira).
 */
export function pickAtAirportTap(
  tap: LatLon,
  airport: LatLon,
  groundPlanes: (LatLon & { hex: string })[],
  maxM: number,
): { kind: 'airport' } | { kind: 'plane'; hex: string } {
  const toAirport = distanceKm(tap, airport) * 1000;
  let best: { hex: string; m: number } | undefined;
  for (const p of groundPlanes) {
    const m = distanceKm(tap, p) * 1000;
    if (m <= maxM && m < toAirport && (!best || m < best.m)) best = { hex: p.hex, m };
  }
  return best ? { kind: 'plane', hex: best.hex } : { kind: 'airport' };
}
