type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * JSON-lekérés időkorláttal, kulcs szerinti gyorsítótárral és párhuzamos kérések összevonásával.
 * A sikeres (akár null) eredmény gyorsítótárba kerül; a hiba nem.
 */
export function createCachedJson<T>(deps: {
  fetchFn: FetchFn;
  parse: (json: unknown) => T | null;
  timeoutMs?: number;
  ttlMs?: number;
  nowMs?: () => number;
  headers?: Record<string, string>;
}) {
  const timeoutMs = deps.timeoutMs ?? 8_000;
  const ttlMs = deps.ttlMs ?? Number.POSITIVE_INFINITY;
  const now = deps.nowMs ?? Date.now;
  const cache = new Map<string, { at: number; value: T | null }>();
  const inFlight = new Map<string, Promise<{ ok: true; value: T | null } | { ok: false }>>();

  async function load(url: string): Promise<{ ok: true; value: T | null } | { ok: false }> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await deps.fetchFn(url, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json', ...deps.headers },
      });
      if (!res.ok) return res.status === 404 ? { ok: true, value: null } : { ok: false };
      // 204: nincs tartalom (pl. METAR nélküli reptér) – ez „nincs adat”, nem hiba.
      if (res.status === 204) return { ok: true, value: null };
      return { ok: true, value: deps.parse(await res.json()) };
    } catch {
      return { ok: false };
    } finally {
      clearTimeout(timer);
    }
  }

  type Result = { ok: true; value: T | null } | { ok: false };

  /** Mint a `get`, de a hibát külön jelzi (a hiba nem kerül gyorsítótárba). */
  function getResult(key: string, url: string, fresh = false): Promise<Result> {
    const hit = cache.get(key);
    if (!fresh && hit && now() - hit.at < ttlMs) return Promise.resolve({ ok: true, value: hit.value });
    const pending = inFlight.get(key);
    if (pending) return pending;
    const p = load(url)
      .then((r) => {
        if (r.ok) cache.set(key, { at: now(), value: r.value });
        return r;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, p);
    return p;
  }

  return {
    getResult,
    /** Hiba esetén null (mint a „nincs adat”). */
    get: (key: string, url: string): Promise<T | null> => getResult(key, url).then((r) => (r.ok ? r.value : null)),
  };
}
