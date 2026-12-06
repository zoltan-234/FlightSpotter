import { canEstimate } from '../airport/classify';
import type { Airport } from '../config/airports';

/**
 * Menetrendet (AeroDataBox, lekérésenként 2 egység) csak nagy reptérhez kérünk: a kis repterek és
 * repülőterek menetrendje üres, a lekérés csak a havi keretet fogyasztaná.
 */
export function scheduleIcaoFor(airport: Airport | null): string | null {
  return airport && canEstimate(airport) ? airport.icao : null;
}
