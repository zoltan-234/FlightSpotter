import { parseFids, type Flight } from './fids';
import { canAutoFetch, createQuotaStore, parseQuota, type KV, type Quota } from './quota';

export const SCHEDULE_TTL_MS = 60 * 60_000;
const HOST = 'aerodatabox.p.rapidapi.com';
const QUERY =
  'offsetMinutes=-120&durationMinutes=360&withLeg=true&direction=Both&withCancelled=true&withCodeshared=false&withCargo=true&withPrivate=false&withLocation=false';

export type ScheduleResult =
  | { kind: 'ok'; flights: Flight[]; fetchedAtMs: number }
  | { kind: 'none'; reason: 'nokey' | 'quota' | 'badkey' | 'error' };

type Cached = { fetchedAtMs: number; flights: Flight[] };
const cacheKey = (icao: string) => `schedule.fids.${icao}`;
/** A telefonon tárolt menetrendek repterei, a legutóbbi elöl; a régebbiek törlődnek (a tárhely véges). */
const INDEX_KEY = 'schedule.fids.index';
const KEEP_AIRPORTS = 5;
/** A tárolt menetrend formátumának verziója: ha a `Flight` alakja változik, emeld, és a régi bejegyzés újratöltődik. */
const CACHE_VERSION = 1;

/**
 * Reptéri menetrend az AeroDataBoxból: 60 perces gyorsítótár (a telefonon is),
 * keretvédő, és a hibák nem kerülnek gyorsítótárba.
 */
export function createScheduleClient(deps: {
  fetchFn: (url: string, init?: RequestInit) => Promise<Response>;
  apiKey: string | undefined;
  kv: KV;
  nowMs?: () => number;
  timeoutMs?: number;
}) {
  const now = deps.nowMs ?? Date.now;
  const timeoutMs = deps.timeoutMs ?? 10_000;
  const apiKey = deps.apiKey?.trim() || undefined;
  const quotaStore = createQuotaStore(deps.kv);
  const memory = new Map<string, Cached>();
  const inFlight = new Map<string, Promise<ScheduleResult>>();
  let badKey = false;

  async function readCache(icao: string): Promise<Cached | undefined> {
    const hit = memory.get(icao);
    if (hit) return hit;
    try {
      const raw = await deps.kv.getItem(cacheKey(icao));
      if (!raw) return undefined;
      const v = JSON.parse(raw) as Cached & { v?: unknown };
      if (v?.v !== CACHE_VERSION || typeof v.fetchedAtMs !== 'number' || !Array.isArray(v.flights)) return undefined;
      const c = { fetchedAtMs: v.fetchedAtMs, flights: v.flights };
      memory.set(icao, c);
      return c;
    } catch {
      return undefined;
    }
  }

  async function writeCache(icao: string, c: Cached) {
    memory.set(icao, c);
    try {
      await deps.kv.setItem(cacheKey(icao), JSON.stringify({ v: CACHE_VERSION, ...c }));
      await rememberAirport(icao);
    } catch {
      // csak memóriában marad
    }
  }

  async function rememberAirport(icao: string) {
    let list: string[] = [];
    try {
      const v: unknown = JSON.parse((await deps.kv.getItem(INDEX_KEY)) ?? '[]');
      if (Array.isArray(v)) list = v.filter((x): x is string => typeof x === 'string');
    } catch {
      // sérült lista: újrakezdjük
    }
    list = [icao, ...list.filter((x) => x !== icao)];
    for (const old of list.slice(KEEP_AIRPORTS)) {
      memory.delete(old);
      await deps.kv.removeItem?.(cacheKey(old));
    }
    await deps.kv.setItem(INDEX_KEY, JSON.stringify(list.slice(0, KEEP_AIRPORTS)));
  }

  async function load(icao: string): Promise<ScheduleResult> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await deps.fetchFn(`https://${HOST}/flights/airports/icao/${encodeURIComponent(icao)}?${QUERY}`, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json', 'x-rapidapi-key': apiKey!, 'x-rapidapi-host': HOST },
      });
      const t = now();
      if (res.status === 401 || res.status === 403) {
        badKey = true;
        return { kind: 'none', reason: 'badkey' };
      }
      if (res.status === 429) {
        const prev = await quotaStore.load();
        const resetHdr = res.headers.get('x-ratelimit-api-units-reset');
        const resetSec = resetHdr !== null && /^\s*\d+\s*$/.test(resetHdr) ? Number(resetHdr) : undefined;
        const limit = Number(res.headers.get('x-ratelimit-api-units-limit')) || prev?.limit || 0;
        // Ha a fejléc szerint van még egység, ez csak a másodperces korlát: nem a havi keret fogyott el.
        const left = parseQuota(res.headers, t);
        if (left && left.remaining > 0) {
          await quotaStore.save(left);
          return { kind: 'none', reason: 'error' };
        }
        await quotaStore.save({
          limit,
          remaining: 0,
          resetAtMs: resetSec !== undefined ? t + resetSec * 1000 : (prev?.resetAtMs ?? t),
          updatedAtMs: t,
        });
        return { kind: 'none', reason: 'quota' };
      }
      if (!res.ok) return { kind: 'none', reason: 'error' };
      const q = parseQuota(res.headers, t);
      if (q) await quotaStore.save(q);
      let flights: Flight[] = [];
      if (res.status !== 204) {
        const json: unknown = await res.json();
        // Váratlan alakú válasz ne kerüljön 60 percre „üres menetrendként” a gyorsítótárba.
        const j = json as { arrivals?: unknown; departures?: unknown } | null;
        if (!j || (!Array.isArray(j.arrivals) && !Array.isArray(j.departures))) return { kind: 'none', reason: 'error' };
        flights = parseFids(json);
      }
      const c = { fetchedAtMs: t, flights };
      await writeCache(icao, c);
      return { kind: 'ok', ...c };
    } catch {
      return { kind: 'none', reason: 'error' };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async get(icao: string, opts?: { force?: boolean }): Promise<ScheduleResult> {
      if (!apiKey) return { kind: 'none', reason: 'nokey' };
      const key = icao.toUpperCase();
      if (!opts?.force) {
        const c = await readCache(key);
        if (c && now() - c.fetchedAtMs < SCHEDULE_TTL_MS) return { kind: 'ok', ...c };
        if (badKey) return { kind: 'none', reason: 'badkey' };
        if (!canAutoFetch(await quotaStore.load(), now())) return { kind: 'none', reason: 'quota' };
      } else {
        // Kézi frissítés is csak akkor, ha a keret nem fogyott el teljesen.
        const q = await quotaStore.load();
        if (q && q.remaining <= 0 && now() < q.resetAtMs) return { kind: 'none', reason: 'quota' };
      }
      const pending = inFlight.get(key);
      if (pending) return pending;
      const p = load(key).finally(() => inFlight.delete(key));
      inFlight.set(key, p);
      return p;
    },
    quota: (): Promise<Quota | null> => quotaStore.load(),
  };
}
