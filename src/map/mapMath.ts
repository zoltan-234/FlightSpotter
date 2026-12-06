/** Méter / képpont (dp) a megadott szélességen és nagyításon (512 px-es csempék). */
export const metersPerPx = (lat: number, zoom: number): number => (78_271.5 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
