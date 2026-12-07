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

/** A térképnek csak a középpont körüli ±R fokos cellák nem-nagy repterei mennek (71 000 pont helyett néhány száz). */
const AROUND_DEG = 3;

export type AirportIndex = { large: Airport[]; cells: Map<string, Airport[]> };
export type AirportCell = { lat: number; lon: number };

const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;
const cellKey = (lat: number, lon: number) => `${lat},${wrapLon(lon)}`;

/** Egész fokos cella (kis mozgásnál nem változik, így a forrás sem épül újra). */
export function airportCell(lat: number, lon: number): AirportCell {
  return { lat: Math.floor(lat), lon: Math.floor(wrapLon(lon)) };
}

/** A nagy repterek külön, a többi fokos cellákba rendezve. */
export function indexAirports(airports: Airport[]): AirportIndex {
  const large: Airport[] = [];
  const cells = new Map<string, Airport[]>();
  for (const a of airports) {
    if (kindOf(a) === 'large') {
      large.push(a);
      continue;
    }
    const c = airportCell(a.lat, a.lon);
    const k = cellKey(c.lat, c.lon);
    const list = cells.get(k);
    if (list) list.push(a);
    else cells.set(k, [a]);
  }
  return { large, cells };
}

/** A nagy repterek, és a cella körüli ±3 fokon belüli kisebbek. */
export function airportsAround(idx: AirportIndex, c: AirportCell): Airport[] {
  const out = [...idx.large];
  for (let dLat = -AROUND_DEG; dLat <= AROUND_DEG; dLat++) {
    for (let dLon = -AROUND_DEG; dLon <= AROUND_DEG; dLon++) {
      const list = idx.cells.get(cellKey(c.lat + dLat, c.lon + dLon));
      if (list) out.push(...list);
    }
  }
  return out;
}
