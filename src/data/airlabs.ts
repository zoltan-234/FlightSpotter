import type { KV } from '../schedule/quota';

/** Egy élő járat az AirLabs-ból: az útvonal két vége. */
export type AirlabsFlight = {
  /** Kisbetűs. */
  hex: string;
  depIcao?: string;
  depIata?: string;
  arrIcao?: string;
  arrIata?: string;
  flightIcao?: string;
  status?: string;
};

export type AirlabsUsage = { month: string; count: number };

export const AIRLABS_TTL_MS = 10 * 60_000;
export const AIRLABS_MONTHLY = 1000;
/** A lekért terület fél oldala legalább ennyi km. */
const MIN_HALF_KM = 150;
const USAGE_KEY = 'airlabs.usage';
/** Ezeknél a hibakódoknál a munkamenetben nincs értelme újra kérni (rossz/lejárt kulcs, elfogyott havi keret). */
const STOP_CODES = /api_key|month_limit|account|subscription/;
const FIELDS = 'hex,flight_icao,dep_icao,dep_iata,arr_icao,arr_iata,status';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);

/** AirLabs `flights` válasz → hex szerinti tábla. Megbízhatatlan bemenet. */
export function parseAirlabsFlights(json: unknown): Map<string, AirlabsFlight> {
  const out = new Map<string, AirlabsFlight>();
  if (!isObj(json) || !Array.isArray(json.response)) return out;
  for (const r of json.response) {
    if (!isObj(r)) continue;
    const hex = str(r.hex)?.toLowerCase();
    if (!hex) continue;
    out.set(hex, {
      hex,
      flightIcao: str(r.flight_icao),
      depIcao: str(r.dep_icao),
      depIata: str(r.dep_iata),
      arrIcao: str(r.arr_icao),
      arrIata: str(r.arr_iata),
      status: str(r.status),
    });
  }
  return out;
}

const monthOf = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Az app saját AirLabs-lekéréseinek száma az aktuális naptári hónapban (helyi idő). */
export function createAirlabsUsageStore(kv: KV, nowMs: () => number = Date.now) {
  const load = async (): Promise<AirlabsUsage> => {
    const month = monthOf(nowMs());
    try {
      const raw = await kv.getItem(USAGE_KEY);
      const v: unknown = raw ? JSON.parse(raw) : null;
      if (isObj(v) && v.month === month && typeof v.count === 'number' && Number.isFinite(v.count)) {
        return { month, count: v.count };
      }
    } catch {
      // hibás tárolt érték: nulláról indul
    }
    return { month, count: 0 };
  };
  // Egymás utáni növelések sorban, hogy ne vesszen el egy sem.
  let chain: Promise<AirlabsUsage> = Promise.resolve({ month: '', count: 0 });
  const increment = (): Promise<AirlabsUsage> => {
    chain = chain.then(async () => {
      const u = await load();
      const next = { month: u.month, count: u.count + 1 };
      try {
        await kv.setItem(USAGE_KEY, JSON.stringify(next));
      } catch {
        // a mentés hiánya csak a számlálót érinti
      }
      return next;
    });
    return chain;
  };
  /** Kulcscserénél: az új kulcs nulláról számol. */
  const reset = (): Promise<void> => {
    const done = chain.then(async () => {
      try {
        await kv.setItem(USAGE_KEY, JSON.stringify({ month: monthOf(nowMs()), count: 0 }));
      } catch {
        // a mentés hiánya csak a számlálót érinti
      }
      return { month: monthOf(nowMs()), count: 0 };
    });
    chain = done;
    return done.then(() => undefined);
  };
  return { load, increment, reset };
}

type Box = { s: number; w: number; n: number; e: number };
type Entry = { box: Box; atMs: number; byHex: Map<string, AirlabsFlight> };
const inBox = (b: Box, lat: number, lon: number) => lat >= b.s && lat <= b.n && lon >= b.w && lon <= b.e;

/**
 * AirLabs útvonalak hex szerint. Egy kérés a gép körüli területre, az eredmény 10 percig él;
 * ami a friss területen belül nincs benne, azt az AirLabs nem ismeri (nem kérünk újra).
 */
export function createAirlabsClient(deps: {
  fetchFn: (url: string, init?: RequestInit) => Promise<Response>;
  apiKey: string | undefined;
  usage: { increment(): Promise<AirlabsUsage> };
  nowMs?: () => number;
  timeoutMs?: number;
}) {
  const now = deps.nowMs ?? Date.now;
  const timeoutMs = deps.timeoutMs ?? 10_000;
  const key = deps.apiKey?.trim();
  let entries: Entry[] = [];
  let disabled = false;
  let inFlight: Promise<Entry | null> | null = null;

  async function fetchBox(box: Box): Promise<Entry | null> {
    const bbox = [box.s, box.w, box.n, box.e].map((x) => x.toFixed(4)).join(',');
    const url = `https://airlabs.co/api/v9/flights?api_key=${encodeURIComponent(key!)}&bbox=${bbox}&_fields=${FIELDS}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      void deps.usage.increment();
      const r = await deps.fetchFn(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (r.status === 401 || r.status === 403) {
        disabled = true;
        return null;
      }
      if (!r.ok) return null;
      const json: unknown = await r.json();
      // Az AirLabs a hibát 200-as válaszban, „error” mezőben küldi. Kulcs- vagy havi kerethibánál
      // a munkamenetben leállunk; más (átmeneti) hibánál csak ez a kérés marad eredmény nélkül.
      if (isObj(json) && json.error !== undefined) {
        const code = isObj(json.error) ? str(json.error.code) : undefined;
        if (code && STOP_CODES.test(code)) disabled = true;
        return null;
      }
      const entry = { box, atMs: now(), byHex: parseAirlabsFlights(json) };
      entries = [...entries.filter((x) => now() - x.atMs <= AIRLABS_TTL_MS), entry];
      return entry;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function getByHex(hex: string, at: { lat: number; lon: number; viewKm: number }): Promise<AirlabsFlight | null> {
    if (!key || disabled) return null;
    const h = hex.toLowerCase();
    const fresh = entries.filter((x) => now() - x.atMs <= AIRLABS_TTL_MS);
    for (const x of fresh) {
      const f = x.byHex.get(h);
      if (f) return f;
    }
    if (fresh.some((x) => inBox(x.box, at.lat, at.lon))) return null;
    if (!inFlight) {
      // A viewKm a látott sugár: a gép körül legalább ekkora terület.
      const half = Math.max(at.viewKm, MIN_HALF_KM);
      const dLat = half / 111;
      const dLon = half / (111 * Math.cos((at.lat * Math.PI) / 180));
      inFlight = fetchBox({ s: at.lat - dLat, w: at.lon - dLon, n: at.lat + dLat, e: at.lon + dLon }).finally(() => {
        inFlight = null;
      });
    }
    const entry = await inFlight;
    return entry?.byHex.get(h) ?? null;
  }

  return { getByHex };
}
