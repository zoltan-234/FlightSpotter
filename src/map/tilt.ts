/** E döntés (fok) fölött 3D nézet. */
export const ENTER_DEG = 15;
/** A 3D gomb ennyire dönti meg a térképet. */
export const DEFAULT_3D_DEG = 50;
/** A legnagyobb döntés (a csúszka teteje). */
export const MAX_DEG = 60;

export const is3D = (pitch: number): boolean => pitch > ENTER_DEG;

/** Ez alatt lép ki a 3D-ből (holtsáv: a 15°-os küszöb körüli billegtetés ne kapcsolgassa ki-be). */
export const EXIT_DEG = 12;

/** A 3D mód a döntésből, holtsávval: 15° fölött be, 12° alatt ki, köztük marad, ami volt. */
export const next3D = (prev: boolean, pitch: number): boolean => (prev ? pitch >= EXIT_DEG : pitch > ENTER_DEG);

/** A 3D gomb: lapos nézetből bedönt, 3D-ből laposra áll. */
export const toggleTarget = (pitch: number): number => (is3D(pitch) ? 0 : DEFAULT_3D_DEG);

/**
 * Húzás közben a döntés: legalább a 3D küszöb fölött marad (16°), hogy a csúszka ne tűnjön el az ujj alól;
 * a laposra állás az elengedéskor történik (`releaseTarget`).
 */
export const dragDeg = (startDeg: number, dyPx: number, travelPx: number): number =>
  Math.min(MAX_DEG, Math.max(ENTER_DEG + 1, startDeg - (dyPx / Math.max(1, travelPx)) * MAX_DEG));

/** A csúszka elengedésekor: a küszöb alatt laposra áll (kilép a 3D-ből), egyébként a tartományba szorítva. */
export const releaseTarget = (pitch: number): number => (pitch <= ENTER_DEG ? 0 : Math.min(MAX_DEG, pitch));
