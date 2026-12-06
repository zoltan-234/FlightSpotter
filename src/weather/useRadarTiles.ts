import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { RadarFrame } from './radar';

type Deps = { latest(): Promise<RadarFrame | null | 'error'>; intervalMs?: number };

/**
 * A csapadékradar legfrissebb képkockája: csak ha kell (`enabled`) és az app előtérben van; 10 percenként frissül.
 * Hibánál a legutóbbi jó képkocka marad; kikapcsolva null.
 */
export function useRadarTiles(enabled: boolean, deps: Deps): RadarFrame | null {
  const [frame, setFrame] = useState<RadarFrame | null>(null);
  const latestRef = useRef(deps.latest);
  latestRef.current = deps.latest;
  const intervalMs = deps.intervalMs ?? 600_000;

  useEffect(() => {
    if (!enabled) {
      setFrame(null);
      return;
    }
    let alive = true;
    let seq = 0;
    let timer: ReturnType<typeof setInterval> | null = null;

    const load = async () => {
      const my = ++seq;
      const r = await latestRef.current();
      if (!alive || my !== seq || r === 'error') return;
      setFrame(r);
    };
    // Visszatéréskor is a gyorsítótár (9 perc) dönti el, kell-e új letöltés.
    const start = () => {
      void load();
      timer = setInterval(() => void load(), intervalMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    let active = AppState.currentState !== 'background';
    if (active) start();
    const sub = AppState.addEventListener('change', (s) => {
      const now = s !== 'background'; // az „inactive” (pl. értesítéssáv) nem hagyja el az appot
      if (now === active) return;
      active = now;
      stop();
      if (now) start();
    });
    return () => {
      alive = false;
      stop();
      sub.remove();
    };
  }, [enabled, intervalMs]);

  return enabled ? frame : null;
}
