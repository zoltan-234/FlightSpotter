import type { Plane } from '../data/types';

/** Légitársasági formájú hívójel: három betű, utána szám (pl. WZZ6GM). */
const AIRLINE_CS = /^([A-Z]{3})\d/;

/** A hívójel első három betűje, ha légitársasági formájú. */
export function airlineCode(p: Plane): string | undefined {
  return p.callsign?.replace(/\s+/g, '').toUpperCase().match(AIRLINE_CS)?.[1];
}

let airlines: Record<string, string> | null = null;
/** Légitársaság neve az ICAO-kódból (OpenFlights, ODbL); ismeretlennél maga a kód. */
export function airlineName(code: string): string {
  if (!airlines) {
    const raw: unknown = require('../../assets/data/airlines.json');
    airlines = typeof raw === 'object' && raw !== null ? (raw as Record<string, string>) : {};
  }
  const n = airlines[code];
  return typeof n === 'string' && n ? n : code;
}

const MAKER_WORDS: Record<string, string> = {
  AIRBUS: 'Airbus',
  BOEING: 'Boeing',
  EMBRAER: 'Embraer',
  ATR: 'ATR',
  BOMBARDIER: 'Bombardier',
  CANADAIR: 'Bombardier',
  'DE HAVILLAND': 'De Havilland',
  DEHAVILLAND: 'De Havilland',
  CESSNA: 'Cessna',
  PIPER: 'Piper',
  DIAMOND: 'Diamond',
  GULFSTREAM: 'Gulfstream',
  DASSAULT: 'Dassault',
  PILATUS: 'Pilatus',
  BEECH: 'Beechcraft',
  BEECHCRAFT: 'Beechcraft',
  LOCKHEED: 'Lockheed',
  EUROCOPTER: 'Airbus Helicopters',
  AGUSTAWESTLAND: 'Leonardo',
  LEONARDO: 'Leonardo',
  SIKORSKY: 'Sikorsky',
  BELL: 'Bell',
  SUKHOI: 'Sukhoi',
  TUPOLEV: 'Tupolev',
  ANTONOV: 'Antonov',
  ILYUSHIN: 'Iljusin',
  MCDONNELL: 'McDonnell Douglas',
  COMAC: 'COMAC',
  SAAB: 'Saab',
  FOKKER: 'Fokker',
};
/** Típuskód → gyártó, ha nincs leírás. */
const TYPE_RULES: [RegExp, string][] = [
  [/^A(3\d\d|2\dN|19N|20N|21N|3\dN|BY|BZ)/, 'Airbus'],
  [/^A3\d\d/, 'Airbus'],
  [/^B(7\d\d|7\dM|3\dM|38M|39M|37M)/, 'Boeing'],
  [/^E(1\d\d|2\d\d|\d{2}[A-Z]?)$/, 'Embraer'],
  [/^AT[4-7]\d/, 'ATR'],
  [/^CRJ/, 'Bombardier'],
  [/^BCS/, 'Airbus'],
  [/^DH8/, 'De Havilland'],
];

const cap = (w: string) => w.charAt(0) + w.slice(1).toLowerCase();

/** Gyártó a leírás első szavából (AIRBUS A-320neo → Airbus); ha nincs leírás, a típuskódból. */
/** Egyszer felépítve (a gyártó-szűrő rajzoláskor gépenként hívja, másodpercenként sokszor). */
const MAKERS = Object.entries(MAKER_WORDS);

export function manufacturerOf(p: Plane): string | undefined {
  const desc = p.desc?.trim().toUpperCase();
  if (desc) {
    for (const [w, name] of MAKERS) if (desc.startsWith(w)) return name;
    const first = desc.split(/[\s-]/)[0];
    if (first && /^[A-Z]{3,}$/.test(first)) return cap(first);
  }
  const type = p.type?.toUpperCase();
  if (!type) return undefined;
  return TYPE_RULES.find(([re]) => re.test(type))?.[1];
}

type Range = [number, number, string, string];
let ranges: Range[] | null = null;
const cache = new Map<string, { code: string; name: string } | null>();

/** A gép hex-kódjához tartozó ország (ICAO címblokkok); beágyazott blokkoknál a szűkebb nyer. */
export function countryOfHex(hex: string): { code: string; name: string } | undefined {
  const h = hex.toLowerCase();
  if (cache.has(h)) return cache.get(h) ?? undefined;
  if (!ranges) {
    const raw: unknown = require('../../assets/data/icao-ranges.json');
    ranges = Array.isArray(raw)
      ? (raw.filter((r) => Array.isArray(r) && typeof r[0] === 'number' && typeof r[1] === 'number') as Range[])
      : [];
  }
  let best: Range | undefined;
  if (/^[0-9a-f]{6}$/.test(h)) {
    const n = parseInt(h, 16);
    for (const r of ranges) {
      if (r[0] > n) break;
      if (n <= r[1] && (!best || r[1] - r[0] < best[1] - best[0])) best = r;
    }
  }
  const out = best ? { code: best[2], name: best[3] } : null;
  cache.set(h, out);
  return out ?? undefined;
}
