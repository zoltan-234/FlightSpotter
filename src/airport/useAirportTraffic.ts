import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { Airport } from '../config/airports';
import type { Route } from '../data/route';
import type { Plane } from '../data/types';
import type { Role } from './classify';
import type { Flight } from '../schedule/fids';
import { buildScheduleTraffic, buildTraffic, estimateRoles, routeQueue, type RoleMemory, type TrafficRow } from './traffic';

const DEFAULT_RADIUS_KM = 200;

/** A sorok kijelzett adatai egyeznek-e (a járat objektum azonossága is: új menetrend = új sor). */
function sameRows(a: TrafficRow[], b: TrafficRow[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((x, i) => {
    const y = b[i];
    return (
      x.key === y.key &&
      x.hex === y.hex &&
      x.callsign === y.callsign &&
      x.numberOnly === y.numberOnly &&
      x.reg === y.reg &&
      x.type === y.type &&
      x.role === y.role &&
      x.source === y.source &&
      x.altFt === y.altFt &&
      x.gsKt === y.gsKt &&
      x.vrateFpm === y.vrateFpm &&
      x.distanceKm === y.distanceKm &&
      x.otherEnd === y.otherEnd &&
      x.flight === y.flight
    );
  });
}
const DEFAULT_TICK_MS = 2_000;
/** Útvonal-kérések üteme: legfeljebb ennyi másodpercenként. */
const ROUTES_PER_SECOND = 2;

/**
 * Reptér módban 2 s-onként újraszámolja az érkezőket, az indulókat és a gépek színét,
 * közben ütemezetten (≤ 2/s, legközelebbi elöl) lekéri az ismeretlen útvonalakat.
 */
export function useAirportTraffic(opts: {
  planesRef: MutableRefObject<Map<string, Plane>>;
  airport: Airport | null;
  routeClient: { getRoute(cs: string): Promise<Route | null> };
  radiusKm?: number;
  tickMs?: number;
  /** Ha tömb: a menetrend dönt, és útvonal-kérés nem fut. */
  schedule?: Flight[] | null;
}): { arrivals: TrafficRow[]; departures: TrafficRow[]; rolesRef: MutableRefObject<Map<string, Role>> } {
  const { planesRef, airport, routeClient, schedule } = opts;
  const radiusKm = opts.radiusKm ?? DEFAULT_RADIUS_KM;
  const tickMs = opts.tickMs ?? DEFAULT_TICK_MS;
  const [lists, setLists] = useState<{ arrivals: TrafficRow[]; departures: TrafficRow[] }>({
    arrivals: [],
    departures: [],
  });
  /** A térképszín szerepe (le-/felszálló) gépenként, csak a mozgásból. */
  const rolesRef = useRef(new Map<string, Role>());
  // A kliens hivatkozáson át: ha minden rendereléskor új objektum, az ne indítsa újra a hookot.
  const clientRef = useRef(routeClient);
  clientRef.current = routeClient;

  useEffect(() => {
    rolesRef.current = new Map();
    setLists({ arrivals: [], departures: [] });
    if (!airport) return;

    // Minden reptér saját „munkamenet”: a régi kérések eredménye ide nem írhat.
    let alive = true;
    const routes = new Map<string, Route | null>();
    const pending = new Set<string>();
    const memory: RoleMemory = new Map();
    const colorMemory: RoleMemory = new Map();

    const recompute = () => {
      const t = schedule
        ? buildScheduleTraffic(schedule, planesRef.current.values(), airport, Date.now())
        : buildTraffic(planesRef.current.values(), airport, routes, Date.now(), radiusKm, memory);
      rolesRef.current = estimateRoles(planesRef.current.values(), airport, Date.now(), radiusKm, colorMemory);
      // Csak ha tényleg változott: különben a lista minden 2 s-os ütemben újrarajzolódna.
      setLists((prev) =>
        sameRows(prev.arrivals, t.arrivals) && sameRows(prev.departures, t.departures)
          ? prev
          : { arrivals: t.arrivals, departures: t.departures },
      );
    };
    const requestRoutes = () => {
      if (schedule) return;
      const skip = new Set([...routes.keys(), ...pending]);
      for (const cs of routeQueue(planesRef.current.values(), airport, skip, ROUTES_PER_SECOND)) {
        pending.add(cs);
        clientRef.current.getRoute(cs).then(
          (r) => {
            if (!alive) return;
            pending.delete(cs);
            routes.set(cs, r);
          },
          () => {
            if (alive) pending.delete(cs);
          },
        );
      }
    };

    recompute();
    const tick = setInterval(recompute, tickMs);
    const req = setInterval(requestRoutes, 1_000);
    return () => {
      alive = false;
      clearInterval(tick);
      clearInterval(req);
    };
  }, [airport, planesRef, radiusKm, tickMs, schedule]);

  return { ...lists, rolesRef };
}
