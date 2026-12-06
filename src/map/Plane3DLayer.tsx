import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { AppState } from 'react-native';
import type { Plane } from '../data/types';
import type { IconColor } from './planeColor';
import { buildPlane3D } from './plane3dFeatures';
import type { Cam } from './elevatedHit';

/** Ugyanaz az ütem, mint a 2D gépréteg (5 Hz). */
const FRAME_MS = 200;
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

const KINDS = ['stem', 'engine', 'thin', 'body', 'fin', 'tstab', 'tailrotor', 'rotor', 'blade'] as const;
// A rotorkör csak halvány pára, a lapátok adják a helikopter jellegét.
const opacityOf = (kind: string) => (kind === 'stem' ? 0.55 : kind === 'rotor' ? 0.12 : kind === 'tailrotor' ? 0.6 : 0.95);
/** Rétegenként egyszer felépített festés és szűrő (ne küldje újra a natív oldalnak minden rajzoláskor). */
const LAYERS = KINDS.map((kind) => ({
  kind,
  filter: ['==', ['get', 'kind'], kind],
  paint: {
    'fill-extrusion-color': kind === 'stem' ? '#9AA5B1' : ['get', 'color'],
    'fill-extrusion-base': ['get', 'base'],
    'fill-extrusion-height': ['get', 'top'],
    'fill-extrusion-opacity': opacityOf(kind),
  },
}));

const HIT_FILTER = ['==', ['get', 'kind'], 'hit'];
// Láthatatlan, de koppintható (a telefonon ellenőrizve: pontosan a lebegő gépek alá esik).
const HIT_PAINT = { 'circle-radius': 22, 'circle-color': '#000000', 'circle-opacity': 0, 'circle-pitch-alignment': 'viewport' };

/**
 * 3D nézet: a gépek kiemelt formái a magasságukban, vonallal a földig. Csak 3D módban van a térképen;
 * a rajzolás az 5 Hz-es ütemben, egy GeoJSON-forrásban történik (nincs React-újrarajzolás gépenként), háttérben áll.
 */
export function Plane3DLayer(props: {
  planesRef: MutableRefObject<Map<string, Plane>>;
  /** A térkép élő nagyítása (csípés közben is frissül), refen át: minden rajzolás a mostanit használja. */
  zoomRef: MutableRefObject<number | undefined>;
  colorOf?: (hex: string) => IconColor | undefined;
  within?: { lat: number; lon: number; km: number };
  keep?: string;
  filter?: (p: Plane) => boolean;
  /** A kamera (döntés, irány, nagyítás, képernyőmagasság): a lebegő gépek koppintási céljához. */
  cam?: Cam;
  onSelect?: (hex: string) => void;
}) {
  const [data, setData] = useState(EMPTY);
  const ref = useRef(props);
  ref.current = props;

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const frame = () => {
      const p = ref.current;
      setData(buildPlane3D(p.planesRef.current.values(), Date.now(), { zoom: p.zoomRef.current ?? 9, colorOf: p.colorOf, within: p.within, keep: p.keep, filter: p.filter, cam: p.cam && { ...p.cam, zoom: p.zoomRef.current ?? p.cam.zoom } }));
    };
    const start = () => {
      if (!timer) timer = setInterval(frame, FRAME_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    frame();
    start();
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      stop();
      sub.remove();
    };
  }, []);

  return (
    <GeoJSONSource
      id="planes-3d"
      data={data}
      onPress={(e) => {
        const hex = e.nativeEvent.features?.[0]?.properties?.hex;
        if (typeof hex === 'string') {
          e.stopPropagation();
          ref.current.onSelect?.(hex);
        }
      }}
    >
      {LAYERS.map((l) => (
        <Layer
          key={l.kind}
          id={`planes-3d-${l.kind}`}
          type="fill-extrusion"
          // Rögzített sorrend: a 3D formák a 2D árnyék és a feliratok alatt (a feliratok olvashatók, a koppintás kiszámítható).
          beforeId="planes-symbols"
          filter={l.filter as never}
          paint={l.paint as never}
        />
      ))}
      {/* A lebegő gép koppintási célja: láthatatlan kör a földön ott, ahol a gép a képernyőn látszik; legfelül, hogy ez kapja a koppintást. */}
      <Layer
        id="planes-3d-hit"
        type="circle"
        filter={HIT_FILTER as never}
        paint={HIT_PAINT as never}
      />
    </GeoJSONSource>
  );
}
