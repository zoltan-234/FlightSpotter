import type { Plane } from '../data/types';
import { bestTimeMs, type Flight, type FlightStatus } from './fids';

const MIN = 60_000;
/** Két nyitott járat közül csak ekkora időkülönbségnél dönthetünk biztosan. */
const AMBIGUOUS_MS = 30 * MIN;
const LIST_GRACE_MS = { arr: 20 * MIN, dep: 30 * MIN } as const;

const CLOSED: Record<'arr' | 'dep', Set<FlightStatus>> = {
  arr: new Set(['Arrived', 'Canceled', 'Diverted', 'CanceledUncertain']),
  dep: new Set(['Canceled', 'CanceledUncertain']),
};
const DONE_FOR_LIST: Record<'arr' | 'dep', Set<FlightStatus>> = {
  arr: CLOSED.arr,
  dep: new Set(['Departed', 'EnRoute', 'Approaching', 'Arrived', 'Diverted', 'Canceled', 'CanceledUncertain']),
};

export const isClosed = (f: Flight) => CLOSED[f.role].has(f.status);

const norm = (s?: string) => s?.replace(/\s+/g, '').toUpperCase() || undefined;
/** „FR 2518” + „RYR” → „RYR2518”. */
const icaoFlightId = (f: Flight) => {
  const digits = f.number.replace(/^\S+\s*/, '').replace(/\D/g, '');
  return f.airlineIcao && digits ? `${f.airlineIcao.toUpperCase()}${digits}` : undefined;
};

function pick(cands: Flight[], nowMs: number, p: Plane): Flight | undefined {
  if (cands.length === 0) return undefined;
  // Földön álló gépnél a saját (egyező hívójelű) járat nyer, akkor is, ha már megérkezett: épp leszállt.
  const cs = norm(p.callsign);
  if (p.onGround && cs) {
    const own = cands.filter((f) => norm(f.callsign) === cs);
    if (own.length === 1) return own[0];
  }
  const open = cands.filter((f) => !isClosed(f));
  // Lezárt járatra csak földön álló gépnél esünk vissza (pl. épp leszállt).
  const pool = open.length > 0 ? open : p.onGround ? cands : [];
  if (pool.length === 0) return undefined;
  if (pool.length === 1) return pool[0];
  const dist = (f: Flight) => Math.abs((bestTimeMs(f) ?? Number.POSITIVE_INFINITY) - nowMs);
  const sorted = [...pool].sort((a, b) => dist(a) - dist(b));
  return dist(sorted[1]) - dist(sorted[0]) > AMBIGUOUS_MS ? sorted[0] : undefined;
}

/** Élő gép hex → menetrendi járat (hex, majd hívójel, majd légitárs+szám). Kétes esetben nincs párosítás. */
export function matchFlights(flights: Flight[], planes: Iterable<Plane>, nowMs: number): Map<string, Flight> {
  const byHex = new Map<string, Flight[]>();
  const byCs = new Map<string, Flight[]>();
  const byId = new Map<string, Flight[]>();
  const add = (m: Map<string, Flight[]>, k: string | undefined, f: Flight) => {
    if (k) m.set(k, [...(m.get(k) ?? []), f]);
  };
  for (const f of flights) {
    add(byHex, f.hex?.toLowerCase(), f);
    add(byCs, norm(f.callsign), f);
    add(byId, icaoFlightId(f), f);
  }
  const out = new Map<string, Flight>();
  for (const p of planes) {
    const hex = p.hex.toLowerCase();
    const cs = norm(p.callsign);
    // Hívójeles egyezésnél egy más gépre (más hex-re) kiírt járat nem jöhet szóba.
    const foreign = (f: Flight) => !!f.hex && f.hex.toLowerCase() !== hex;
    // Ugyanaz a gép más járata: a menetrendben más hívójel, vagy levegőben lévő gépnél már megérkezett.
    const fits = (f: Flight) => {
      const fcs = norm(f.callsign);
      if (fcs && cs && fcs !== cs) return false;
      return !(!p.onGround && f.role === 'arr' && isClosed(f));
    };
    let cands = (byHex.get(hex) ?? []).filter(fits);
    if (cands.length === 0 && cs) cands = (byCs.get(cs) ?? []).filter((f) => !foreign(f) && fits(f));
    if (cands.length === 0 && cs) cands = (byId.get(cs) ?? []).filter((f) => !foreign(f) && fits(f));
    const f = pick(cands, nowMs, p);
    if (f) out.set(p.hex, f);
  }
  return out;
}

/** A listában mutatott járatok: a még nem lezártak és a nemrég lezártak, idő szerint. */
export function visibleFlights(flights: Flight[], role: 'arr' | 'dep', nowMs: number): Flight[] {
  const from = nowMs - LIST_GRACE_MS[role];
  return flights
    .filter((f) => f.role === role && (!DONE_FOR_LIST[role].has(f.status) || (bestTimeMs(f) ?? -Infinity) >= from))
    .sort((a, b) => (bestTimeMs(a) ?? 0) - (bestTimeMs(b) ?? 0));
}

const HU: Record<FlightStatus, string> = {
  Unknown: '—',
  Expected: 'Várható',
  EnRoute: 'Úton',
  CheckIn: 'Utasfelvétel',
  Boarding: 'Beszállás',
  GateClosed: 'Kapu zárva',
  Departed: 'Elindult',
  Delayed: 'Késik',
  Approaching: 'Közeledik',
  Arrived: 'Megérkezett',
  Canceled: 'Törölve',
  Diverted: 'Kitérített',
  CanceledUncertain: 'Törölhetik',
};
export const statusHu = (s: FlightStatus) => HU[s];
