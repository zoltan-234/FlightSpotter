import type { Plane } from './types';

const MAX_DT_S = 90;
/**
 * Földön csak ennél gyorsabban (nekifutás, kigurulás az egyenes pályán) számolunk előre.
 * A guruló gép kanyarodik: előrebecsülve lemenne a gurulóútról, majd visszaugrana; így csak frissítéskor lép.
 */
const GROUND_MOVE_KT = 40;

/** Holtszámítás (TECHNIKAI_LEIRAS 1.5): a pozíció a sebességből és az irányból. */
export function posAt(p: Plane, nowMs: number): { lat: number; lon: number } {
  const here = { lat: p.lat, lon: p.lon };
  if (p.gsKt === undefined || p.track === undefined) return here;
  // Földön csak a pályán gyorsan haladó gép mozog; az álló és a guruló gép a mért helyén marad.
  if (p.onGround && !(p.gsKt > GROUND_MOVE_KT)) return here;
  if (!Number.isFinite(p.gsKt) || !Number.isFinite(p.track)) return here;
  const dt = Math.min(MAX_DT_S, Math.max(0, (nowMs - p.tFixMs) / 1000));
  const dKm = (p.gsKt * 1.852 * dt) / 3600;
  const rad = (p.track * Math.PI) / 180;
  const lat = p.lat + (dKm * Math.cos(rad)) / 110.574;
  const lon = p.lon + (dKm * Math.sin(rad)) / (111.32 * Math.cos((p.lat * Math.PI) / 180));
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : here;
}
