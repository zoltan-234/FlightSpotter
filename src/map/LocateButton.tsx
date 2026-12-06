import * as Location from 'expo-location';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { getPositionWithTimeout } from './locate';

const LOCATE_TIMEOUT_MS = 15_000;

type Props = {
  onLocated: (pos: { lat: number; lon: number }) => void;
  onPermission: (granted: boolean) => void;
  onMessage: (msg: string) => void;
};

/** „Saját hely” gomb: engedélyt kér, majd a GPS-helyre ugratja a térképet. */
export function LocateButton({ onLocated, onPermission, onMessage }: Props) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [busy, setBusy] = useState(false);

  async function locate() {
    if (busy) return;
    setBusy(true);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      onPermission(granted);
      if (!granted) {
        onMessage('Helyengedély nélkül nem tudok odaugrani.');
        return;
      }
      const pos = await getPositionWithTimeout(
        {
          last: () => Location.getLastKnownPositionAsync({ maxAge: 60_000 }),
          current: () => Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        },
        LOCATE_TIMEOUT_MS,
      );
      onLocated(pos);
    } catch {
      onMessage('Nem sikerült meghatározni a helyed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      onPress={locate}
      accessibilityRole="button"
      accessibilityLabel="Saját hely"
      accessibilityState={{ busy }}
      style={({ pressed }) => [styles.btn, (pressed || busy) && styles.dim]}
    >
      {busy ? (
        <ActivityIndicator color={t.userLocation} />
      ) : (
        <View style={styles.icon}>
          <View style={styles.ring} />
          <View style={styles.core} />
        </View>
      )}
    </Pressable>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  btn: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.6 },
  icon: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: t.userLocation,
  },
  core: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.userLocation },
});
