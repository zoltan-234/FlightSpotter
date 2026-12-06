/**
 * Világkeresés találata, amely még nincs betöltve: amint megjön, kiválasztjuk; ha nem jön meg időben, jelezzük.
 * Bármilyen felhasználói közbeszólás (másik gép, ugrás, kézi húzás) törli.
 */
export function createPendingPick(timeoutMs: number) {
  let cur: { hex: string; until: number } | null = null;
  return {
    start(hex: string, nowMs: number) {
      cur = { hex, until: nowMs + timeoutMs };
    },
    cancel() {
      cur = null;
    },
    pending: () => cur !== null,
    /** Ütemenként hívandó: 'select' ha a gép betöltődött, 'timeout' ha lejárt, különben null. */
    tick(has: (hex: string) => boolean, nowMs: number): { kind: 'select'; hex: string } | { kind: 'timeout' } | null {
      if (!cur) return null;
      if (has(cur.hex)) {
        const hex = cur.hex;
        cur = null;
        return { kind: 'select', hex };
      }
      if (nowMs > cur.until) {
        cur = null;
        return { kind: 'timeout' };
      }
      return null;
    },
  };
}
