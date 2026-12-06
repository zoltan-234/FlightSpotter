import { createCachedJson } from '../data/cachedFetch';

export type RadarFrame = { tileUrl: string; timeMs: number };

const MAPS_URL = 'https://api.rainviewer.com/public/weather-maps.json';
/** Rövidebb a 10 perces frissítésnél, hogy a következő ütem már friss listát kapjon. */
const TTL_MS = 9 * 60_000;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * RainViewer `weather-maps.json` → a legfrissebb radar-képkocka csempe-URL-je.
 * 256 px, 2-es (az ingyenes) színséma, simítva, a hó külön színnel. Megbízhatatlan bemenet.
 */
export function parseRadarFrames(json: unknown): RadarFrame | null {
  if (!isObj(json) || typeof json.host !== 'string' || !/^https:\/\/[a-z0-9.-]+$/i.test(json.host)) return null;
  const past = isObj(json.radar) && Array.isArray(json.radar.past) ? json.radar.past : [];
  for (let i = past.length - 1; i >= 0; i--) {
    const f = past[i];
    if (!isObj(f) || typeof f.time !== 'number' || !Number.isFinite(f.time)) continue;
    if (typeof f.path !== 'string' || !/^\/[A-Za-z0-9/_-]+$/.test(f.path)) continue;
    return { tileUrl: `${json.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, timeMs: f.time * 1000 };
  }
  return null;
}

export function weatherComRadarUrl(lat: number, lon: number): string {
  return `https://weather.com/weather/radar/interactive/l/${lat.toFixed(2)},${lon.toFixed(2)}`;
}

/** A legfrissebb képkocka: 9 perces gyorsítótár, 10 s időkorlát; üres lista null, hiba „error”. */
export function createRadarClient(deps: { fetchFn: (url: string, init?: RequestInit) => Promise<Response>; nowMs?: () => number }) {
  const cached = createCachedJson<RadarFrame>({
    fetchFn: deps.fetchFn,
    parse: parseRadarFrames,
    ttlMs: TTL_MS,
    timeoutMs: 10_000,
    nowMs: deps.nowMs,
  });
  return {
    async latest(): Promise<RadarFrame | null | 'error'> {
      const r = await cached.getResult('maps', MAPS_URL);
      return r.ok ? r.value : 'error';
    },
  };
}

export type RadarClient = ReturnType<typeof createRadarClient>;
