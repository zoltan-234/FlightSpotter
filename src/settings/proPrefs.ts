import type { KV } from '../schedule/quota';
import { createJsonPref, usePref } from './jsonPref';

/** Pro mód: bekapcsolva a teljes, légiforgalmi adatlap; kikapcsolva egyszerű, magyar kártyák. */
export const DEFAULT_PRO = true;
const KEY = 'settings.pro';

const parsePro = (v: unknown): boolean => (typeof v === 'boolean' ? v : DEFAULT_PRO);

export const createProStore = (kv: KV) => createJsonPref(kv, KEY, parsePro, DEFAULT_PRO);

/** A Pro mód kapcsolója: indulásnál betölti, változáskor azonnal érvényes és elmenti. */
export function useProMode(kv: KV): { pro: boolean; setPro(pro: boolean): void } {
  const [pro, setPro] = usePref(kv, KEY, parsePro, DEFAULT_PRO);
  return { pro, setPro };
}
