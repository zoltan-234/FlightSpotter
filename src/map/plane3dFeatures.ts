import { distanceKm } from '../airport/geo';
import { ICON_SIZE_DP, iconFor, type IconKey } from '../data/aircraftIcon';
import { posAt } from '../data/deadReckoning';
import { isEmergency } from '../data/emergency';
import type { Plane } from '../data/types';
import type { IconColor } from './planeColor';
import { PLANE_COLOR_HEX } from './planePalette';
import { circleRing, placeRing, SHAPES } from './plane3dShapes';
import { isNotAircraft } from './planeFeatures';
import { metersPerPx } from './mapMath';
import { elevatedGroundPoint, type Cam } from './elevatedHit';

/** A magasság nagyítása a 3D nézetben (a valódi arány laposnak tűnik). */
export const ALT_SCALE = 1.5;

export { metersPerPx };

/** A típusok valódi fél fesztávja méterben (helikopternél a rotor sugara). */
const REAL_HALF_M: Record<IconKey, number> = {
  cessna: 5.5,
  glider: 9,
  turboprop: 13.5,
  bizjet: 8,
  regional: 13,
  b737: 17.5,
  a320: 18,
  b777: 32,
  b747: 32,
  a380: 40,
  heli: 5.5,
};

/**
 * A gép fél fesztávja méterben a 3D nézetben: távolról ikon méretű (hogy látszódjon), közelre nagyítva
 * a valódi méretére nő, így a gép közelről is megnézhető. A kettő közül mindig a nagyobb.
 */
export function planeHalfM(key: IconKey, lat: number, zoom: number): number {
  return Math.max((ICON_SIZE_DP[key] / 2) * metersPerPx(lat, zoom), REAL_HALF_M[key]);
}

type Kind = 'stem' | 'body' | 'fin' | 'tstab' | 'rotor' | 'blade' | 'engine' | 'thin' | 'tailrotor' | 'hit';

/** A függőleges vezérsík ennyi lépcsőből áll (oldalnézetben derékszögű háromszög: elöl alacsony, hátul a legmagasabb). */
const FIN_STEPS = 5;
type Props = { hex: string; kind: Kind; base: number; top: number; color: string };

const poly = (ring: [number, number][], props: Props): GeoJSON.Feature<GeoJSON.Polygon, Props> => ({
  type: 'Feature',
  properties: props,
  geometry: { type: 'Polygon', coordinates: [ring] },
});

/**
 * A 3D nézet elemei: minden levegőben lévő géphez egy vonal a földtől a magasságáig, fölötte a test
 * (a típus alaprajza), a függőleges vezérsík, T-vezérsíknál a vízszintes vezérsík a tetején, helikopternél a rotorkorong.
 * A gép a képernyőn nagyjából ikon méretű marad. A vonalak elöl állnak, hogy a testek rájuk rajzolódjanak.
 */
