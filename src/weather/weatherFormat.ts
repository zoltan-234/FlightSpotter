import type { UnitSystem } from '../settings/unitPrefs';
import type { Hour, WindUnit } from './forecast';
import { compass8 } from './wmo';

const DAYS = ['Vasárnap', 'Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat'];
const DAY_MS = 86_400_000;
const utcDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** „Ma”, „Holnap”, különben a hét napja (a dátumok a hely saját naptári napjai). */
export function dayLabel(dateIso: string, todayIso: string): string {
  const diff = Math.round((utcDay(dateIso) - utcDay(todayIso)) / DAY_MS);
  if (diff === 0) return 'Ma';
  if (diff === 1) return 'Holnap';
  return DAYS[new Date(utcDay(dateIso)).getUTCDay()] ?? dateIso;
}

/** Az óránkénti sáv felirata: az első „Most”, a többi a hely saját órája. */
export function hourLabel(timeMs: number, offsetSec: number, first: boolean): string {
  if (first) return 'Most';
  return String(new Date(timeMs + offsetSec * 1000).getUTCHours());
}

export function fmtTemp(n: number | null): string {
  if (n === null) return '–';
  const r = Math.round(n);
  return `${r === 0 ? 0 : r}°`; // -0 helyett 0
}

export function fmtWind(speed: number | null, dir: number | null, unit: WindUnit): string {
  if (speed === null) return '–';
  const s = `${Math.round(speed)} ${unit === 'kn' ? 'kt' : 'km/h'}`;
  const c = compass8(dir);
  return c ? `${c} ${s}` : s;
}

/** A megjelenítés pillanatában a mostani órától 24 óra (a gyorsítótárazott lista eleje már múlt lehet). */
export const upcomingHours = (hours: Hour[], nowMs: number, count = 24): Hour[] =>
  hours.filter((h) => h.timeMs + 3_600_000 > nowMs).slice(0, count);

export const windUnitOf = (u: UnitSystem): WindUnit => (u === 'aviation' ? 'kn' : 'kmh');

/** A hely mai napja (a válasz időeltolásával), „2026-12-06” formában. */
export const todayIsoAt = (nowMs: number, offsetSec: number) => new Date(nowMs + offsetSec * 1000).toISOString().slice(0, 10);
