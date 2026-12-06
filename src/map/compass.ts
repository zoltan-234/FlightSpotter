/** Ennyi fok alatt északinak tekintjük a térképet (egy kissé elcsavart nagyítás ne jelenítse meg). */
const NORTH_TOLERANCE_DEG = 2;

/** A térkép elforgatásából (bearing, fok) az iránytűgomb állapota. */
export function compassState(bearing: number): { visible: boolean; needleDeg: number } {
  if (!Number.isFinite(bearing)) return { visible: false, needleDeg: 0 };
  const b = ((bearing % 360) + 540) % 360 - 180; // (-180, 180]
  return { visible: Math.abs(b) >= NORTH_TOLERANCE_DEG, needleDeg: Math.round(-b) };
}

/**
 * Kameracél az északra állításhoz. Androidon a középponttal küldött cél a margót
 * nullázza, ezért a nyitott adatlap alsó margóját mindig vissza kell adni.
 */
export function northStop(center: [number, number], bottomPadding: number) {
  return { center, bearing: 0, duration: 400, padding: { top: 0, left: 0, right: 0, bottom: bottomPadding } };
}
