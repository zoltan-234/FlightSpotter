import type { ProviderPacer } from '../data/fetcher';
import { parseAircraftResponse } from '../data/parse';
import type { Plane } from '../data/types';

const norm = (s?: string) => s?.replace(/[\s-]/g, '').toUpperCase() ?? '';
const MAX_LOCAL = 30;

/**
 * Keresés a betöltött gépek között: hívójel, lajstrom (kötőjel nélkül is), hex, típuskód és leírás.
 * Sorrend: pontos egyezés, az elejére illő, a többi. Legalább két karakter kell.
 */
export function searchLoaded(planes: Iterable<Plane>, query: string): Plane[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const rank = (p: Plane): number => {
    const keys = [norm(p.callsign), norm(p.reg), p.hex.toUpperCase(), norm(p.type)];
    if (keys.some((k) => k === q)) return 0;
    if (keys.some((k) => k.startsWith(q))) return 1;
    if (keys.some((k) => k.includes(q)) || norm(p.desc).includes(q)) return 2;
    return -1;
  };
  const hits: { p: Plane; r: number }[] = [];
  for (const p of planes) {
    const r = rank(p);
    if (r >= 0) hits.push({ p, r });
  }
  return hits
    .sort((a, b) => a.r - b.r || norm(a.p.callsign).localeCompare(norm(b.p.callsign)))
    .slice(0, MAX_LOCAL)
    .map((h) => h.p);
}

export type WorldHit = { hex: string; lat: number; lon: number; label: string };
type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;
const LOL = 'https://api.adsb.lol/v2';
/** Tartalék (a telefon hálózatáról az adsb.lol néha nem válaszol); típusra nem tud keresni. */
const FI = 'https://opendata.adsb.fi/api/v2';
/** ICAO-típuskód alakú (pl. A388, B77W, E190): 3–4 karakter, betűvel kezdődik, van benne számjegy. */
const TYPE_CODE = /^(?=.*\d)[A-Z][A-Z0-9]{2,3}$/;

/** Egy lekérés: találatok, vagy null, ha a szolgáltatás nem válaszolt (hiba, időtúllépés, rossz státusz). */
async function fetchList(url: string, fetchFn: FetchFn, timeoutMs: number, pacer?: ProviderPacer): Promise<WorldHit[] | null> {
  await pacer?.wait(url.startsWith(FI) ? 'adsb.fi' : 'adsb.lol');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetchFn(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) return null;
    return parseAircraftResponse(await r.json()).map((p) => ({
      hex: p.hex,
      lat: p.lat,
      lon: p.lon,
      label: [p.callsign ?? p.reg ?? p.hex.toUpperCase(), p.type].filter(Boolean).join(' · '),
    }));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Keresés az egész világon (kulcs nélkül): típuskódra az összes ilyen gép (adsb.lol), egyébként hex, lajstrom,
 * majd hívójel szerint az első, ami talál – előbb az adsb.lol-on, ha az nem válaszol, az adsb.fi-n.
 * Üres lista: nincs találat; null: egyik szolgáltatás sem válaszolt.
 */
export async function searchWorld(
  query: string,
  deps: { fetchFn: FetchFn; timeoutMs?: number; pacer?: ProviderPacer },
): Promise<WorldHit[] | null> {
  const q = query.trim().toUpperCase();
  const t = deps.timeoutMs ?? 10_000;
  if (q.length < 2) return [];
  // Ha az adsb.lol egyszer nem válaszolt, a keresés hátralévő részében már csak a tartalékot kérdezzük.
  let lolDown = false;
  let anyAnswer = false;
  const ask = async (primary: string | null, fallback: string | null): Promise<WorldHit[] | null> => {
    let hits: WorldHit[] | null = null;
    if (primary && !lolDown) {
      hits = await fetchList(primary, deps.fetchFn, t, deps.pacer);
      if (hits === null) lolDown = true;
    }
    if (hits === null && fallback) hits = await fetchList(fallback, deps.fetchFn, t, deps.pacer);
    if (hits !== null) anyAnswer = true;
    return hits;
  };
  // Típuskód-alakú keresés: előbb típusként; ha így nincs találat (pl. BAW1, R906), hívójelként is.
  if (TYPE_CODE.test(q)) {
    const hits = await ask(`${LOL}/type/${encodeURIComponent(q)}`, null);
    if (hits && hits.length > 0) return hits;
  }
  const cs = encodeURIComponent(q.replace(/\s+/g, ''));
  const isHex = /^[0-9A-F]{6}$/.test(q);
  const tries: [string, string][] = [
    ...(isHex ? ([[`${LOL}/hex/${q.toLowerCase()}`, `${FI}/hex/${q.toLowerCase()}`]] as [string, string][]) : []),
    [`${LOL}/reg/${encodeURIComponent(q)}`, `${FI}/registration/${encodeURIComponent(q)}`],
    [`${LOL}/callsign/${cs}`, `${FI}/callsign/${cs}`],
  ];
  for (const [primary, fallback] of tries) {
    const hits = await ask(primary, fallback);
    if (hits && hits.length > 0) return hits;
  }
  return anyAnswer ? [] : null;
}
