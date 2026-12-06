import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { RainLayer } from './RainLayer';

/**
 * Kis, nem mozgatható radar-előnézet a hely körül (a legfrissebb csapadékképpel).
 * Fölötte átlátszó gomb: koppintásra a weather.com radarja nyílik (a térkép maga nem kapja meg az érintést).
 */
export function RadarPreview(props: { lat: number; lon: number; tileUrl: string | null; onOpen(): void }) {
  const { theme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.box}>
      <Map
        key={`${props.lat},${props.lon}`}
        style={StyleSheet.absoluteFill}
        mapStyle={theme.mapStyle}
        dragPan={false}
        touchZoom={false}
        doubleTapZoom={false}
        touchRotate={false}
        touchPitch={false}
        compass={false}
        logo={false}
        attribution={false}
        scaleBar={false}
      >
        <Camera initialViewState={{ center: [props.lon, props.lat], zoom: 6 }} />
        <RainLayer id="rain-preview" tileUrl={props.tileUrl} />
        <Marker id="weather-here" lngLat={[props.lon, props.lat]}>
          <View style={styles.dot} />
        </Marker>
      </Map>
      <Pressable
        style={({ pressed }) => [StyleSheet.absoluteFill, styles.overlay, pressed && styles.pressed]}
        onPress={props.onOpen}
        accessibilityRole="link"
        accessibilityLabel="Radar megnyitása a weather.com-on"
      >
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Radar a weather.com-on ↗</Text>
        </View>
      </Pressable>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: { height: 160, borderRadius: 14, overflow: 'hidden', backgroundColor: t.mapBase, borderWidth: 1, borderColor: t.border },
    overlay: { justifyContent: 'flex-end', alignItems: 'flex-start', padding: 10 },
    pressed: { backgroundColor: 'rgba(0,0,0,0.15)' },
    badge: { backgroundColor: t.surface, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: t.border },
    badgeText: { color: t.accent, fontSize: 13, fontWeight: '600' },
    dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: t.accent, borderWidth: 2, borderColor: '#FFFFFF' },
  });
