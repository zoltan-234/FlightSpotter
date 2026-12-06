import { metersPerPx } from './mapMath';

/** A MapLibre kamera függőleges látószöge (alapérték: 36,87°, tan(fov/2) = 1/3). */
const TAN_HALF_FOV = 1 / 3;
const M_PER_DEG_LAT = 110_574;
const mPerDegLon = (lat: number) => Math.max(1, 111_320 * Math.cos((lat * Math.PI) / 180));

export type Cam = { lat: number; lon: number; bearing: number; pitch: number; zoom: number; screenH: number };

/**
 * A lebegő gép (`h` méter magasan) a képernyőn ugyanott látszik, ahol a földön ez a pont:
 * a kamerából a gépen át húzott egyenes itt metszi a talajt. Ide tesszük a gép láthatatlan koppintási célját,
 * mert a térkép a 3D formákat csak a földi alaprajzukon érzékeli. A kameránál magasabb gépnél null.
 */
export function elevatedGroundPoint(p: { lat: number; lon: number; h: number }, cam: Cam): { lat: number; lon: number } | null {
  const kLon = mPerDegLon(cam.lat);
  // Helyi koordináták méterben a nézet közepéhez képest (x kelet, y észak).
  const x = (p.lon - cam.lon) * kLon;
  const y = (p.lat - cam.lat) * M_PER_DEG_LAT;
  const b = (cam.bearing * Math.PI) / 180;
  const t = (cam.pitch * Math.PI) / 180;
  const fx = Math.sin(b);
  const fy = Math.cos(b);
  // A kamera a nézet középpontjától hátrébb és fölötte van (a MapLibre kameramodellje szerint).
  const dist = (cam.screenH / 2 / TAN_HALF_FOV) * metersPerPx(cam.lat, cam.zoom);
  const cx = -fx * dist * Math.sin(t);
  const cy = -fy * dist * Math.sin(t);
  const ch = dist * Math.cos(t);
  if (p.h >= ch) return null;
  const k = ch / (ch - p.h);
  const gx = cx + k * (x - cx);
  const gy = cy + k * (y - cy);
  return { lat: cam.lat + gy / M_PER_DEG_LAT, lon: cam.lon + gx / kLon };
}

/**
 * 3D-ben a kamera célpontja egy lebegő géphez: a földi hely a nézés irányába tolva `h × tan(döntés)` méterrel.
 * Így a gép a látható rész közepén lebeg (és nem a földi helyére áll a kamera, ahonnan rossz szögben látszik).
 */
export function floatingCenter(pos: { lat: number; lon: number }, hM: number, pitchDeg: number, bearingDeg: number): { lat: number; lon: number } {
  const d = hM * Math.tan((Math.min(85, Math.max(0, pitchDeg)) * Math.PI) / 180);
  const b = (bearingDeg * Math.PI) / 180;
  return { lat: pos.lat + (d * Math.cos(b)) / M_PER_DEG_LAT, lon: pos.lon + (d * Math.sin(b)) / mPerDegLon(pos.lat) };
}
