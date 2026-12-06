/** A beállító varázsló kulcsellenőrzése: kulcsonként egyetlen próbakérés. */
export type Service = 'aerodatabox' | 'airlabs';
export type VerifyReason = 'badkey' | 'nosub' | 'quota' | 'offline' | 'error';
export type VerifyResult = { ok: true } | { ok: false; reason: VerifyReason };
export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const ADB_HOST = 'aerodatabox.p.rapidapi.com';
const fail = (reason: VerifyReason): VerifyResult => ({ ok: false, reason });

function request(service: Service, key: string): [string, RequestInit] {
  if (service === 'aerodatabox') {
    return [
      `https://${ADB_HOST}/airports/icao/LHBP`,
      { headers: { Accept: 'application/json', 'x-rapidapi-key': key, 'x-rapidapi-host': ADB_HOST } },
    ];
  }
  return [`https://airlabs.co/api/v9/ping?api_key=${encodeURIComponent(key)}`, { headers: { Accept: 'application/json' } }];
}

async function judge(service: Service, res: Response): Promise<VerifyResult> {
  if (service === 'aerodatabox') {
    if (res.ok) return { ok: true };
    if (res.status === 401) return fail('badkey');
    if (res.status === 403) return fail('nosub');
    if (res.status === 429) return fail('quota');
    return fail('error');
  }
  if (res.status === 401 || res.status === 403) return fail('badkey');
  if (res.status === 429) return fail('quota');
  if (!res.ok) return fail('error');
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    return fail('error');
  }
  // Az AirLabs a kulcs- és kerethibát 200-as válaszban, „error” mezőben küldi.
  if (typeof json === 'object' && json !== null && 'error' in json) {
    const err = (json as { error: unknown }).error;
    const code = typeof err === 'object' && err !== null ? (err as { code?: unknown }).code : undefined;
    return fail(typeof code === 'string' && code.includes('limit') ? 'quota' : 'badkey');
  }
  return { ok: true };
}

export async function verifyKey(
  service: Service,
  key: string,
  deps: { fetchFn: FetchFn; timeoutMs?: number },
): Promise<VerifyResult> {
  const k = key.trim();
  if (!k) return fail('badkey');
  const [url, init] = request(service, k);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), deps.timeoutMs ?? 10_000);
  try {
    const res = await deps.fetchFn(url, { ...init, signal: ctrl.signal });
    return await judge(service, res);
  } catch {
    return fail('offline');
  } finally {
    clearTimeout(timer);
  }
}

const MESSAGES: Record<VerifyReason, string> = {
  badkey: 'Ez a kulcs nem működik. Nézd meg, hogy az egészet kimásoltad-e.',
  // A RapidAPI rossz kulcsra és feliratkozás nélkül is ugyanazt a 403-at adja: az üzenet mindkettőt lefedi.
  nosub: 'Ez a kulcs nem működik. Nézd meg, hogy az egészet kimásoltad-e, és hogy feliratkoztál-e a Basic (ingyenes) csomagra.',
  quota: 'Ehhez a kulcshoz elfogyott a havi keret.',
  offline: 'Nincs internetkapcsolat, vagy a szolgáltatás nem válaszol. Próbáld újra.',
  error: 'Ismeretlen hiba történt. Próbáld újra kicsit később.',
};

export function verifyMessage(_service: Service, reason: VerifyReason): string {
  return MESSAGES[reason];
}
