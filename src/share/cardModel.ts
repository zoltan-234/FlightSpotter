import { isRoutePlausible } from '../airport/routeCheck';
import type { Photo } from '../data/photo';
import type { Route, RouteAirport } from '../data/route';
import type { Plane } from '../data/types';
import { deg360, fmtAlt, fmtSpeed, type Units } from '../format/units';

type Place = { code: string; name: string };

/** Ami a megosztható kártyára kerül (a design vászon A) és D) terve). */
export type ShareCardModel = {
  title: string;
  sub: string;
  route: { from: Place; to: Place } | null;
  stats: { label: string; value: string }[];
  credit: string | null;
  time: string;
};

const place = (a: RouteAirport): Place => ({ code: a.iata ?? a.icao ?? '—', name: a.city ?? a.name });
const two = (n: number) => String(n).padStart(2, '0');

export function buildShareCard(p: Plane, route: Route | null, photo: Photo | null, units: Units, nowMs: number): ShareCardModel {
  // Csak teljes és hihető útvonal kerül a kártyára; a bizonytalant az adatlap is külön jelzi.
  const known = route?.origin && route.destination && isRoutePlausible(p, route);
  const stats: ShareCardModel['stats'] = [];
  if (p.onGround) stats.push({ label: 'MAGASSÁG', value: 'földön' });
  else if (p.altFt !== undefined) stats.push({ label: 'MAGASSÁG', value: fmtAlt(p.altFt, units.alt) });
  if (p.gsKt !== undefined) stats.push({ label: 'SEBESSÉG', value: fmtSpeed(p.gsKt, units.speed) });
  if (p.track !== undefined && Number.isFinite(p.track)) stats.push({ label: 'IRÁNY', value: `${String(deg360(p.track)).padStart(3, '0')}°` });
  const d = new Date(nowMs);
  return {
    title: p.callsign ?? p.reg ?? p.hex.toUpperCase(),
    sub: [p.desc ?? p.type, p.reg, route?.airline].filter(Boolean).join(' · '),
    route: known ? { from: place(route.origin!), to: place(route.destination!) } : null,
    stats,
    credit: photo ? `Fotó: ${photo.photographer} / planespotters.net` : null,
    time: `${d.getFullYear()}. ${two(d.getMonth() + 1)}. ${two(d.getDate())}. ${two(d.getHours())}:${two(d.getMinutes())}`,
  };
}
