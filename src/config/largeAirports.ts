import { distanceKm, type LatLon } from '../airport/geo';
import { WORLD_AIRPORTS } from './worldAirports';

let LARGE: LatLon[] | undefined;

/** A nagy repterek (a térkép torony-ikonjai) a pont körüli `km` sugáron belül. */
export function largeAirportsNear(center: LatLon, km: number): LatLon[] {
  LARGE ??= WORLD_AIRPORTS.filter((a) => a.kind === 'large').map((a) => ({ lat: a.lat, lon: a.lon }));
  // Gyors előszűrés fokban, utána a pontos távolság.
  const dLat = km / 110;
  return LARGE.filter((a) => Math.abs(a.lat - center.lat) <= dLat && distanceKm(a, center) <= km);
}
