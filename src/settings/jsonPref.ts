import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KV } from '../schedule/quota';

const READ_RETRIES = 2;
const READ_RETRY_MS = 300;

/**
 * Egy JSON-ként tárolt beállítás a telefon helyi tárolójában. A tárolt érték megbízhatatlan:
 * a `parse` ellenőrzi, és hiány, hibás JSON vagy tárolási hiba esetén az alapérték jön.
 */
export function createJsonPref<T>(kv: KV, key: string, parse: (v: unknown) => T, fallback: T) {
  return {
    async load(): Promise<T> {
      let raw: string | null = null;
      // Az olvasási hiba gyakran átmeneti (pl. indulás után foglalt a tároló): még kétszer próbálja.
      for (let attempt = 0; ; attempt++) {
        try {
          raw = await kv.getItem(key);
          break;
        } catch {
          if (attempt >= READ_RETRIES) return fallback;
          await new Promise((r) => setTimeout(r, READ_RETRY_MS));
        }
      }
      try {
        return raw ? parse(JSON.parse(raw)) : fallback;
      } catch {
        return fallback;
      }
    },
    async save(value: T): Promise<void> {
      try {
        await kv.setItem(key, JSON.stringify(value));
      } catch {
        // a mentés hiánya csak annyit jelent, hogy újraindításkor az alapérték jön
      }
    },
  };
}

/** A beállítás: indulásnál betölti, változáskor azonnal érvényes és elmenti. A harmadik elem: betöltődött-e már. */
export function usePref<T>(kv: KV, key: string, parse: (v: unknown) => T, fallback: T): [T, (value: T) => void, boolean] {
  // A parse és az alapérték modulszintű állandók; a tároló csak a kulcstól és a KV-tól függ.
  const store = useMemo(() => createJsonPref(kv, key, parse, fallback), [kv, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [value, setState] = useState<T>(fallback);
  // Ha a felhasználó már választott, a késve betöltött régi érték nem írhatja felül.
  const touched = useRef(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    store.load().then((v) => {
      if (!alive) return;
      if (!touched.current) setState(v);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [store]);

  const set = useCallback(
    (v: T) => {
      touched.current = true;
      setState(v);
      void store.save(v);
    },
    [store],
  );
  return [value, set, loaded];
}
