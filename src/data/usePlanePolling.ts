import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { AppState } from 'react-native';
import { createPlaneFetcher, createProviderPacer, type FetchResult, type ProviderPacer } from './fetcher';
import { mergePlanes } from './merge';
import { queryRadiusNm, shouldRequery } from './radius';
import type { Plane } from './types';

export type FeedStatus =
  | { kind: 'loading' }
  | { kind: 'ok'; provider: 'adsb.lol' | 'adsb.fi'; usedFallback: boolean; lastOkMs: number; count: number }
  | { kind: 'error'; message?: string };

type Fetcher = { fetchPlanes(lat: number, lon: number, rNm: number): Promise<FetchResult> };
type LatLon = { lat: number; lon: number };

const FIRST_DELAY_MS = 200;
const DEBOUNCE_MS = 700;
/** Ha a középpont a sugár ennyi részénél messzebb kerül, új lekérés kell. */
const PAN_FRACTION = 0.25;

function distKm(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * 110.574;
  const dLon = (b.lon - a.lon) * 111.32 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

/** A nézet és a reptér körüli letöltő közös forrásőre: forrásonként legalább 1,1 s a kérések között. */
let sharedPacerInstance: ProviderPacer | undefined;
/** A közös forrásőr; a keresés is ezen át kérdezi a forrásokat, hogy ne lépje túl az ütemet. */
export const sharedPacer = (): ProviderPacer => (sharedPacerInstance ??= createProviderPacer({ minGapMs: 1_100 }));
const pacer = sharedPacer;
let defaultFetcher: Fetcher | undefined;
let defaultFocusFetcher: Fetcher | undefined;
/** A forrás által engedett legnagyobb sugár (kb. 460 km). */
const FOCUS_RADIUS_NM = 250;
/** A reptér körüli lekérés csak minden 3. ciklusban (30 s), hogy ne terhelje túl a forrást. */
const FOCUS_EVERY = 3;

export function usePlanePolling(opts: {
  center: LatLon;
  viewKm: number;
  intervalMs?: number;
  fetcher?: Fetcher;
  /** Reptér mód: minden ciklusban egy második lekérés is ide, FOCUS_RADIUS_NM sugárral. */
  focus?: LatLon;
  focusFetcher?: Fetcher;
}): { planesRef: MutableRefObject<Map<string, Plane>>; status: FeedStatus } {
  const intervalMs = opts.intervalMs ?? 10_000;
  const fetcher = opts.fetcher ?? (defaultFetcher ??= createPlaneFetcher({ fetchFn: fetch, pacer: pacer() }));
  const planesRef = useRef(new Map<string, Plane>());
  const [status, setStatus] = useState<FeedStatus>({ kind: 'loading' });

  const centerRef = useRef(opts.center);
  const radiusRef = useRef(queryRadiusNm(opts.viewKm));
  const fetchedCenterRef = useRef<LatLon | null>(null);
  const activeRef = useRef(true);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const focusFetcherRef = useRef(opts.focusFetcher);
  focusFetcherRef.current = opts.focusFetcher ?? (defaultFocusFetcher ??= createPlaneFetcher({ fetchFn: fetch, pacer: pacer() }));
  const focusRef = useRef(opts.focus);
  focusRef.current = opts.focus;

  // Minden ciklusnak sorszáma van; egy későn érkező régebbi eredmény nem írhatja felül az újabbat.
  const cycleRef = useRef(0);
  const lastViewMerged = useRef(0);
  const lastFocusMerged = useRef(0);
  const lastFocusCycle = useRef(-Infinity);
  const lastFocusKey = useRef<string | null>(null);

  const doFetchRef = useRef(async () => {});
  doFetchRef.current = async () => {
    if (!activeRef.current) return;
    const cycle = ++cycleRef.current;
    const c = centerRef.current;

    // Reptér köré: külön, ritkábban (minden FOCUS_EVERY. ciklusban), a nézet szerintit nem tartja vissza.
    const f = focusRef.current;
    const fKey = f ? `${f.lat},${f.lon}` : null;
    if (fKey !== lastFocusKey.current) {
      lastFocusKey.current = fKey;
      lastFocusCycle.current = -Infinity;
    }
    if (f && cycle - lastFocusCycle.current >= FOCUS_EVERY) {
      lastFocusCycle.current = cycle;
      void focusFetcherRef.current!.fetchPlanes(f.lat, f.lon, FOCUS_RADIUS_NM).then((fr) => {
        if (!fr.ok || cycle < lastFocusMerged.current || focusRef.current !== f) return;
        lastFocusMerged.current = cycle;
        planesRef.current = mergePlanes(planesRef.current, fr.planes, Date.now());
      });
    }

    const r = await fetcherRef.current.fetchPlanes(c.lat, c.lon, radiusRef.current);
    if (cycle < lastViewMerged.current) return;
    if (!r.ok) {
      if (!r.skipped) {
        // Hiba alatt is elévülnek a 60 s-nál régebbi gépek.
        planesRef.current = mergePlanes(planesRef.current, [], Date.now());
        setStatus({ kind: 'error', message: r.error });
      }
      return;
    }
    lastViewMerged.current = cycle;
    fetchedCenterRef.current = c;
    const now = Date.now();
    planesRef.current = mergePlanes(planesRef.current, r.planes, now);
    setStatus({ kind: 'ok', provider: r.provider, usedFallback: r.usedFallback, lastOkMs: now, count: planesRef.current.size });
  };

  const scheduleSoon = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => void doFetchRef.current(), DEBOUNCE_MS);
  };

  // Időzítés és háttér-szünet.
  useEffect(() => {
    let first: ReturnType<typeof setTimeout> | null = null;
    let tick: ReturnType<typeof setInterval> | null = null;
    const start = (delay: number) => {
      first = setTimeout(() => void doFetchRef.current(), delay);
      tick = setInterval(() => void doFetchRef.current(), intervalMs);
    };
    const stop = () => {
      if (first) clearTimeout(first);
      if (tick) clearInterval(tick);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      first = tick = null;
    };
    start(FIRST_DELAY_MS);
    const sub = AppState.addEventListener('change', (s) => {
      const active = s !== 'background'; // az „inactive” (pl. értesítéssáv) nem hagyja el az appot
      if (active === activeRef.current) return;
      activeRef.current = active;
      stop();
      if (active) start(0);
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [intervalMs]);

  // Nagyítás: csak ≥ 5 NM-es növekedésnél soron kívüli lekérés.
  useEffect(() => {
    const next = queryRadiusNm(opts.viewKm);
    const prev = radiusRef.current;
    if (Math.abs(next - prev) < 5) return;
    radiusRef.current = next;
    if (shouldRequery(prev, next)) scheduleSoon();
  }, [opts.viewKm]);

  // Térkép húzása: ha messzire került a középpont, új lekérés.
  useEffect(() => {
    centerRef.current = opts.center;
    const last = fetchedCenterRef.current;
    if (last && distKm(last, opts.center) > radiusRef.current * 1.852 * PAN_FRACTION) scheduleSoon();
  }, [opts.center.lat, opts.center.lon]);

  return { planesRef, status };
}
