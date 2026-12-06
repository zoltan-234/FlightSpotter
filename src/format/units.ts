export type Units = { alt: 'm' | 'ft'; speed: 'kmh' | 'kt'; vrate: 'ms' | 'fpm'; dist: 'km' | 'nm' };
export const DEFAULT_UNITS: Units = { alt: 'm', speed: 'kmh', vrate: 'ms', dist: 'km' };

const NBSP = ' ';
const MINUS = '−';
const COMPASS = ['É', 'ÉK', 'K', 'DK', 'D', 'DNy', 'Ny', 'ÉNy'];

/** Egész szám ezres tagolással (nem törő szóköz) és valódi mínuszjellel. */
export function intHu(n: number): string {
  const r = Math.round(n);
  const s = String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
  return r < 0 ? MINUS + s : s;
}

/** Egy tizedes, tizedesvesszővel; az „,0” elmarad. */
function dec1(n: number): string {
  const r = Math.round(n * 10) / 10;
  if (r === 0) return '0';
  const s = Math.abs(r).toFixed(1).replace(/\.0$/, '').replace('.', ',');
  return r < 0 ? MINUS + s : s;
}

export function fmtAlt(ft: number, u: Units['alt']): string {
  return u === 'm' ? `${intHu(Math.round((ft * 0.3048) / 10) * 10)} m` : `${intHu(Math.round(ft / 10) * 10)} ft`;
}

export function fmtSpeed(kt: number, u: Units['speed']): string {
  return u === 'kmh' ? `${intHu(kt * 1.852)} km/h` : `${intHu(kt)} kt`;
}

/** Távolság km-ben vagy tengeri mérföldben, egészre kerekítve; nem véges számra üres. */
export function fmtDist(km: number, u: Units['dist']): string {
  if (!Number.isFinite(km)) return '';
  return u === 'nm' ? `${intHu(km / 1.852)} NM` : `${intHu(km)} km`;
}

export function fmtVrate(fpm: number, u: Units['vrate']): string {
  return u === 'ms' ? `${dec1(fpm * 0.00508)} m/s` : `${intHu(fpm)} ft/perc`;
}

/** Fok 0–359 közé hozva, egészre kerekítve. */
export const deg360 = (deg: number): number => ((Math.round(deg) % 360) + 360) % 360;

/** Égtáj nyolc irányban (É, ÉK, K, …). */
export const compassOf = (deg: number): string => COMPASS[Math.round(deg360(deg) / 45) % 8];

