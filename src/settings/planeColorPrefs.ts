import { PLANE_COLOR_IDS, type PlaneColorId } from '../map/planePalette';
import type { KV } from '../schedule/quota';
import { createJsonPref, usePref } from './jsonPref';

/** A gépek színcsoportjai (Beállítások → Gépszínek). A vészhelyzet mindig piros, nem állítható. */
export type PlaneGroup = 'arr' | 'dep' | 'normal' | 'mil' | 'heli';
export type PlaneColors = Record<PlaneGroup, PlaneColorId>;

export const DEFAULT_PLANE_COLORS: PlaneColors = { arr: 'green', dep: 'blue', normal: 'def', mil: 'red', heli: 'orange' };

/** Csoport, név, és az előnézeti ikon típusa. */
export const PLANE_GROUPS: [PlaneGroup, string, string][] = [
  ['arr', 'Leszálló', 'a320'],
  ['dep', 'Felszálló', 'a320'],
  ['normal', 'Normál', 'a320'],
  ['mil', 'Katonai és hatósági', 'b737'],
  ['heli', 'Helikopter', 'heli'],
];

const KEY = 'settings.planeColors';
const isColor = (v: unknown): v is PlaneColorId => typeof v === 'string' && (PLANE_COLOR_IDS as readonly string[]).includes(v);

/** Tárolt érték → színek; a hibás vagy ismeretlen szín helyén az alapszín marad. */
export function parsePlaneColors(v: unknown): PlaneColors {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
  const out = { ...DEFAULT_PLANE_COLORS };
  for (const [g] of PLANE_GROUPS) if (isColor(o[g])) out[g] = o[g] as PlaneColorId;
  return out;
}

/** Ha a csoport színe egy másik csoportéval azonos, annak a neve (figyelmeztetéshez). */
export function duplicateOf(c: PlaneColors, group: PlaneGroup): string | undefined {
  return PLANE_GROUPS.find(([g]) => g !== group && c[g] === c[group])?.[1];
}

export const createPlaneColorStore = (kv: KV) => createJsonPref(kv, KEY, parsePlaneColors, DEFAULT_PLANE_COLORS);

/** A gépszínek: indulásnál betölti, változáskor azonnal érvényes és elmenti. */
export function usePlaneColors(kv: KV): { colors: PlaneColors; setColors(c: PlaneColors): void } {
  const [colors, setColors] = usePref(kv, KEY, parsePlaneColors, DEFAULT_PLANE_COLORS);
  return { colors, setColors };
}
