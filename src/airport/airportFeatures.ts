import type { Airport, AirportKind } from '../config/airports';

export type AirportFeatureProps = { icao: string; kind: AirportKind; label: string };

const kindOf = (a: Airport): AirportKind => a.kind ?? (a.size === 'large' ? 'large' : 'small');

/** Az összes reptér pontként; felirat (ICAO) csak a nagy és a közepes repterekhez. */
export function buildAirportFeatures(airports: Airport[]): GeoJSON.FeatureCollection<GeoJSON.Point, AirportFeatureProps> {
  return {
    type: 'FeatureCollection',
    features: airports.map((a) => {
      const kind = kindOf(a);
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
        properties: { icao: a.icao, kind, label: kind === 'large' || kind === 'medium' ? a.icao : '' },
      };
    }),
  };
}

/** A kiválasztott reptér külön forrásban, hogy kiválasztáskor ne épüljön újra az összes pont. */
export function buildSelectedFeature(a: Airport | null): GeoJSON.FeatureCollection<GeoJSON.Point, { icao: string }> {
  return {
    type: 'FeatureCollection',
    features: a ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [a.lon, a.lat] }, properties: { icao: a.icao } }] : [],
  };
}
