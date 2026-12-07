import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import { useMemo } from 'react';
import type { Airport } from '../config/airports';
import { findAnyAirport, WORLD_AIRPORTS } from '../config/worldAirports';
import { useTheme } from '../theme/ThemeProvider';
import { airportCell, airportsAround, buildAirportFeatures, buildSelectedFeature, indexAirports } from './airportFeatures';

const IMAGES = {
  'airport-tower': require('../../assets/airports/tower.png'),
  'airport-tower-selected': require('../../assets/airports/tower-selected.png'),
  'airport-small': require('../../assets/airports/small.png'),
  'airport-heliport': require('../../assets/airports/heliport.png'),
};

/** Ettől a nagyítástól látszik az adott típus (a jóváhagyott terv szerint). */
const MINZOOM = { large: 3, medium: 7, small: 9, heliport: 11 } as const;

/**
 * A 71 000 reptér egyszerre túl nagy a térképnek (kb. 10 MB GeoJSON, induláskor másodpercekre lefoglalta a JS-szálat):
 * a nagyok mindig, a többi csak a látott környékről megy át. Az index egyszer épül fel.
 */
let index: ReturnType<typeof indexAirports> | null = null;
const getIndex = () => (index ??= indexAirports(WORLD_AIRPORTS));

const LABEL_LAYOUT = {
  'text-field': ['get', 'label'] as ['get', string],
  'text-font': ['Noto Sans Regular'],
  'text-size': 10,
  'text-anchor': 'left' as const,
  'text-offset': [1.1, 0] as [number, number],
  'text-optional': true,
};

/** Repterek a térképen; koppintásra visszaadja a repteret. A gépek ALÁ kell tenni. */
export function AirportLayer({
  center,
  selected,
  onSelect,
}: {
  /** A térkép közepe: ennek a környékéről kerülnek a térképre a kisebb repterek. */
  center: { lat: number; lon: number };
  selected: Airport | null;
  /** A koppintás helyével: a hívó eldöntheti, hogy egy mellette álló földi gép közelebb volt-e. */
  onSelect: (a: Airport, tap: { lat: number; lon: number }) => void;
}) {
  const cell = airportCell(center.lat, center.lon);
  const all = useMemo(
    () => buildAirportFeatures(airportsAround(getIndex(), { lat: cell.lat, lon: cell.lon })),
    [cell.lat, cell.lon],
  );
  const sel = useMemo(() => buildSelectedFeature(selected), [selected]);
  const { theme } = useTheme();
  const labelPaint = useMemo(
    () => ({ 'text-color': theme.mapLabel, 'text-halo-color': theme.mapHalo, 'text-halo-width': 1 }),
    [theme],
  );

  return (
    <>
      <Images images={IMAGES} />
      <GeoJSONSource
        id="airports"
        data={all}
        onPress={(e) => {
          const icao = e.nativeEvent.features?.[0]?.properties?.icao;
          const a = typeof icao === 'string' ? findAnyAirport(icao) : undefined;
          if (a) {
            e.stopPropagation();
            const [lon, lat] = e.nativeEvent.lngLat;
            onSelect(a, { lat, lon });
          }
        }}
      >
        <Layer
          id="airports-heliport"
          type="symbol"
          minzoom={MINZOOM.heliport}
          filter={['==', ['get', 'kind'], 'heliport']}
          layout={{ 'icon-image': 'airport-heliport', 'icon-size': 0.42, 'icon-allow-overlap': true }}
        />
        <Layer
          id="airports-small"
          type="symbol"
          minzoom={MINZOOM.small}
          filter={['==', ['get', 'kind'], 'small']}
          layout={{ 'icon-image': 'airport-small', 'icon-size': 0.42, 'icon-allow-overlap': true }}
        />
        <Layer
          id="airports-medium"
          type="symbol"
          minzoom={MINZOOM.medium}
          filter={['==', ['get', 'kind'], 'medium']}
          layout={{ 'icon-image': 'airport-tower', 'icon-size': 0.42, 'icon-allow-overlap': true, ...LABEL_LAYOUT }}
          paint={labelPaint}
        />
        <Layer
          id="airports-large"
          type="symbol"
          minzoom={MINZOOM.large}
          filter={['==', ['get', 'kind'], 'large']}
          layout={{ 'icon-image': 'airport-tower', 'icon-size': 0.5, 'icon-allow-overlap': true, ...LABEL_LAYOUT }}
          paint={labelPaint}
        />
      </GeoJSONSource>
      <GeoJSONSource id="airport-selected" data={sel}>
        <Layer
          id="airport-selected-icon"
          type="symbol"
          layout={{ 'icon-image': 'airport-tower-selected', 'icon-size': 0.62, 'icon-allow-overlap': true, 'icon-ignore-placement': true }}
        />
      </GeoJSONSource>
    </>
  );
}
