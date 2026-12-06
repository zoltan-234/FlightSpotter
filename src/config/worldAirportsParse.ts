import type { Airport, AirportKind } from './airports';

const KINDS: AirportKind[] = ['large', 'medium', 'small', 'heliport'];

/**
 * A generált adatfájl sorai ([ident, név, lat, lon, típus, iata]) → repterek.
 * Megbízhatatlan bemenet: a hibás sor kimarad. A felülírt (magyar nevű) repterek nyernek.
 */
export function parseWorldAirports(rows: unknown, overrides: Airport[]): Airport[] {
  const byIcao = new Map(overrides.map((a) => [a.icao, a]));
  const out: Airport[] = [];
  const seen = new Set<string>();
  if (Array.isArray(rows)) {
    for (const r of rows) {
      if (!Array.isArray(r)) continue;
      const [icao, name, lat, lon, k, iata] = r;
      const kind = typeof k === 'number' ? KINDS[k] : undefined;
      if (typeof icao !== 'string' || typeof name !== 'string' || !kind) continue;
      if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      if (seen.has(icao)) continue;
      seen.add(icao);
      const o = byIcao.get(icao);
      out.push(
        o
          ? { ...o, kind }
          : {
              icao,
              name,
              lat,
              lon,
              kind,
              size: kind === 'large' || kind === 'medium' ? 'large' : 'small',
              ...(typeof iata === 'string' && iata ? { iata } : {}),
              channels: [],
            },
      );
    }
  }
  for (const o of overrides) {
    if (!seen.has(o.icao)) out.push({ ...o, kind: o.kind ?? (o.size === 'large' ? 'large' : 'small') });
  }
  return out;
}
