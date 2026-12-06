import { createCachedJson } from '../data/cachedFetch';

export type MetarReport = { raw: string; obsMs: number };

/** Rövidebb a 10 perces frissítési ütemnél, hogy a késve érkezett válasz se vigye át a következő ütemet a gyorsítótárból. */
const TTL_MS = 9 * 60_000;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;

/** aviationweather.gov METAR-válasz → a reptér nyers jelentése és időpontja. Megbízhatatlan bemenet. */
export function parseMetarResponse(json: unknown, icao: string): MetarReport | null {
  if (!Array.isArray(json)) return null;
  const m = json.find((x) => isObj(x) && x.icaoId === icao);
  if (!isObj(m)) return null;
  const raw = typeof m.rawOb === 'string' ? m.rawOb.trim() : '';
  const obs = typeof m.obsTime === 'number' && Number.isFinite(m.obsTime) ? m.obsTime : undefined;
  return raw && obs !== undefined ? { raw, obsMs: obs * 1000 } : null;
}

/** METAR reptérenként: 10 perces gyorsítótár, időkorlát; a hiba „error”, és nem tárolódik el. */
export function createMetarClient(deps: { fetchFn: (url: string, init?: RequestInit) => Promise<Response>; nowMs?: () => number }) {
  const clients = new Map<string, ReturnType<typeof createCachedJson<MetarReport>>>();
  const clientOf = (icao: string) => {
    let c = clients.get(icao);
    if (!c) {
      c = createCachedJson<MetarReport>({
        fetchFn: deps.fetchFn,
        parse: (j) => parseMetarResponse(j, icao),
        ttlMs: TTL_MS,
        timeoutMs: 10_000,
        nowMs: deps.nowMs,
      });
      clients.set(icao, c);
    }
    return c;
  };
  return {
    /** `fresh`: a gyorsítótárat megkerülve (pl. előtérbe hozáskor). */
    async get(icao: string, opts?: { fresh?: boolean }): Promise<MetarReport | null | 'error'> {
      const key = icao.toUpperCase();
      const r = await clientOf(key).getResult(key, `https://aviationweather.gov/api/data/metar?ids=${encodeURIComponent(key)}&format=json`, opts?.fresh);
      return r.ok ? r.value : 'error';
    },
  };
}
