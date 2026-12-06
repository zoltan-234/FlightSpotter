import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import { useEffect, useState, type MutableRefObject } from 'react';
import { AppState } from 'react-native';
import type { Plane } from '../data/types';
import { useTheme } from '../theme/ThemeProvider';
import { buildRouteFeatures } from './routeFeatures';

const FRAME_MS = 200;
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/**
 * A kiválasztott gép kiemelése és útvonala. A gépréteggel azonos ütemben (5 Hz)
 * számol, hogy a kiemelés együtt mozogjon az ikonnal. A gépréteg ALÁ kell tenni.
 */
export function RouteLayer(props: {
  planesRef: MutableRefObject<Map<string, Plane>>;
  hex: string | null;
  dest?: { lat: number; lon: number };
  /** A megtett út (nyomvonal) rajzolása (Beállítások). */
  showTrail?: boolean;
  /** 3D nézet: nincs kiemelő kör. */
  mode3d?: boolean;
}) {
  const { planesRef, hex, dest } = props;
  const showTrail = props.showTrail ?? true;
  const halo = !props.mode3d;
  const { theme: t } = useTheme();
  const [data, setData] = useState(EMPTY);
  const destLat = dest?.lat;
  const destLon = dest?.lon;

  useEffect(() => {
    if (!hex) {
      setData(EMPTY);
      return;
    }
    const d = destLat !== undefined && destLon !== undefined ? { lat: destLat, lon: destLon } : undefined;
    let timer: ReturnType<typeof setInterval> | null = null;
    const frame = () => {
      const p = planesRef.current.get(hex);
      setData(p ? buildRouteFeatures(p, Date.now(), d, { trail: showTrail, halo }) : EMPTY);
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
  }, [planesRef, hex, destLat, destLon, showTrail, halo]);

  return (
    <GeoJSONSource id="route" data={data}>
      <Layer
        id="route-remaining"
        type="line"
        filter={['==', ['get', 'kind'], 'remaining']}
        layout={{ 'line-cap': 'round' }}
        paint={{ 'line-color': t.routeLine, 'line-width': 2.5, 'line-dasharray': [2, 2] }}
      />
      <Layer
        id="route-trail"
        type="line"
        filter={['==', ['get', 'kind'], 'trail']}
        layout={{ 'line-cap': 'round', 'line-join': 'round' }}
        paint={{ 'line-color': t.trail, 'line-width': 3 }}
      />
      <Layer
        id="route-halo"
        type="circle"
        filter={['==', ['get', 'kind'], 'halo']}
        paint={{
          'circle-radius': 22,
          'circle-color': t.trail,
          'circle-opacity': 0.15,
          'circle-stroke-color': t.trail,
          'circle-stroke-width': 1.5,
        }}
      />
    </GeoJSONSource>
  );
}
