import type { Route } from '../data/route';
import type { Plane } from '../data/types';
import { angleDiff, bearingDeg, distanceKm } from './geo';

/** Ennyin belül a gép „a reptér körzetében” van (fel- vagy leszáll, kering). */
const NEAR_KM = 60;
/** A két reptér közötti útnál ennyivel hosszabb kerülőt még elfogadunk. */
const DETOUR_FACTOR = 1.25;
const DETOUR_SLACK_KM = 150;
/** Útközben a cél felé ennyi fokos eltéréssel haladhat. */
const TOWARD_DEG = 70;
/** Az indulási reptér közelében ennél gyorsabban süllyedő gép nem onnan indul. */
const DESCENT_FPM = -500;

/**
 * Hihető-e az útvonal-adatbázis útvonala a gép valós mozgása alapján?
 * A hívójel és a járatszám nem mindig egyezik (pl. Wizz Air), ilyenkor az adatbázis más járat útvonalát adja.
 * Ha nincs elég adat az ellenőrzéshez, nem vetjük el.
 */
export function isRoutePlausible(p: Plane, route: Route): boolean {
  const o = route.origin;
  const d = route.destination;
  if (!o || !d || p.track === undefined || !Number.isFinite(p.track) || p.onGround) return true;

  const dO = distanceKm(o, p);
  const dD = distanceKm(p, d);
  const dOD = distanceKm(o, d);
  if (dO + dD > dOD * DETOUR_FACTOR + DETOUR_SLACK_KM) return false;
  if (dD < NEAR_KM) return true;

  if (dO < NEAR_KM) {
    if (p.vrateFpm !== undefined && p.vrateFpm < DESCENT_FPM) return false;
    return angleDiff(p.track, bearingDeg(o, p)) <= 90;
  }
  return angleDiff(p.track, bearingDeg(p, d)) <= TOWARD_DEG;
}
