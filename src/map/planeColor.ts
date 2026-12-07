import { isHelicopter } from '../data/aircraftIcon';
import type { Role } from '../airport/classify';
import { alertInfo } from '../data/alertDb';
import { isEmergency } from '../data/emergency';
import type { Plane } from '../data/types';
import type { PlaneColorId } from './planePalette';
import { DEFAULT_PLANE_COLORS, type PlaneColors } from '../settings/planeColorPrefs';

/** Az előre festett gépikon-színek (assets/planes/*-<szín>.png). */
export type IconColor = PlaneColorId;

// Az ESP32-es radar (RadarApp.h, checkAirline / checkSpecialCallsign) katonai és különleges hívójelei.
const MIL_STARTS = ['HUN', 'HUAF', 'PUMA', 'AIRPOL', 'HAWK', 'FALCON'];
const MIL_PREFIX = new Set([
  'HUA', 'HNA', 'BAF', 'GAF', 'IAM', 'AME', 'RFR', 'NAF', 'DAF', 'SVF', 'FAF', 'FAM', 'NED', 'PAF', 'CAF', 'RFF',
  'CHF', 'UAF', 'CNV', 'RCH', 'SAM', 'MMF', 'IAF', 'TUR', 'GRC', 'BUL', 'CFC',
]);
// Kivéve az ESP32-listából: ROU (Air Canada Rouge), CSH (Shanghai Airlines), SVK – polgári kódok.
/** Rendőr, mentő és honvédségi helikopterek (kötőjel nélkül). */
const SPECIAL = new Set([
  'R906', 'R907', 'R908', 'RENDOR01', 'RENDOR1', 'MEDIC01', 'MEDIC02', 'MEDIC1', 'MENTO01', 'HEMS01', 'HEMS1',
  'SHADOW01', 'SHADOW1', 'SHADOW02', 'HUNAF01', 'HUNAF1',
]);

/** Légitársasági formájú hívójel: három betű, utána szám (pl. WZZ6GM). */
const AIRLINE_CS = /^[A-Z]{3}\d/;
const cs = (p: Plane) => p.callsign?.replace(/[\s-]/g, '').toUpperCase() ?? '';

/** Katonai vagy hatósági (rendőr, mentő, kormányzati) gép: adatbázis-jelző, példatár vagy ismert hívójel. Méretfüggetlen. */
export function isMilitary(p: Plane): boolean {
  if (p.dbMil || alertInfo(p.hex)) return true;
  const c = cs(p);
  if (c.length < 3) return false;
  if (SPECIAL.has(c) || MIL_STARTS.some((s) => c.startsWith(s))) return true;
  // A háromjegyű előtag csak „betű-betű-betű + szám” alakú hívójelnél számít (GAF611), lajstromnál (IAMCU = I-AMCU) nem.
  return AIRLINE_CS.test(c) && MIL_PREFIX.has(c.slice(0, 3));
}

const AIRLINER_CATS = new Set(['A2', 'A3', 'A4', 'A5', 'A6']);

/** Nagyobb (nem kis-) gép: ADS-B méretkategória A2–A6; ha nincs, a légitársasági formájú hívójel. */
export function isAirliner(p: Plane): boolean {
  const cat = p.category?.toUpperCase();
  // Az A0 „nincs adat”: ilyenkor is a hívójel dönt.
  if (cat && cat !== 'A0') return AIRLINER_CATS.has(cat);
  return AIRLINE_CS.test(cs(p));
}

/**
 * A gép ikonszíne a csoportja szerint (Beállítások → Gépszínek). Sorrend: vészhelyzet (mindig piros) →
 * katonai/hatósági → leszálló / felszálló (csak nagyobb gépnél; a szerepet a mozgásból becsült besorolás adja,
 * csak reptér módban) → helikopter → normál.
 */
export function planeColor(p: Plane, role?: Role | null, colors: PlaneColors = DEFAULT_PLANE_COLORS): IconColor {
  if (isEmergency(p.squawk)) return 'red';
  if (isMilitary(p)) return colors.mil;
  if (role && isAirliner(p)) return role === 'arr' ? colors.arr : colors.dep;
  if (isHelicopter(p)) return colors.heli;
  return colors.normal;
}
