import type { ProviderPacer } from './fetcher';
import { parseAircraftResponse } from './parse';

export type PlaneQuery = { hex?: string; reg?: string; callsign?: string };
type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const BASE = 'https://api.adsb.lol/v2';

/**
 * Egy gép helyzete az adsb.lol-ból, a betöltött körzettől függetlenül: hex, lajstrom, majd hívójel szerint.
 * Ha egyik sem ad pozíciós gépet, null.
 */
export async function findPlane(
  q: PlaneQuery,
  deps: { fetchFn: FetchFn; timeoutMs?: number; pacer?: ProviderPacer },
): Promise<{ hex: string; lat: number; lon: number } | null> {
  const urls = [
    q.hex && `${BASE}/hex/${encodeURIComponent(q.hex.trim().toLowerCase())}`,
    q.reg && `${BASE}/reg/${encodeURIComponent(q.reg.trim().toUpperCase())}`,
    q.callsign && `${BASE}/callsign/${encodeURIComponent(q.callsign.replace(/\s+/g, '').toUpperCase())}`,
  ].filter((u): u is string => !!u);

  for (const url of urls) {
    await deps.pacer?.wait('adsb.lol');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), deps.timeoutMs ?? 10_000);
    try {
      const r = await deps.fetchFn(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (!r.ok) continue;
      const p = parseAircraftResponse(await r.json())[0];
      if (p) return { hex: p.hex, lat: p.lat, lon: p.lon };
    } catch {
      // következő azonosító
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}
