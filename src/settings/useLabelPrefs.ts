import type { KV } from '../schedule/quota';
import { usePref } from './jsonPref';
import { DEFAULT_LABEL_PREFS, LABEL_PREFS_KEY, parseLabelPrefs, type LabelPrefs } from './labelPrefs';

/** A gépfelirat-beállítás: indulásnál betölti, változáskor azonnal érvényes és elmenti. */
export function useLabelPrefs(kv: KV): { prefs: LabelPrefs; setPrefs(next: LabelPrefs): void } {
  const [prefs, setPrefs] = usePref(kv, LABEL_PREFS_KEY, parseLabelPrefs, DEFAULT_LABEL_PREFS);
  return { prefs, setPrefs };
}
