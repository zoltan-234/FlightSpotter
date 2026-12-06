import { posAt } from '../data/deadReckoning';
import type { Plane } from '../data/types';

/** A kiválasztott gép kiemelése, megtett útja és a célig hátralévő út. */
export function buildRouteFeatures(
  p: Plane,
  nowMs: number,
  dest?: { lat: number; lon: number },
  /** trail: a megtett út; halo: a kiemelő kör (3D-ben nincs, ott a lebegő gép a kiemelés). */
  opts?: { trail?: boolean; halo?: boolean },
): GeoJSON.FeatureCollection {
  const now = posAt(p, nowMs);
  const here: [number, number] = [now.lon, now.lat];
  const features: GeoJSON.Feature[] = [];
  if (opts?.halo !== false) features.push({ type: 'Feature', properties: { kind: 'halo' }, geometry: { type: 'Point', coordinates: here } });
  if (opts?.trail !== false && p.trail.length > 0) {
    features.push({
      type: 'Feature',
      properties: { kind: 'trail' },
      geometry: { type: 'LineString', coordinates: [...p.trail, here] },
    });
  }
  if (dest) {
    features.push({
      type: 'Feature',
      properties: { kind: 'remaining' },
      geometry: { type: 'LineString', coordinates: [here, [dest.lon, dest.lat]] },
    });
  }
  return { type: 'FeatureCollection', features };
}
