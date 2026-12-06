import { Layer, RasterSource } from '@maplibre/maplibre-react-native';

/**
 * Csapadékradar (RainViewer) áttetsző rétegként. Az ingyenes adat a 7-es nagyításig részletes,
 * nagyobb nagyításon a MapLibre a 7-es képet nagyítja. A `beforeId` alá kerül: a gépek, útvonalak
 * és reptérjelek fölötte maradnak. Új képkockánál a forrás cserélődik (a `key` a csempe-URL).
 */
export function RainLayer(props: { tileUrl: string | null; id?: string; beforeId?: string }) {
  if (!props.tileUrl) return null;
  const id = props.id ?? 'rain';
  return (
    <RasterSource key={props.tileUrl} id={id} tiles={[props.tileUrl]} tileSize={256} maxzoom={7}>
      <Layer
        id={`${id}-layer`}
        type="raster"
        beforeId={props.beforeId}
        paint={{ 'raster-opacity': 0.6, 'raster-fade-duration': 0 }}
      />
    </RasterSource>
  );
}
