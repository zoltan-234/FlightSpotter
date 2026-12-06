import { parseAircraftResponse } from './parse';
import type { RawPlane } from './types';

export type Provider = { id: 'adsb.lol' | 'adsb.fi'; url: (lat: number, lon: number, rNm: number) => string };

const c4 = (n: number) => n.toFixed(4);

// Elsődleges az adsb.fi (nincs napi keret, csak 1 kérés/s), tartalék az adsb.lol (napi 500 kérés).
export const PROVIDERS: Provider[] = [
  {
    id: 'adsb.fi',
    url: (lat, lon, r) => `https://opendata.adsb.fi/api/v2/lat/${c4(lat)}/lon/${c4(lon)}/dist/${Math.round(r)}`,
  },
  { id: 'adsb.lol', url: (lat, lon, r) => `https://api.adsb.lol/v2/point/${c4(lat)}/${c4(lon)}/${Math.round(r)}` },
];

export type FetchResult =
  | { ok: true; planes: RawPlane[]; provider: Provider['id']; usedFallback: boolean }
  | { ok: false; skipped: true }
  | { ok: false; skipped: false; error: string };

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

/** Tartalékra váltás után ennyi hívásonként újra az elsődleges forrással kezd. */
const RETRY_PRIMARY_EVERY = 6;
/** 429 után ennyi ideig hagyjuk ki a forrást, ha a válasz nem mondja meg, mikor áll vissza a keret. */
const DEFAULT_BLOCK_MS = 5 * 60_000;
const MAX_BLOCK_MS = 24 * 60 * 60_000;

class RateLimited extends Error {
  constructor(readonly blockMs: number) {
    super('HTTP 429');
  }
}

/** A keret visszaállásáig hátralévő idő a megbízhatatlan fejlécekből (másodperc vagy Unix-idő). */
function blockMsFrom(res: Response, nowMs: number): number {
  const raw = res.headers?.get?.('x-ratelimit-reset') ?? res.headers?.get?.('retry-after');
  const n = Number(raw);
  if (raw == null || raw === '' || !Number.isFinite(n) || n <= 0) return DEFAULT_BLOCK_MS;
  const ms = n > 1e9 ? n * 1000 - nowMs : n * 1000; // nagy szám: Unix-időbélyeg
  return ms > 0 ? Math.min(ms, MAX_BLOCK_MS) : DEFAULT_BLOCK_MS;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Forrásonkénti közös állapot több letöltő között: a 429 utáni tiltás, és hogy egy forrásra
 * két kérés között legalább minGapMs teljen el (az adsb.fi 1 kérés/s-ot enged).
 */
export function createProviderPacer(opts: { minGapMs: number; now?: () => number }) {
  const now = opts.now ?? Date.now;
  const nextSlot = PROVIDERS.map(() => 0);
  return {
    blockedUntil: PROVIDERS.map(() => 0),
    /** Lefoglalja a forrás következő szabad időpontját; ennyi ms-ot kell várni az indulásig. */
    reserve(idx: number): number {
      const t = now();
      const at = Math.max(t, nextSlot[idx]);
      nextSlot[idx] = at + opts.minGapMs;
      return at - t;
    },
    /** Kivárja a forrás következő szabad időpontját (a kereséshez, amely a letöltőn kívül kérdezi a forrást). */
    async wait(id: Provider['id']): Promise<void> {
      const ms = this.reserve(PROVIDERS.findIndex((p) => p.id === id));
      if (ms > 0) await sleep(ms);
    },
  };
}
export type ProviderPacer = ReturnType<typeof createProviderPacer>;

export function createPlaneFetcher(deps: { fetchFn: FetchFn; timeoutMs?: number; now?: () => number; pacer?: ProviderPacer }) {
  const timeoutMs = deps.timeoutMs ?? 12_000;
  const now = deps.now ?? Date.now;
  const pacer = deps.pacer ?? createProviderPacer({ minGapMs: 0, now });
  const blockedUntil = pacer.blockedUntil; // 429 után eddig nem kérjük az adott forrást
  let preferred = 0; // a sikeres forrás marad elsődleges
  let fallbackCalls = 0; // tartalékon töltött hívások; időnként újra az elsődlegessel próbál
  let inFlight = false;

  async function tryProvider(idx: number, lat: number, lon: number, rNm: number): Promise<RawPlane[]> {
    const p = PROVIDERS[idx];
    const wait = pacer.reserve(idx);
    if (wait > 0) await sleep(wait);
    if (now() < blockedUntil[idx]) throw new Error('Elfogyott a lekérési keret'); // várakozás közben tiltották
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await deps.fetchFn(p.url(lat, lon, rNm), {
        signal: ctrl.signal,
        headers: { Accept: 'application/json' },
      });
      if (res.status === 429) throw new RateLimited(blockMsFrom(res, now()));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parseAircraftResponse(await res.json());
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchPlanes(lat: number, lon: number, rNm: number): Promise<FetchResult> {
    if (inFlight) return { ok: false, skipped: true };
    inFlight = true;
    try {
      let lastError = 'Elfogyott a lekérési keret';
      let start = preferred;
      if (preferred !== 0 && ++fallbackCalls >= RETRY_PRIMARY_EVERY) {
        fallbackCalls = 0;
        start = 0;
      }
      for (let i = 0; i < PROVIDERS.length; i++) {
        const idx = (start + i) % PROVIDERS.length;
        if (now() < blockedUntil[idx]) continue;
        try {
          const planes = await tryProvider(idx, lat, lon, rNm);
          preferred = idx;
          return { ok: true, planes, provider: PROVIDERS[idx].id, usedFallback: idx !== 0 };
        } catch (e) {
          if (e instanceof RateLimited) blockedUntil[idx] = now() + e.blockMs;
          lastError = e instanceof Error ? e.message : String(e);
        }
      }
      return { ok: false, skipped: false, error: lastError };
    } finally {
      inFlight = false;
    }
  }

  return { fetchPlanes };
}
