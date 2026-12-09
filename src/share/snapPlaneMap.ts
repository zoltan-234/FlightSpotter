// Térkép-pillanatkép a megosztható kártyához: mindig ugyanakkora nagyítással, a géppel középen (B döntés).

export const SNAP_ZOOM = 9;
/** A kirajzolás és a pillanatkép együttes határideje: a kamera még a vezérlő 4 s-os határa előtt visszaáll. */
export const SNAP_LIMIT_MS = 3500;

type Padding = { top: number; left: number; right: number; bottom: number };
/** A kamera állása; a margó (pl. a nyitott adatlap alja) nélkül visszaállítva elcsúszna a nézet. */
export type CamState = { center: [number, number]; zoom: number; bearing: number; pitch: number; padding?: Padding };

export async function snapPlaneMap(
  d: {
    current(): CamState;
    jumpTo(s: CamState): void;
    /** A következő teljes kirajzolás. */
    rendered(): Promise<void>;
    snapshot(): Promise<string>;
  },
  plane: { lon: number; lat: number },
): Promise<string> {
  const saved = d.current();
  d.jumpTo({ center: [plane.lon, plane.lat], zoom: SNAP_ZOOM, bearing: 0, pitch: 0, padding: { top: 0, left: 0, right: 0, bottom: 0 } });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('térképkép időtúllépés')), SNAP_LIMIT_MS);
  });
  try {
    return await Promise.race([d.rendered().then(() => d.snapshot()), limit]);
  } finally {
    clearTimeout(timer);
    // Hiba esetén is oda álljon vissza, ahol a felhasználó hagyta.
    d.jumpTo(saved);
  }
}
