import type { Plane, RawPlane } from './types';

const STALE_MS = 60_000;
const TRAIL_MAX = 24;
const TRAIL_MIN_DEG = 1e-4;

export function mergePlanes(prev: Map<string, Plane>, raw: RawPlane[], nowMs: number): Map<string, Plane> {
  const next = new Map<string, Plane>();
  for (const r of raw) {
    const old = prev.get(r.hex);
    let trail = old ? old.trail : [];
    if (old && Math.max(Math.abs(r.lat - old.lat), Math.abs(r.lon - old.lon)) >= TRAIL_MIN_DEG) {
      trail = [...old.trail, [old.lon, old.lat] as [number, number]].slice(-TRAIL_MAX);
    }
    next.set(r.hex, { ...r, tFixMs: nowMs - r.seenPosS * 1000, lastSeenMs: nowMs, trail });
  }
  for (const [hex, p] of prev) {
    if (!next.has(hex) && nowMs - p.lastSeenMs <= STALE_MS) next.set(hex, p);
  }
  return next;
}
