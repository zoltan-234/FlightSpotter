import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { posAt } from '../data/deadReckoning';
import type { Plane } from '../data/types';

type CameraLike = { easeTo(o: object): void };

/**
 * Követő mód: amíg aktív, azonnal, majd másodpercenként egyenletesen a gép becsült helyére úsztatja a kamerát
 * (a nagyítás és az elforgatás marad). Az alsó margóval a gép a látható rész közepén van.
 */
export function useFollowCamera(opts: {
  active: boolean;
  hex: string | null;
  planesRef: MutableRefObject<Map<string, Plane>>;
  cameraRef: RefObject<CameraLike | null>;
  bottom: number;
  intervalMs?: number;
  /** A kamera célpontja a gép helyett (3D-ben a lebegő gép képernyőbeli helye); alapból a becsült földi hely. */
  target?: (p: Plane, nowMs: number) => { lat: number; lon: number };
}): void {
  const { active, hex, planesRef, cameraRef } = opts;
  const intervalMs = opts.intervalMs ?? 1000;
  // A margó refen át: változása ne indítsa újra az időzítőt.
  const bottomRef = useRef(opts.bottom);
  bottomRef.current = opts.bottom;
  const targetRef = useRef(opts.target);
  targetRef.current = opts.target;

  useEffect(() => {
    if (!active || !hex) return;
    const step = () => {
      const p = planesRef.current.get(hex);
      if (!p) return;
      // Oda úsztat, ahol a gép az úsztatás végén lesz: így nagy nagyításnál sem marad le mögötte.
      const at = Date.now() + intervalMs;
      const pos = targetRef.current ? targetRef.current(p, at) : posAt(p, at);
      cameraRef.current?.easeTo({
        center: [pos.lon, pos.lat],
        padding: { top: 0, left: 0, right: 0, bottom: bottomRef.current },
        duration: intervalMs,
        easing: 'linear',
      });
    };
    step();
    const t = setInterval(step, intervalMs);
    return () => clearInterval(t);
  }, [active, hex, planesRef, cameraRef, intervalMs]);
}
