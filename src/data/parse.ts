import type { RawPlane } from './types';

type Obj = Record<string, unknown>;

/** Ennél gyorsabban a földön nem halad gép (a nekifutás is lassabb): a „ground” jelzés ilyenkor hibás. */
const GROUND_MAX_KT = 220;

const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;
const str = (v: unknown): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t === '' ? undefined : t;
};

function parseOne(a: unknown): RawPlane | null {
  if (typeof a !== 'object' || a === null) return null;
  const o = a as Obj;
  const hex = str(o.hex);
  const lat = num(o.lat);
  const lon = num(o.lon);
  if (!hex || lat === undefined || lon === undefined) return null;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null; // hibás adat: a térképre sem kerülhet

  const onGround = o.alt_baro === 'ground' && !((num(o.gs) ?? 0) > GROUND_MAX_KT);
  const altFt = onGround ? undefined : num(o.alt_baro) ?? num(o.alt_geom);
  const dbFlags = num(o.dbFlags);

  return {
    hex,
    callsign: str(o.flight),
    reg: str(o.r),
    type: str(o.t),
    category: str(o.category),
    lat,
    lon,
    altFt,
    onGround,
    gsKt: num(o.gs),
    track: num(o.track) ?? num(o.true_heading),
    vrateFpm: num(o.baro_rate) ?? num(o.geom_rate),
    squawk: str(o.squawk),
    dbMil: dbFlags !== undefined && (dbFlags & 1) === 1,
    seenPosS: num(o.seen_pos) ?? 0,
    desc: str(o.desc),
    iasKt: num(o.ias),
    tasKt: num(o.tas),
    mach: num(o.mach),
    navAltFt: num(o.nav_altitude_mcp),
    navHeading: num(o.nav_heading),
    windDir: num(o.wd),
    windKt: num(o.ws),
    oatC: num(o.oat),
    seenS: num(o.seen),
  };
}

/** ADS-B Exchange-kompatibilis „v2” válasz validálása. Megbízhatatlan bemenet. */
export function parseAircraftResponse(json: unknown): RawPlane[] {
  if (typeof json !== 'object' || json === null) return [];
  const o = json as Obj;
  const list = Array.isArray(o.ac) ? o.ac : Array.isArray(o.aircraft) ? o.aircraft : [];
  const out: RawPlane[] = [];
  for (const a of list) {
    const p = parseOne(a);
    if (p) out.push(p);
  }
  return out;
}
