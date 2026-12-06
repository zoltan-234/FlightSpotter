import { AIRPORTS, type Airport } from './airports';
import { parseWorldAirports } from './worldAirportsParse';

// Generált adat: tools/build-airports.py (OurAirports), kb. 71 000 reptér.
const RAW: unknown = require('../../assets/data/airports.json');

/** A világ repterei, a magyar felülírásokkal. */
export const WORLD_AIRPORTS: Airport[] = parseWorldAirports(RAW, AIRPORTS);

const BY_ICAO = new Map(WORLD_AIRPORTS.map((a) => [a.icao.toUpperCase(), a]));

/** Bármelyik reptér kód szerint (a magyar felülírás nyer). */
export function findAnyAirport(icao: string): Airport | undefined {
  return BY_ICAO.get(icao.toUpperCase());
}

// Ha egy IATA-kód több reptérnél is szerepel, a nagyobb (menetrendes) nyer.
const RANK = { large: 0, medium: 1, small: 2, heliport: 3 } as const;
const BY_IATA = new Map<string, Airport>();
for (const a of WORLD_AIRPORTS) {
  if (!a.iata) continue;
  const k = a.iata.toUpperCase();
  const prev = BY_IATA.get(k);
  if (!prev || RANK[a.kind ?? 'small'] < RANK[prev.kind ?? 'small']) BY_IATA.set(k, a);
}

/** Reptér IATA-kód szerint. */
export function findAirportByIata(iata: string): Airport | undefined {
  return iata ? BY_IATA.get(iata.toUpperCase()) : undefined;
}