export function buildPlane3D(
  planes: Iterable<Plane>,
  nowMs: number,
  o: {
    zoom: number;
    colorOf?: (hex: string) => IconColor | undefined;
    within?: { lat: number; lon: number; km: number };
    keep?: string;
    /** Keresés és szűrők: csak az illeszkedő gépek (a kiválasztott mindig). */
    filter?: (p: Plane) => boolean;
    /** A kamera: ha megvan, minden gép kap egy láthatatlan koppintási célt (`hit`) a lebegő képe alá. */
    cam?: Cam;
  },
): GeoJSON.FeatureCollection {
  const stems: GeoJSON.Feature[] = [];
  const parts: GeoJSON.Feature[] = [];
  const hits: GeoJSON.Feature[] = [];
  for (const p of planes) {
    if (p.onGround || p.altFt === undefined || !Number.isFinite(p.altFt)) continue;
    if (isNotAircraft(p)) continue;
    if (o.within && p.hex !== o.keep && distanceKm(p, o.within) > o.within.km) continue;
    if (o.filter && p.hex !== o.keep && !o.filter(p)) continue;
    const key = iconFor(p.type, p.category);
    const shape = SHAPES[key];
    const pos = posAt(p, nowMs);
    const mpp = metersPerPx(pos.lat, o.zoom);
    const halfM = planeHalfM(key, pos.lat, o.zoom);
    const track = p.track ?? 0;
    const h = Math.max(0, p.altFt) * 0.3048 * ALT_SCALE;
    const color = PLANE_COLOR_HEX[isEmergency(p.squawk) ? 'red' : (o.colorOf?.(p.hex) ?? 'def')] ?? PLANE_COLOR_HEX.def;
    const bodyTop = h + shape.thickness * halfM;
    const finTop = bodyTop + shape.finHeight * halfM;
    const side = Math.max(2 * mpp, 8);

    stems.push(poly(placeRing([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], pos.lat, pos.lon, 0, side), { hex: p.hex, kind: 'stem', base: 0, top: h, color }));
    parts.push(poly(placeRing(shape.body, pos.lat, pos.lon, track, halfM), { hex: p.hex, kind: 'body', base: h, top: bodyTop, color }));
    // Vezérsík lépcsőkben: a sáv elejétől a végéig egyre magasabb szeletek.
    const [front, back, w] = [shape.fin[0][1], shape.fin[2][1], shape.fin[1][0]];
    for (let i = 0; i < FIN_STEPS; i++) {
      const y0 = front + ((back - front) * i) / FIN_STEPS;
      const y1 = front + ((back - front) * (i + 1)) / FIN_STEPS;
      const slice: [number, number][] = [[-w, y0], [w, y0], [w, y1], [-w, y1]];
      const top = bodyTop + ((i + 1) / FIN_STEPS) * (finTop - bodyTop);
      parts.push(poly(placeRing(slice, pos.lat, pos.lon, track, halfM), { hex: p.hex, kind: 'fin', base: bodyTop, top, color }));
    }
    for (const e of shape.engines ?? []) {
      parts.push(poly(placeRing(e, pos.lat, pos.lon, track, halfM), { hex: p.hex, kind: 'engine', base: Math.max(0, h - shape.thickness * halfM * 0.9), top: h, color }));
    }
    for (const t of shape.thin ?? []) {
      parts.push(poly(placeRing(t, pos.lat, pos.lon, track, halfM), { hex: p.hex, kind: 'thin', base: h, top: h + shape.thickness * halfM * 0.35, color }));
    }
    if (shape.tailRotor) {
      parts.push(poly(placeRing(shape.tailRotor, pos.lat, pos.lon, track, halfM), { hex: p.hex, kind: 'tailrotor', base: h, top: h + shape.finHeight * halfM * 1.2, color }));
    }
    if (shape.tStab) {
      const thin = shape.thickness * halfM * 0.4;
      parts.push(poly(placeRing(shape.tStab, pos.lat, pos.lon, track, halfM), { hex: p.hex, kind: 'tstab', base: finTop, top: finTop + thin, color }));
    }
    if (o.cam) {
      const g = elevatedGroundPoint({ lat: pos.lat, lon: pos.lon, h }, o.cam);
      if (g) hits.push({ type: 'Feature', properties: { hex: p.hex, kind: 'hit', base: h, top: h, color }, geometry: { type: 'Point', coordinates: [g.lon, g.lat] } });
    }
    if (shape.rotor) {
      const r = bodyTop + shape.thickness * halfM * 0.3;
      parts.push(poly(circleRing(pos.lat, pos.lon, shape.rotor * halfM), { hex: p.hex, kind: 'rotor', base: r, top: r + Math.max(1, mpp), color }));
      for (const b of shape.blades ?? []) {
        parts.push(poly(placeRing(b, pos.lat, pos.lon, track, halfM), { hex: p.hex, kind: 'blade', base: r, top: r + Math.max(1, mpp) * 1.5, color }));
      }
    }
  }
  return { type: 'FeatureCollection', features: [...stems, ...parts, ...hits] };
}
