import { isHelicopter } from '../data/aircraftIcon';
import type { Plane } from '../data/types';
import { isMilitary } from '../map/planeColor';
import { airlineCode, airlineName, countryOfHex, manufacturerOf } from './lookups';

/** Kategóriánként egy érték; a kategóriák ÉS kapcsolatban. Az ország csak a katonai szűrővel együtt számít. */
export type Filters = {
  military?: boolean;
  country?: string;
  heli?: boolean;
  airline?: string;
  maker?: string;
  type?: string;
};
export type Facet = { value: string; label: string; count: number };
type Key = 'military' | 'heli' | 'airline' | 'maker' | 'type' | 'country';

const MAX_FACETS = 50;
const isHeli = isHelicopter;

function test(p: Plane, f: Filters, skip?: Key): boolean {
  if (skip !== 'military' && f.military && !isMilitary(p)) return false;
  if (skip !== 'country' && skip !== 'military' && f.military && f.country && countryOfHex(p.hex)?.code !== f.country) {
    return false;
  }
  if (skip !== 'heli' && f.heli && !isHeli(p)) return false;
  if (skip !== 'airline' && f.airline && airlineCode(p) !== f.airline) return false;
  if (skip !== 'maker' && f.maker && manufacturerOf(p) !== f.maker) return false;
  if (skip !== 'type' && f.type && p.type?.toUpperCase() !== f.type) return false;
  return true;
}

/** Illeszkedik-e a gép az összes aktív szűrőre. */
export const matches = (p: Plane, f: Filters): boolean => test(p, f);

export const activeCount = (f: Filters): number =>
  (f.military ? 1 : 0) + (f.heli ? 1 : 0) + (f.airline ? 1 : 0) + (f.maker ? 1 : 0) + (f.type ? 1 : 0);

/** A típus olvasható neve: a leírás, a gyártónév szép alakjával (AIRBUS A-320neo → Airbus A-320neo). */
function typeLabel(p: Plane): string {
  const t = p.type!.toUpperCase();
  const desc = p.desc?.trim();
  if (!desc) return t;
  const maker = manufacturerOf(p);
  const rest = maker && desc.toUpperCase().startsWith(maker.toUpperCase()) ? desc.slice(maker.length).trim() : desc.split(' ').slice(1).join(' ');
  return `${t} · ${[maker, rest].filter(Boolean).join(' ')}`;
}

function count(list: Plane[], keyOf: (p: Plane) => string | undefined, labelOf: (p: Plane, v: string) => string): Facet[] {
  const m = new Map<string, Facet>();
  for (const p of list) {
    const v = keyOf(p);
    if (!v) continue;
    const f = m.get(v);
    if (f) f.count++;
    else m.set(v, { value: v, label: labelOf(p, v), count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)).slice(0, MAX_FACETS);
}

/** A kiválasztott érték akkor is a listában marad (0 darabbal), hogy egyenként levehető legyen. */
function withSelected(items: Facet[], value: string | undefined, label: (v: string) => string): Facet[] {
  if (!value || items.some((x) => x.value === value)) return items;
  return [{ value, label: label(value), count: 0 }, ...items];
}

export function facets(planes: Iterable<Plane>, f: Filters) {
  const raw = facetsRaw(planes, f);
  return {
    ...raw,
    airline: withSelected(raw.airline, f.airline, airlineName),
    maker: withSelected(raw.maker, f.maker, (v) => v),
    type: withSelected(raw.type, f.type, (v) => v),
    country: withSelected(raw.country, f.country, countryNameOf),
  };
}

function facetsRaw(planes: Iterable<Plane>, f: Filters) {
  const list = [...planes];
  const without = (k: Key) => list.filter((p) => test(p, f, k));
  return {
    military: without('military').filter(isMilitary).length,
    heli: without('heli').filter(isHeli).length,
    // A katonai hívójelek előtagja (pl. HUF376) nem légitársaság.
    airline: count(without('airline'), (p) => (isMilitary(p) ? undefined : airlineCode(p)), (_p, v) => airlineName(v)),
    maker: count(without('maker'), manufacturerOf, (_p, v) => v),
    type: count(without('type'), (p) => p.type?.toUpperCase(), (p) => typeLabel(p)),
    country: count(
      without('country').filter(isMilitary),
      (p) => countryOfHex(p.hex)?.code,
      (p) => countryOfHex(p.hex)?.name ?? '',
    ),
  };
}

/** Az aktív szűrők rövid leírása a címkéhez (pl. „Katonai: Magyarország · Wizz Air · A321”). */
export function describeFilters(f: Filters, countryName?: (code: string) => string): string {
  const parts: string[] = [];
  if (f.military) {
    const c = f.country ? (countryName?.(f.country) ?? countryNameOf(f.country)) : undefined;
    parts.push(c ? `Katonai: ${c}` : 'Katonai');
  }
  if (f.heli) parts.push('Helikopter');
  if (f.airline) parts.push(airlineName(f.airline));
  if (f.maker) parts.push(f.maker);
  if (f.type) parts.push(f.type);
  return parts.join(' · ');
}

const NAMES: Record<string, string> = {};
/** Országnév a kódból (a hex-táblából). */
function countryNameOf(code: string): string {
  if (!NAMES[code]) {
    const raw: unknown = require('../../assets/data/icao-ranges.json');
    if (Array.isArray(raw)) for (const r of raw) if (Array.isArray(r) && typeof r[2] === 'string') NAMES[r[2]] ??= String(r[3]);
  }
  return NAMES[code] ?? code;
}
