import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { KV } from '../schedule/quota';
import { usePref } from '../settings/jsonPref';
import { THEMES, type Scheme, type Theme } from './tokens';

const KEY = 'settings.theme';

/** Tárolt érték → téma; minden más a sötét. */
export const parseScheme = (v: unknown): Scheme => (v === 'light' ? 'light' : 'dark');

type ThemeCtx = { theme: Theme; setScheme(s: Scheme): void };

/** Provider nélkül (pl. komponenstesztekben) a sötét téma érvényes. */
export const ThemeContext = createContext<ThemeCtx>({ theme: THEMES.dark, setScheme: () => {} });

/** A választott téma: indulásnál betölti, váltáskor azonnal érvényes és elmenti. */
export function ThemeProvider({ kv, children }: { kv: KV; children: ReactNode }) {
  const [scheme, setScheme, loaded] = usePref(kv, KEY, parseScheme, 'dark');
  const value = useMemo(() => ({ theme: THEMES[scheme], setScheme }), [scheme, setScheme]);
  // A mentett téma betöltéséig (néhány ms) semmi: különben világos módban felvillanna a sötét,
  // és a térkép előbb a sötét stílust is letöltené.
  if (!loaded) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

/** A témából készült stílus; csak témaváltáskor készül újra. */
export function useThemedStyles<T>(make: (t: Theme) => T): T {
  const { theme } = useTheme();
  return useMemo(() => make(theme), [theme]); // eslint-disable-line react-hooks/exhaustive-deps
}
