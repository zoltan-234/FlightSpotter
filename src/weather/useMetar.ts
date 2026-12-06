import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { MetarReport } from './metarClient';

export type MetarState =
  | { kind: 'off' }
  | { kind: 'loading' }
  | { kind: 'none' }
  | { kind: 'ok'; report: MetarReport; stale: boolean }
  | { kind: 'error' };

type Deps = { get(icao: string, opts?: { fresh?: boolean }): Promise<MetarReport | null | 'error'>; intervalMs?: number };

/**
 * A reptér METAR-ja: csak ha van reptér, és csak előtérben; 10 percenként frissül.
 * Hibánál a legutóbbi jó jelentés marad (elavultként); reptérváltáskor a régi válasz eldobódik.
 */
export function useMetar(icao: string | null, deps: Deps): MetarState {
  const [state, setState] = useState<MetarState>(icao ? { kind: 'loading' } : { kind: 'off' });
  const getRef = useRef(deps.get);
  getRef.current = deps.get;
  const intervalMs = deps.intervalMs ?? 600_000;

  useEffect(() => {
    if (!icao) {
      setState({ kind: 'off' });
      return;
    }
    setState({ kind: 'loading' });
    let alive = true;
    let seq = 0;
    let last: MetarReport | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const load = async (opts?: { fresh?: boolean }) => {
      const my = ++seq;
      const r = await getRef.current(icao, opts);
      if (!alive || my !== seq) return;
      if (r === 'error') setState(last ? { kind: 'ok', report: last, stale: true } : { kind: 'error' });
      else if (r === null) {
        last = null;
        setState({ kind: 'none' });
      } else {
        last = r;
        setState({ kind: 'ok', report: r, stale: false });
      }
    };
    const start = (fresh = false) => {
      void load(fresh ? { fresh: true } : undefined);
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
      // Előtérbe hozva friss jelentést kér, nem a gyorsítótárból.
      if (now) start(true);
    });
    return () => {
      alive = false;
      stop();
      sub.remove();
    };
  }, [icao, intervalMs]);

  return state;
}
