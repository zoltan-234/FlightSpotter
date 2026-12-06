import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import type { Plane } from '../data/types';
import { createPendingPick } from './pendingPick';
import type { WorldHit } from './search';

type Opts = {
  planesRef: MutableRefObject<Map<string, Plane>>;
  /** A gép betöltve (azonnal vagy később): nyíljon meg az adatlapja. */
  onArrive(hex: string): void;
  /** Időn belül sem jött meg. */
  onTimeout(): void;
  /** Még nincs betöltve: a térkép ússzon oda. */
  moveTo(hit: WorldHit): void;
  timeoutMs?: number;
};

/**
 * Világkeresés találata: ha be van töltve, azonnal megnyílik; ha nincs, a térkép odaúszik,
 * és amint a betöltés hozza (legfeljebb `timeoutMs`), megnyílik. Bármilyen közbeszólás a `cancel`-lel törli.
 */
export function useWorldPick({ planesRef, onArrive, onTimeout, moveTo, timeoutMs = 15_000 }: Opts) {
  const pending = useRef(createPendingPick(timeoutMs)).current;
  // A legutóbbi visszahívások refen át: az ütemező nem indul újra minden rendereléskor.
  const cb = useRef({ onArrive, onTimeout, moveTo });
  cb.current = { onArrive, onTimeout, moveTo };

  useEffect(() => {
    const t = setInterval(() => {
      if (!pending.pending()) return;
      const r = pending.tick((h) => planesRef.current.has(h), Date.now());
      if (r?.kind === 'select') cb.current.onArrive(r.hex);
      else if (r?.kind === 'timeout') cb.current.onTimeout();
    }, 1000);
    return () => clearInterval(t);
  }, [planesRef, pending]);

  return useMemo(
    () => ({
      pick(hit: WorldHit) {
        pending.cancel();
        if (planesRef.current.has(hit.hex)) {
          cb.current.onArrive(hit.hex);
          return;
        }
        cb.current.moveTo(hit);
        pending.start(hit.hex, Date.now());
      },
      cancel: pending.cancel,
    }),
    [planesRef, pending],
  );
}
