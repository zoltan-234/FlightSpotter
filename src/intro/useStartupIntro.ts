import { useCallback, useState } from 'react';
import type { KV } from '../schedule/quota';
import { usePref } from '../settings/jsonPref';

export const INTRO_KEY = 'settings.intro';
const DEFAULT_INTRO = true;

/** Tárolt érték → indító videó be/ki; csak a logikai érték érvényes, minden más az alap (be). */
export const parseIntro = (v: unknown): boolean => (typeof v === 'boolean' ? v : DEFAULT_INTRO);

/** Indító videó be/ki (Beállítások): a következő indításkor érvényes. */
export function useIntroPref(kv: KV): { intro: boolean; setIntro(v: boolean): void } {
  const [intro, setIntro] = usePref(kv, INTRO_KEY, parseIntro, DEFAULT_INTRO);
  return { intro, setIntro };
}

/**
 * Az indító videó csak az app valódi indításakor fut (háttérből visszatérve nem), és kikapcsolható.
 * 'cover': a beállítás még töltődik, sötét takarás; 'play': a videó fut; 'none': nincs (vagy már lement).
 */
export function useStartupIntro(kv: KV): { intro: 'cover' | 'play' | 'none'; done(): void } {
  const [enabled, , loaded] = usePref(kv, INTRO_KEY, parseIntro, DEFAULT_INTRO);
  const [finished, setFinished] = useState(false);
  const done = useCallback(() => setFinished(true), []);
  const intro = finished ? 'none' : !loaded ? 'cover' : enabled ? 'play' : 'none';
  return { intro, done };
}
