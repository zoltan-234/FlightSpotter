import type { Plane } from '../data/types';
import { compassOf, deg360, fmtAlt, fmtSpeed, fmtVrate, intHu, type Units } from '../format/units';
import { STAT_INFO } from './statInfo';

export type AviationStat = {
  key: string;
  abbr: string;
  /** Elöl: légiforgalmi mértékegység. */
  front: string;
  /** Hátul: magyar címke és érthető mértékegység. */
  backLabel: string;
  back: string;
  info: { title: string; text: string };
};

const MINUS = '−';
const LEVEL_FPM = 100;
const SQUAWK_MEANING: Record<string, string> = {
  '7500': 'jogellenes beavatkozás',
  '7600': 'rádióhiba',
  '7700': 'vészhelyzet',
};

const ok = (n: number | undefined): n is number => n !== undefined && Number.isFinite(n);
// A közös formázók (units.ts): egész szám ezres tagolással, fok 0–359, égtáj.
const int = intHu;
const signed = (n: number) => (Math.round(n) > 0 ? '+' : '') + intHu(n);
const deg = deg360;
const deg3 = (d: number) => `${String(deg(d)).padStart(3, '0')}°`;
const compass = compassOf;
const kmh = (kt: number) => `${int(kt * 1.852)} km/h`;
const comma = (n: number, digits: number) => n.toFixed(digits).replace('.', ',');

/** Magasság érthetően: 1 km alatt méterben (10 m-re), fölötte km-ben két tizedessel. */
function heightHu(ft: number): string {
  const m = ft * 0.3048;
  return m < 1000 ? `${int(Math.round(m / 10) * 10)} m` : `${comma(m / 1000, 2)} km`;
}

const AVIATION: Units = { alt: 'ft', speed: 'kt', vrate: 'fpm', dist: 'nm' };
const ft = (n: number) => `${int(Math.round(n / 10) * 10)} ft`;
const mAlt = (n: number) => `${int(Math.round((n * 0.3048) / 10) * 10)} m`;
const kt = (n: number) => `${int(n)} kt`;
const fpm = (v: number) => `${signed(Math.round(v / 10) * 10)} fpm`;
const ms = (v: number) => `${v < 0 ? MINUS : ''}${comma(Math.abs(v) * 0.00508, 1)} m/s`;

/**
 * A gép adatai légiforgalmi rövidítésekkel; elöl a választott mértékegységben (Beállítások), hátul magyar
 * címkével és a másik rendszerben, így megfordítva mindkettő látszik. Csak ami megvan.
 */
export function buildAviationStats(p: Plane, nowMs: number, units: Units = AVIATION): AviationStat[] {
  const metric = units.alt === 'm';
  const out: AviationStat[] = [];
  const add = (abbr: string, front: string, backLabel: string, back: string) =>
    out.push({ key: abbr, abbr, front, backLabel, back, info: STAT_INFO[abbr] });

  // Magasság: elöl a választott egység; hátul repülősnél az érthető méter/km, metrikusnál a láb.
  const alt = (n: number): [string, string] => (metric ? [mAlt(n), ft(n)] : [ft(n), heightHu(n)]);
  const spd = (n: number): [string, string] => (metric ? [kmh(n), kt(n)] : [kt(n), kmh(n)]);
  if (p.onGround) add('ALT', 'GND', 'Magasság', 'Földön');
  else if (ok(p.altFt)) add('ALT', alt(p.altFt)[0], 'Magasság', alt(p.altFt)[1]);
  if (ok(p.vrateFpm)) {
    const v = p.vrateFpm;
    const label = Math.abs(v) <= LEVEL_FPM ? 'Vízszintes repülés' : v > 0 ? 'Emelkedés' : 'Süllyedés';
    if (metric) add('V/S', ms(v), label, fpm(v));
    else add('V/S', fpm(v), label, `${comma(Math.abs(v) * 0.00508, 1)} m/s`);
  }
  if (ok(p.navAltFt)) {
    const [f, b] = metric ? [mAlt(p.navAltFt), `${int(p.navAltFt)} ft`] : [`${int(p.navAltFt)} ft`, heightHu(p.navAltFt)];
    add('SEL ALT', f, 'Beállított célmagasság', b);
  }
  if (ok(p.navHeading)) {
    add('SEL HDG', `${deg(p.navHeading)}°`, 'Beállított célirány', `${compass(p.navHeading)} (${deg(p.navHeading)}°)`);
  }
  if (ok(p.gsKt)) add('GS', spd(p.gsKt)[0], 'Földi sebesség', spd(p.gsKt)[1]);
  if (ok(p.tasKt)) add('TAS', spd(p.tasKt)[0], 'Valós légsebesség', spd(p.tasKt)[1]);
  if (ok(p.iasKt)) add('IAS', spd(p.iasKt)[0], 'Jelzett légsebesség', spd(p.iasKt)[1]);
  if (ok(p.mach)) add('MACH', `M${p.mach.toFixed(2)}`, 'Mach-szám', `a hangsebesség ${Math.round(p.mach * 100)}%-a`);
  if (ok(p.track)) add('TRK', deg3(p.track), 'Haladási irány', `${compass(p.track)} (${deg(p.track)}°)`);
  if (ok(p.windDir) && ok(p.windKt)) {
    add(
      'WIND',
      `${deg3(p.windDir)}/${spd(p.windKt)[0]}`,
      'Szél a gép magasságában',
      `${spd(p.windKt)[1]}, ${compass(p.windDir)} felől`,
    );
  }
  if (ok(p.oatC)) add('OAT', `${int(p.oatC)} °C`, 'Külső hőmérséklet', `${int(p.oatC)} °C`);
  if (p.squawk) {
    const meaning = SQUAWK_MEANING[p.squawk];
    add('SQK', p.squawk, 'Transzponderkód', meaning ? `${p.squawk} – ${meaning}` : p.squawk);
  }
  const ageS = Math.max(0, Math.round((nowMs - p.lastSeenMs) / 1000 + (p.seenS ?? p.seenPosS)));
  add('AGE', `${ageS} s`, 'Az utolsó jel óta', `${ageS} mp`);
  return out;
}

export type SimpleStat = { key: 'alt' | 'speed' | 'vrate' | 'track'; label: string; value: string };

/** Egyszerű adatlap (Pro mód ki): négy magyar kártya rövidítés nélkül, a választott mértékegységgel. */
export function buildSimpleStats(p: Plane, units: Units): SimpleStat[] {
  const out: SimpleStat[] = [];
  if (p.onGround) out.push({ key: 'alt', label: 'Magasság', value: 'Földön' });
  else if (ok(p.altFt)) out.push({ key: 'alt', label: 'Magasság', value: fmtAlt(p.altFt, units.alt) });
  if (ok(p.gsKt)) out.push({ key: 'speed', label: 'Sebesség', value: fmtSpeed(p.gsKt, units.speed) });
  if (ok(p.vrateFpm)) {
    const v = p.vrateFpm;
    const label = Math.abs(v) <= LEVEL_FPM ? 'Vízszintes' : v > 0 ? 'Emelkedik' : 'Süllyed';
    out.push({ key: 'vrate', label, value: fmtVrate(Math.abs(v), units.vrate) });
  }
  if (ok(p.track)) out.push({ key: 'track', label: 'Irány', value: `${compass(p.track)} (${deg(p.track)}°)` });
  return out;
}
