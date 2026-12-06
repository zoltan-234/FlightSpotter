const MIN_VIEW_KM = 35;

/** Lekérési sugár tengeri mérföldben (TECHNIKAI_LEIRAS 1.1). */
export function queryRadiusNm(viewKm: number): number {
  const km = Math.max(viewKm, MIN_VIEW_KM);
  return Math.max(15, Math.min(250, (km / 1.852) * 1.15));
}

/** Csak legalább 5 NM-es növekedésnél kell soron kívüli lekérés. */
export function shouldRequery(prevNm: number, nextNm: number): boolean {
  return nextNm > prevNm && nextNm - prevNm >= 5;
}
