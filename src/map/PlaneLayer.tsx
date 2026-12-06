import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import type { IconColor } from './planeColor';
import type { Units } from '../format/units';
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { AppState } from 'react-native';
import type { Plane } from '../data/types';
import { buildPlaneFeatures, splitByGround } from './planeFeatures';
import { PLANE_IMAGES } from './planeImages';
import { COLOR_IDS, PALETTE, type ColorId, type LabelPrefs } from '../settings/labelPrefs';

/** Pozíciófrissítés üteme (5 Hz). */
const FRAME_MS = 200;
/** A 128 px-es ikonkép 1 dp-nek felel meg 1/128 méretnél (telefonon mérve). */
const ICON_DIVISOR = 128;

const empty = buildPlaneFeatures([], 0, {});
/** A földi gépek halványítása (ikon és felirat). */
const GROUND_OPACITY = 0.55;
const byGround = (full: number): unknown => ['case', ['==', ['get', 'ground'], 1], GROUND_OPACITY * full, full];

const LABEL_BG_SRC: Record<ColorId, number> = {
  white: require('../../assets/labels/bg-white.png'),
  yellow: require('../../assets/labels/bg-yellow.png'),
  orange: require('../../assets/labels/bg-orange.png'),
  red: require('../../assets/labels/bg-red.png'),
  pink: require('../../assets/labels/bg-pink.png'),
  purple: require('../../assets/labels/bg-purple.png'),
  blue: require('../../assets/labels/bg-blue.png'),
  teal: require('../../assets/labels/bg-teal.png'),
  green: require('../../assets/labels/bg-green.png'),
  grey: require('../../assets/labels/bg-grey.png'),
  black: require('../../assets/labels/bg-black.png'),
};
const LABEL_IMAGES = Object.fromEntries(COLOR_IDS.map((id) => [`label-bg-${id}`, LABEL_BG_SRC[id]]));

export function PlaneLayer(props: {
  planesRef: MutableRefObject<Map<string, Plane>>;
  /** Gépfeliratok (Beállítások). */
  labels: LabelPrefs;
  /** A közeli nagy repterek: körükben a földi gépek is látszanak. */
  groundNear?: { lat: number; lon: number }[];
  /** 3D nézet: a földi ikon szürke árnyék, és a feliratok elsőbbséget kapnak (ne tűnjenek el döntésnél). */
  mode3d?: boolean;
  onSelect?: (hex: string) => void;
  /** A gép ikonszíne (planeColor): katonai, le-/felszálló, helikopter, alap. */
  colorOf?: (hex: string) => IconColor | undefined;
  /** A rajzolt kör: a nézet középpontja és sugara. */
  within?: { lat: number; lon: number; km: number };
  keep?: string;
  /** A felirat mértékegysége (Beállítások). */
  units?: Units;
  /** Keresés és szűrők: csak az illeszkedő gépek rajzolódnak. */
  filter?: (p: Plane) => boolean;
}) {
  const { planesRef, labels } = props;
  const [data, setData] = useState(empty);
  const split = splitByGround(data);
  const colorOfRef = useRef(props.colorOf);
  colorOfRef.current = props.colorOf;
  const viewRef = useRef({ within: props.within, keep: props.keep, labelFields: props.labels.fields, units: props.units, filter: props.filter, groundNear: props.groundNear, shadow: props.mode3d });
  viewRef.current = { within: props.within, keep: props.keep, labelFields: props.labels.fields, units: props.units, filter: props.filter, groundNear: props.groundNear, shadow: props.mode3d };

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const frame = () => setData(buildPlaneFeatures(planesRef.current.values(), Date.now(), { colorOf: colorOfRef.current, ...viewRef.current }));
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
  }, [planesRef]);

  return (
    <>
      <Images images={PLANE_IMAGES} />
      <Images images={LABEL_IMAGES} />
      {/* A földi gépek a reptér-ikonok alatt: a toronyra koppintás a reptért nyitja meg. */}
      <PlaneSource id="planes-ground" beforeId="airports-heliport" data={split.ground} labels={labels} mode3d={props.mode3d} onSelect={props.onSelect} />
      <PlaneSource id="planes" data={split.air} labels={labels} mode3d={props.mode3d} onSelect={props.onSelect} />
    </>
  );
}

/** Egy gépréteg (ikon és felirat) a megadott adattal; a `beforeId` alá kerül a térkép rétegsorrendjében. */
function PlaneSource(props: {
  id: string;
  beforeId?: string;
  data: GeoJSON.FeatureCollection;
  labels: LabelPrefs;
  mode3d?: boolean;
  onSelect?: (hex: string) => void;
}) {
  const { labels, data } = props;
  return (
    <GeoJSONSource
      id={props.id}
      data={data}
      onPress={(e) => {
        const hex = e.nativeEvent.features?.[0]?.properties?.hex;
        if (typeof hex === 'string') {
          e.stopPropagation();
          props.onSelect?.(hex);
        }
      }}
    >
      <Layer
        id={`${props.id}-symbols`}
        beforeId={props.beforeId}
        type="symbol"
        layout={{
          'icon-image': ['get', 'icon'],
          'icon-size': ['/', ['get', 'size'], ICON_DIVISOR],
          'icon-rotate': ['get', 'rotate'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        }}
        paint={{ 'icon-opacity': byGround(props.mode3d ? 0.6 : 1) as number }}
      />
      {labels.enabled && (
        <Layer
          id={`${props.id}-labels`}
          beforeId={props.beforeId}
          type="symbol"
          filter={['!=', ['get', 'label'], '']}
          layout={{
            'text-field': ['get', 'label'],
            // A stílus szervere csak ezt a betűtípust adja; az alapértelmezett 404-et ad.
            'text-font': ['Noto Sans Regular'],
            'text-size': 10,
            'text-anchor': 'left',
            'text-offset': [1.2, -1],
            'text-justify': 'left',
            // 3D-ben a térkép saját feliratai (települések) döntésnél kiszorítanák a gépfeliratokat.
            'text-allow-overlap': !!props.mode3d,
            'text-ignore-placement': !!props.mode3d,
            // A szöveg és a háttér együtt látszik vagy együtt tűnik el (ne maradjon üres doboz).
            'text-optional': false,
            'icon-optional': false,
            // A háttér mindig be van állítva (kikapcsolva átlátszó), így váltáskor nem marad régi érték a natív rétegen.
            'icon-image': `label-bg-${labels.bgColor}`,
            'icon-text-fit': 'both',
            'icon-text-fit-padding': [2, 4, 2, 4],
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          }}
          paint={{
            'text-color': PALETTE[labels.textColor],
            'text-opacity': byGround(1) as number,
            'text-halo-color': '#000000',
            'text-halo-width': labels.bg ? 0 : 1,
            'icon-opacity': (labels.bg ? byGround(labels.bgOpacity) : 0) as number,
          }}
        />
      )}
    </GeoJSONSource>
  );
}
