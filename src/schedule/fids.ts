/** AeroDataBox reptéri menetrend (FIDS, withLeg=true) → járatok. Megbízhatatlan bemenet. */

export type FlightStatus =
  | 'Unknown' | 'Expected' | 'EnRoute' | 'CheckIn' | 'Boarding' | 'GateClosed' | 'Departed'
  | 'Delayed' | 'Approaching' | 'Arrived' | 'Canceled' | 'Diverted' | 'CanceledUncertain';

export type FlightEnd = { icao?: string; iata?: string; name: string };

export type Flight = {
  id: string;
  role: 'arr' | 'dep';
  number: string;
  callsign?: string;
  airline?: string;
  airlineIcao?: string;
  hex?: string;
  reg?: string;
  model?: string;
  status: FlightStatus;
  /** Érkezőnél honnan, indulónál hová. */
  other?: FlightEnd;
  /** A mi reptéri mozgásunk ideje (ms, UTC). */
  schedMs?: number;
  revisedMs?: number;
  runwayMs?: number;
  terminal?: string;
  gate?: string;
  runway?: string;
  belt?: string;
};

const STATUSES = new Set<string>([
  'Unknown', 'Expected', 'EnRoute', 'CheckIn', 'Boarding', 'GateClosed', 'Departed',
  'Delayed', 'Approaching', 'Arrived', 'Canceled', 'Diverted', 'CanceledUncertain',
]);

const ARRIVED = new Set<FlightStatus>(['Arrived']);
const DEPARTED = new Set<FlightStatus>(['Departed', 'EnRoute', 'Approaching', 'Arrived', 'Diverted']);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);

/** „2026-11-29 06:40Z” vagy „2026-11-29 08:50+01:00” → ms. */
export function parseFidsTime(s: unknown): number | undefined {
  if (typeof s !== 'string') return undefined;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(Z|[+-]\d{2}:\d{2})$/.exec(s.trim());
  if (!m) return undefined;
  const t = Date.parse(`${m[1]}T${m[2]}:00${m[3]}`);
  return Number.isFinite(t) ? t : undefined;
}

const timeOf = (mv: Obj, k: string) => (isObj(mv[k]) ? parseFidsTime((mv[k] as Obj).utc) : undefined);

function parseEnd(v: unknown): FlightEnd | undefined {
  if (!isObj(v) || !isObj(v.airport)) return undefined;
  const a = v.airport;
  const name = str(a.municipalityName) ?? str(a.shortName) ?? str(a.name);
  if (!name) return undefined;
  return { icao: str(a.icao), iata: str(a.iata), name };
}

function parseFlight(v: unknown, role: 'arr' | 'dep'): Flight | null {
  if (!isObj(v)) return null;
  const number = str(v.number);
  if (!number) return null;
  const mine = isObj(v[role === 'arr' ? 'arrival' : 'departure']) ? (v[role === 'arr' ? 'arrival' : 'departure'] as Obj) : {};
  const otherMv = v[role === 'arr' ? 'departure' : 'arrival'];
  const ac = isObj(v.aircraft) ? v.aircraft : {};
  const al = isObj(v.airline) ? v.airline : {};
  const raw = str(v.status);
  const status: FlightStatus = raw && STATUSES.has(raw) ? (raw as FlightStatus) : 'Unknown';
  const schedMs = timeOf(mine, 'scheduledTime');
  // A runwayTime nem megtörtént mozgásnál megbízhatatlan (élesben pl. reggeli időt adott egy délutáni érkezőre).
  const happened = (role === 'arr' ? ARRIVED : DEPARTED).has(status);
  return {
    id: `${role}:${number}:${schedMs ?? ''}`,
    role,
    number,
    callsign: str(v.callSign)?.replace(/\s+/g, '').toUpperCase(),
    airline: str(al.name),
    airlineIcao: str(al.icao),
    hex: str(ac.modeS)?.toLowerCase(),
    reg: str(ac.reg),
    model: str(ac.model),
    status,
    other: parseEnd(otherMv),
    schedMs,
    revisedMs: timeOf(mine, 'revisedTime'),
    runwayMs: happened ? timeOf(mine, 'runwayTime') : undefined,
    terminal: str(mine.terminal),
    gate: str(mine.gate),
    runway: str(mine.runway),
    belt: str(mine.baggageBelt),
  };
}

export function parseFids(json: unknown): Flight[] {
  if (!isObj(json)) return [];
  const out: Flight[] = [];
  for (const [k, role] of [['arrivals', 'arr'], ['departures', 'dep']] as const) {
    const list = json[k];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const f = parseFlight(item, role);
      if (f) out.push(f);
    }
  }
  return out;
}

/** A legjobb ismert idő: tényleges, várható, menetrendi. */
export const bestTimeMs = (f: Flight): number | undefined => f.runwayMs ?? f.revisedMs ?? f.schedMs;
