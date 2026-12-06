import { createCachedJson } from '../data/cachedFetch';

/** Egy időjárás-hely: név, részlet (megye, ország) és koordináta. */
export type Place = { name: string; detail: string; lat: number; lon: number };

export const PLACES_KEY = 'weather.places';
export const RAIN_LAYER_KEY = 'weather.rainLayer';
const MAX_PLACES = 8;
/** Ennyi fokon belül (kb. 500 m) két hely ugyanannak számít. */
const SAME_DEG = 0.005;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const coord = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function searchUrl(q: string): string {
  return `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=8&language=hu&format=json`;
}

/** Open-Meteo geocoding-válasz → helyek. Ami név vagy koordináta nélküli, kimarad. */
export function parseGeocoding(json: unknown): Place[] {
  if (!isObj(json) || !Array.isArray(json.results)) return [];
  const out: Place[] = [];
  for (const r of json.results) {
    if (!isObj(r)) continue;
    const name = text(r.name);
    if (!name || !coord(r.latitude, 90) || !coord(r.longitude, 180)) continue;
    const detail = [text(r.admin1), text(r.country)].filter(Boolean).join(', ');
    out.push({ name, detail, lat: r.latitude, lon: r.longitude });
  }
  return out;
}

/** Helykeresés: 2 karakter alatt nem kér; gyorsítótár a keresett szövegre; 10 s időkorlát. */
export function createPlaceSearch(deps: { fetchFn: (url: string, init?: RequestInit) => Promise<Response> }) {
  const cached = createCachedJson<Place[]>({ fetchFn: deps.fetchFn, parse: parseGeocoding, timeoutMs: 10_000, ttlMs: 60 * 60_000 });
  return {
    async search(q: string): Promise<Place[] | 'error'> {
      const t = q.trim();
      if (t.length < 2) return [];
      const r = await cached.getResult(t.toLowerCase(), searchUrl(t));
      return r.ok ? (r.value ?? []) : 'error';
    },
  };
}

export const samePlace = (a: Place, b: Place) => Math.abs(a.lat - b.lat) < SAME_DEG && Math.abs(a.lon - b.lon) < SAME_DEG;

/** A tárolt mentett helyek; a tárolt érték megbízhatatlan. */
export function parsePlaces(v: unknown): Place[] {
  if (!Array.isArray(v)) return [];
  const out: Place[] = [];
  for (const x of v) {
    if (!isObj(x) || !text(x.name) || !coord(x.lat, 90) || !coord(x.lon, 180)) continue;
    out.push({ name: text(x.name), detail: text(x.detail), lat: x.lat, lon: x.lon });
    if (out.length >= MAX_PLACES) break;
  }
  return out;
}

export function addPlace(list: Place[], p: Place): Place[] {
  if (list.some((x) => samePlace(x, p))) return list;
  return [p, ...list].slice(0, MAX_PLACES);
}

export const removePlace = (list: Place[], p: Place): Place[] => list.filter((x) => !samePlace(x, p));

export const parseRainLayer = (v: unknown): boolean => v === true;
