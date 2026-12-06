import type { IconKey } from '../data/aircraftIcon';

type Pt = [number, number];

/**
 * Egy típus 3D formája felülnézetben. Egység: fél fesztáv (helikopternél a rotor sugara), orral +y felé.
 * - body: a test alaprajza (törzs, szárny, alacsony vízszintes vezérsík), zárt sokszög;
 * - fin: a függőleges vezérsík alaprajza (keskeny csík a törzs végén), `finHeight` magasra emelve;
 * - tStab: T-vezérsík – a vízszintes vezérsík a függőleges tetején;
 * - thickness: a test vastagsága; rotor: a rotorkorong sugara (csak helikopter).
 */
export type Shape = {
  body: Pt[];
  fin: Pt[];
  finHeight: number;
  thickness: number;
  tStab?: Pt[];
  rotor?: number;
  /** A test alá lógó részek: hajtóművek, helikopternél a talpak. */
  engines?: Pt[][];
  /** Vékonyabb részek a test szintjén (helikopter farokrúdja, kis vízszintes vezérsíkja). */
  thin?: Pt[][];
  /** Helikopter farokrotorja: függőleges lap a farok oldalán. */
  tailRotor?: Pt[];
  /** Helikopter rotorlapátjai a rotor síkjában. */
  blades?: Pt[][];
};

/** A jobb oldali félkörvonalból (az orrtól a farokig, x ≥ 0) a teljes, tükrözött körvonal. */
function mirror(half: Pt[]): Pt[] {
  const left = half
    .slice(1, -1)
    .reverse()
    .map(([x, y]) => [-x, y] as Pt);
  return [...half, ...left];
}

const finStrip = (front: number, back: number, w = 0.02): Pt[] => [
  [-w, front],
  [w, front],
  [w, back],
  [-w, back],
];

/** Nyilazott szárnyú sugárhajtású: w a törzs fél szélessége. */
function jet(w: number): Pt[] {
  return mirror([
    [0, 1.0],
    [w * 0.7, 0.9],
    [w, 0.75],
    [w, 0.25],
    [1.0, -0.2],
    [1.0, -0.32],
    [w, -0.05],
    [w, -0.68],
    [0.38, -0.86],
    [0.38, -0.94],
    [w * 0.7, -0.9],
    [0, -0.97],
  ]);
}

/** Hajtómű: téglalap a megadott helyen (x a középvonaltól, elöl yFront, hossz, fél szélesség). */
const eng = (x: number, yFront: number, len: number, w: number): Pt[] => [
  [x - w, yFront],
  [x + w, yFront],
  [x + w, yFront - len],
  [x - w, yFront - len],
];
const pair = (x: number, yFront: number, len: number, w: number): Pt[][] => [eng(x, yFront, len, w), eng(-x, yFront, len, w)];

/** Rotorlapát a középpontból kifelé, a megadott szögben (0°: előre). */
const blade = (deg: number, len: number, w: number): Pt[] => {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const rot = ([x, y]: Pt): Pt => [x * c + y * s, -x * s + y * c];
  return ([[-w, 0], [w, 0], [w, len], [-w, len]] as Pt[]).map(rot);
};

/** Ellipszis (helikopter kabinja). */
const ellipse = (cy: number, rx: number, ry: number, n = 16): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return [rx * Math.sin(a), cy + ry * Math.cos(a)] as Pt;
  });

const tTailStab = (y: number, span: number): Pt[] =>
  mirror([
    [0, y + 0.02],
    [span, y - 0.03],
    [span, y - 0.1],
    [0, y - 0.08],
  ]);

