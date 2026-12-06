type LngLat = [number, number];
type Bounds = [west: number, south: number, east: number, north: number];

/** A nézet „sugara”: a középpont és a legtávolabbi sarok távolsága km-ben. */
export function viewKmFromBounds(center: LngLat, bounds: Bounds): number {
  const [lon, lat] = center;
  const [w, s, e, n] = bounds;
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  const dx = Math.max(Math.abs(e - lon), Math.abs(lon - w)) * kx;
  const dy = Math.max(Math.abs(n - lat), Math.abs(lat - s)) * 110.574;
  const km = Math.hypot(dx, dy);
  return Number.isFinite(km) ? km : 0;
}

/** Reptér választásakor legalább ennyire közelít rá a térkép. */
export const AIRPORT_ZOOM = 8;

/** A reptér választásakor beállítandó nagyítás: csak ráközelít, a nagyobb (közelebbi) nagyítás megmarad. */
export function airportZoomFor(currentZoom: number | undefined): number | undefined {
  return currentZoom !== undefined && currentZoom >= AIRPORT_ZOOM ? undefined : AIRPORT_ZOOM;
}

/** Ettől a nagyítástól látszanak a földi gépek (kb. ahol egy nagy reptér betölti a képernyőt). */
export const GROUND_MIN_ZOOM = 11;

/** A földi gépek a nagyítás szerint látszanak; a döntés nem számít (megdöntve a látott terület a horizontig ér). */
export const showGroundAt = (zoom: number | undefined): boolean => zoom !== undefined && zoom >= GROUND_MIN_ZOOM;
