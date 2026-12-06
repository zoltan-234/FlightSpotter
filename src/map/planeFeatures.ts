import { ICON_SIZE_DP, iconFor } from '../data/aircraftIcon';
import { posAt } from '../data/deadReckoning';
import { isEmergency } from '../data/emergency';
import type { Plane } from '../data/types';
import type { IconColor } from './planeColor';
import { fmtAlt, type Units } from '../format/units';
import { distanceKm } from '../airport/geo';
import { DEFAULT_LABEL_PREFS, labelText, type LabelField } from '../settings/labelPrefs';

/** A `ground` 1, ha a gép a földön van (a réteg halványítja). */
export type PlaneFeatureProps = { hex: string; icon: string; size: number; rotate: number; label: string; ground: 0 | 1 };

/** Nem gép: a reptéri földi adók (TWR típus) és a felszíni járművek, akadályok (C kategória). */
export const isNotAircraft = (p: Plane): boolean => p.type === 'TWR' || !!p.category?.startsWith('C');

/** Földi gép csak egy nagy reptér ennyi km-es körén belül látszik. */
const GROUND_NEAR_KM = 5;

/** Láb → méter, 10 m-re kerekítve (a közös formázóval). */
export function formatAltitudeM(altFt?: number): string {
  if (altFt === undefined || !Number.isFinite(altFt)) return '';
  return fmtAlt(altFt, 'm');
}

export function buildPlaneFeatures(
  planes: Iterable<Plane>,
  nowMs: number,
  opts: {
    /** A közeli nagy repterek: a földi gép csak ezek 5 km-es körén belül látszik (üres vagy hiányzó: sehol). */
    groundNear?: { lat: number; lon: number }[];
    /** 3D nézet: a földi ikon a gép szürke árnyéka (vészhelyzetben piros marad). */
    shadow?: boolean;
    colorOf?: (hex: string) => IconColor | undefined;
    /** Csak ezen a körön belüli gépek (a nézet körül); a többit fölösleges 5 Hz-cel rajzolni. */
    within?: { lat: number; lon: number; km: number };
    /** Ez a gép mindig benne marad (a kiválasztott). */
    keep?: string;
    /** A feliratba kerülő mezők (Beállítások); alapból hívójel + magasság. */
    labelFields?: Record<LabelField, boolean>;
    /** A felirat mértékegysége (Beállítások). */
    units?: Units;
    /** Keresés és szűrők: csak az illeszkedő gépek (a kiválasztott mindig látszik). */
    filter?: (p: Plane) => boolean;
  },
): GeoJSON.FeatureCollection<GeoJSON.Point, PlaneFeatureProps> {
  const features: GeoJSON.Feature<GeoJSON.Point, PlaneFeatureProps>[] = [];
  for (const p of planes) {
    if (isNotAircraft(p)) continue;
    if (p.onGround && p.hex !== opts.keep && !(opts.groundNear ?? []).some((a) => distanceKm(p, a) <= GROUND_NEAR_KM)) continue;
    if (opts.within && p.hex !== opts.keep && distanceKm(p, opts.within) > opts.within.km) continue;
    if (opts.filter && p.hex !== opts.keep && !opts.filter(p)) continue;
    const key = iconFor(p.type, p.category);
    const pos = posAt(p, nowMs);
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [pos.lon, pos.lat] },
      properties: {
        hex: p.hex,
        // A földi gép nem kap szerep-színt: normál szín, vészhelyzetben piros.
        icon: `${key}-${isEmergency(p.squawk) ? 'red' : opts.shadow ? 'grey' : p.onGround ? 'def' : (opts.colorOf?.(p.hex) ?? 'def')}`,
        size: ICON_SIZE_DP[key],
        rotate: p.track ?? 0,
        label: labelText(p, opts.labelFields ?? DEFAULT_LABEL_PREFS.fields, opts.units),
        ground: p.onGround ? 1 : 0,
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

type PlaneFC = GeoJSON.FeatureCollection<GeoJSON.Point, PlaneFeatureProps>;

/**
 * Szétválogatás: a földi gépek külön rétegre kerülnek a reptér-ikonok alá (így a toronyra koppintás nyer),
 * a levegőben lévők felül maradnak (a reptér fölött átrepülő gép koppintható marad).
 */
export function splitByGround(fc: PlaneFC): { air: PlaneFC; ground: PlaneFC } {
  return {
    air: { type: 'FeatureCollection', features: fc.features.filter((f) => f.properties.ground === 0) },
    ground: { type: 'FeatureCollection', features: fc.features.filter((f) => f.properties.ground === 1) },
  };
}
