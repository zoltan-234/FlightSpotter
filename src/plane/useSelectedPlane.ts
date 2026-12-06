import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { Photo } from '../data/photo';
import type { Route } from '../data/route';
import type { Plane } from '../data/types';
import type { RouteSource, SourcedRoute } from './routeSources';

export type Selection =
  | { kind: 'none' }
  | { kind: 'live'; plane: Plane; route: Route | null | 'loading'; routeSource?: RouteSource; photo: Photo | null | 'loading' }
  | { kind: 'stale'; plane: Plane };

/** Ennyi ideig látszik a „Nincs friss adat”, mielőtt a lap bezárul. */
const STALE_CLOSE_MS = 3_000;

type State = {
  hex: string | null;
  plane: Plane | null;
  route: Route | null | 'loading';
  routeSource?: RouteSource;
  photo: Photo | null | 'loading';
  staleSinceMs: number | null;
};
const EMPTY: State = { hex: null, plane: null, route: null, photo: null, staleSinceMs: null };

export function useSelectedPlane(opts: {
  planesRef: MutableRefObject<Map<string, Plane>>;
  routeClient: { getRoute(p: Plane): Promise<SourcedRoute | null> };
  photoClient: { getPhoto(hex: string): Promise<Photo | null> };
  tickMs?: number;
}): { selection: Selection; select(hex: string): void; clear(): void } {
  const { planesRef, routeClient, photoClient } = opts;
  const tickMs = opts.tickMs ?? 1_000;
  const [state, setState] = useState<State>(EMPTY);
  // Minden kiválasztás új „generáció”: a régi kérések eredménye nem írhat az újba.
  const genRef = useRef(0);

  const clear = useCallback(() => {
    genRef.current++;
    setState(EMPTY);
  }, []);

  const select = useCallback(
    (hex: string) => {
      const gen = ++genRef.current;
      const plane = planesRef.current.get(hex) ?? null;
      if (!plane) return;
      setState({ hex, plane, route: 'loading', photo: 'loading', staleSinceMs: null });
      const apply = (patch: Partial<State>) => setState((s) => (genRef.current === gen ? { ...s, ...patch } : s));
      routeClient.getRoute(plane).then(
        (r) => apply({ route: r?.route ?? null, routeSource: r?.source }),
        () => apply({ route: null, routeSource: undefined }),
      );
      photoClient.getPhoto(hex).then((photo) => apply({ photo }), () => apply({ photo: null }));
    },
    [planesRef, routeClient, photoClient],
  );

  // Másodpercenként friss gépadat; ha eltűnt, elévülés, majd bezárás.
  useEffect(() => {
    if (!state.hex) return;
    const t = setInterval(() => {
      const now = Date.now();
      setState((s) => {
        if (!s.hex) return s;
        const p = planesRef.current.get(s.hex);
        if (p) return { ...s, plane: p, staleSinceMs: null };
        if (s.staleSinceMs === null) return { ...s, staleSinceMs: now };
        return s;
      });
    }, tickMs);
    return () => clearInterval(t);
  }, [state.hex, planesRef, tickMs]);

  useEffect(() => {
    if (state.staleSinceMs === null) return;
    const t = setTimeout(clear, STALE_CLOSE_MS);
    return () => clearTimeout(t);
  }, [state.staleSinceMs, clear]);

  let selection: Selection = { kind: 'none' };
  if (state.hex && state.plane) {
    selection =
      state.staleSinceMs !== null
        ? { kind: 'stale', plane: state.plane }
        : { kind: 'live', plane: state.plane, route: state.route, routeSource: state.routeSource, photo: state.photo };
  }
  return { selection, select, clear };
}
