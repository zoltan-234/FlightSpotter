import { useEffect, useState, type MutableRefObject } from 'react';
import type { Plane } from '../data/types';

/** A szűrőnek megfelelő, levegőben lévő gépek száma; 2 mp-enként frissül, amíg szűrő aktív. */
export function useFilterHits(planesRef: MutableRefObject<Map<string, Plane>>, filter: ((p: Plane) => boolean) | undefined) {
  const [hits, setHits] = useState(0);
  useEffect(() => {
    if (!filter) return;
    const count = () => {
      let n = 0;
      for (const p of planesRef.current.values()) if (!p.onGround && filter(p)) n++;
      setHits(n);
    };
    count();
    const t = setInterval(count, 2000);
    return () => clearInterval(t);
  }, [filter, planesRef]);
  return filter ? hits : 0;
}
