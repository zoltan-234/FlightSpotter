import type { KV } from '../schedule/quota';
import { usePref } from './jsonPref';

const KEY = 'settings.trail';
const DEFAULT_TRAIL = true;

/** Tárolt érték → nyomvonal be/ki; csak a logikai érték érvényes, minden más az alap (be). */
export const parseTrail = (v: unknown): boolean => (typeof v === 'boolean' ? v : DEFAULT_TRAIL);

/** Nyomvonal a kiválasztott gép mögött: indulásnál betölti, változáskor azonnal érvényes és elmenti. */
export function useTrailPref(kv: KV): { trail: boolean; setTrail(v: boolean): void } {
  const [trail, setTrail] = usePref(kv, KEY, parseTrail, DEFAULT_TRAIL);
  return { trail, setTrail };
}
