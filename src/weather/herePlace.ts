import { getPositionWithTimeout, type LocationApi } from '../map/locate';
import type { Place } from './places';

type Address = {
  city?: string | null;
  district?: string | null;
  subregion?: string | null;
  region?: string | null;
  country?: string | null;
};

const deg = (n: number) => Math.abs(n).toFixed(2).replace('.', ',');

/** „47,44° É, 19,26° K” – ha a telefon nem ad helynevet. */
export function formatCoord(lat: number, lon: number): string {
  return `${deg(lat)}° ${lat >= 0 ? 'É' : 'D'}, ${deg(lon)}° ${lon >= 0 ? 'K' : 'Ny'}`;
}

/** A natív hívás (engedély, névkeresés) néha nem válaszol: időkorlát után a tartalékérték jön. */
function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((res) => {
    timer = setTimeout(() => res(fallback), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : '');

async function nameOf(
  lat: number,
  lon: number,
  reverse: (lat: number, lon: number) => Promise<Address[]>,
  timeoutMs: number,
): Promise<Place> {
  let a: Address | undefined;
  try {
    a = (await within(reverse(lat, lon), timeoutMs, []))?.[0];
  } catch {
    a = undefined;
  }
  const name = str(a?.city) || str(a?.district) || str(a?.subregion) || formatCoord(lat, lon);
  const detail = [str(a?.region), str(a?.country)].filter(Boolean).join(', ');
  return { name, detail, lat, lon };
}

/**
 * Az időjárás helye: a telefon pozíciója, vagy ha nincs engedély, jel vagy hiba, a térkép közepe.
 * A nevet a telefon helymeghatározása adja; ha nem tud nevet, a koordináta.
 */
export async function resolveHere(deps: {
  permission(): Promise<boolean>;
  api: LocationApi;
  reverse(lat: number, lon: number): Promise<Address[]>;
  mapCenter: { lat: number; lon: number };
  timeoutMs?: number;
}): Promise<{ place: Place; source: 'gps' | 'mapCenter' }> {
  const timeoutMs = deps.timeoutMs ?? 8000;
  try {
    if (await within(deps.permission(), timeoutMs, false)) {
      const p = await getPositionWithTimeout(deps.api, timeoutMs);
      return { place: await nameOf(p.lat, p.lon, deps.reverse, timeoutMs), source: 'gps' };
    }
  } catch {
    // engedélykérés vagy pozíció hibája: a térkép közepe jön
  }
  const c = deps.mapCenter;
  return { place: await nameOf(c.lat, c.lon, deps.reverse, timeoutMs), source: 'mapCenter' };
}