export const SHAPES: Record<IconKey, Shape> = {
  a320: { body: jet(0.08), fin: finStrip(-0.62, -0.97), finHeight: 0.3, thickness: 0.1, engines: pair(0.34, 0.24, 0.2, 0.045) },
  b737: { body: jet(0.08), fin: finStrip(-0.6, -0.97), finHeight: 0.3, thickness: 0.1, engines: pair(0.33, 0.24, 0.19, 0.05) },
  b777: { body: jet(0.1), fin: finStrip(-0.6, -0.97, 0.025), finHeight: 0.33, thickness: 0.11, engines: pair(0.33, 0.26, 0.22, 0.065) },
  b747: { body: jet(0.11), fin: finStrip(-0.6, -0.97, 0.025), finHeight: 0.35, thickness: 0.12, engines: [...pair(0.3, 0.24, 0.18, 0.045), ...pair(0.58, 0.1, 0.17, 0.04)] },
  a380: { body: jet(0.13), fin: finStrip(-0.58, -0.97, 0.03), finHeight: 0.35, thickness: 0.14, engines: [...pair(0.3, 0.25, 0.18, 0.05), ...pair(0.56, 0.12, 0.17, 0.045)] },
  regional: {
    // Hátsó hajtóműves, T-vezérsíkos regionális gép (CRJ-jelleg); a vízszintes vezérsík fent.
    body: mirror([
      [0, 1.0],
      [0.05, 0.9],
      [0.07, 0.7],
      [0.07, 0.2],
      [1.0, -0.12],
      [1.0, -0.24],
      [0.07, -0.02],
      [0.07, -0.5],
      [0.16, -0.55],
      [0.16, -0.68],
      [0.06, -0.7],
      [0, -0.95],
    ]),
    fin: finStrip(-0.66, -0.96),
    finHeight: 0.3,
    thickness: 0.1,
    tStab: tTailStab(-0.86, 0.33),
    engines: pair(0.13, -0.45, 0.17, 0.045),
  },
  bizjet: {
    body: mirror([
      [0, 1.0],
      [0.05, 0.88],
      [0.07, 0.6],
      [0.07, 0.15],
      [1.0, -0.15],
      [1.0, -0.26],
      [0.07, -0.05],
      [0.07, -0.45],
      [0.18, -0.5],
      [0.18, -0.64],
      [0.06, -0.66],
      [0, -0.95],
    ]),
    fin: finStrip(-0.62, -0.96),
    finHeight: 0.34,
    thickness: 0.09,
    tStab: tTailStab(-0.86, 0.36),
    engines: pair(0.12, -0.4, 0.16, 0.04),
  },
  turboprop: {
    // Egyenes szárny, T-vezérsík (ATR, Dash 8).
    body: mirror([
      [0, 1.0],
      [0.06, 0.88],
      [0.07, 0.25],
      [1.0, 0.2],
      [1.0, 0.05],
      [0.07, 0.03],
      [0.05, -0.8],
      [0, -0.9],
    ]),
    fin: finStrip(-0.66, -0.9),
    finHeight: 0.3,
    thickness: 0.09,
    tStab: tTailStab(-0.8, 0.34),
    engines: pair(0.32, 0.38, 0.32, 0.05),
  },
  cessna: {
    // Felsőszárnyas, egyenes szárny elöl, alacsony vízszintes vezérsík.
    body: mirror([
      [0, 1.0],
      [0.09, 0.85],
      [0.1, 0.48],
      [1.0, 0.48],
      [1.0, 0.28],
      [0.1, 0.28],
      [0.05, -0.55],
      [0.36, -0.6],
      [0.36, -0.76],
      [0.04, -0.76],
      [0, -0.8],
    ]),
    fin: finStrip(-0.5, -0.8, 0.018),
    finHeight: 0.26,
    thickness: 0.12,
  },
  glider: {
    // Nagyon hosszú, keskeny szárny, vékony törzs, T-vezérsík.
    body: mirror([
      [0, 0.75],
      [0.035, 0.6],
      [0.04, 0.3],
      [1.0, 0.24],
      [1.0, 0.17],
      [0.04, 0.15],
      [0.025, -0.62],
      [0, -0.66],
    ]),
    fin: finStrip(-0.5, -0.66, 0.012),
    finHeight: 0.16,
    thickness: 0.05,
    tStab: tTailStab(-0.58, 0.16),
  },
  heli: {
    // Tojás alakú kabin, keskenyedő farokrúd kis vízszintes vezérsíkkal, függőleges vezérsík és farokrotor;
    // alul két talp; fölül négy rotorlapát (X alakban) és a halványan látszó rotorkör.
    body: ellipse(0.12, 0.24, 0.44),
    thin: [
      [
        [-0.06, -0.2],
        [0.06, -0.2],
        [0.03, -1.02],
        [-0.03, -1.02],
      ],
      [
        [-0.2, -0.76],
        [0.2, -0.76],
        [0.2, -0.84],
        [-0.2, -0.84],
      ],
    ],
    fin: finStrip(-0.86, -1.04, 0.018),
    finHeight: 0.3,
    thickness: 0.32,
    tailRotor: [
      [0.04, -0.88],
      [0.065, -0.88],
      [0.065, -1.06],
      [0.04, -1.06],
    ],
    engines: [eng(0.2, 0.42, 0.66, 0.02), eng(-0.2, 0.42, 0.66, 0.02)],
    blades: [45, 135, 225, 315].map((d) => blade(d, 0.95, 0.035)),
    rotor: 0.95,
  },
};

const M_PER_DEG_LAT = 110_574;
const mPerDegLon = (lat: number) => Math.max(1, 111_320 * Math.cos((lat * Math.PI) / 180));

/** Egységnyi alakzat a gép helyére, irányába forgatva, méterre skálázva: zárt GeoJSON-gyűrű `[lon, lat]` pontokkal. */
export function placeRing(ring: Pt[], lat: number, lon: number, trackDeg: number, halfM: number): Pt[] {
  const r = (trackDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const kLon = mPerDegLon(lat);
  const pts = ring.map(([x, y]): Pt => {
    // Az óramutató járásával forgat (0° észak, 90° kelet).
    const dx = (x * cos + y * sin) * halfM;
    const dy = (-x * sin + y * cos) * halfM;
    return [lon + dx / kLon, lat + dy / M_PER_DEG_LAT];
  });
  return [...pts, pts[0]];
}

/** Kör a pont körül (rotorkorong). */
export function circleRing(lat: number, lon: number, radiusM: number, n = 20): Pt[] {
  const unit: Pt[] = Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return [Math.cos(a), Math.sin(a)];
  });
  return placeRing(unit, lat, lon, 0, radiusM);
}
