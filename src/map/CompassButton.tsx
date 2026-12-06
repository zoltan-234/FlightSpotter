import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/ThemeProvider';
import { compassState } from './compass';

/** Iránytű: csak elforgatott térképnél látszik; megnyomásra visszaáll északra. */
export function CompassButton({ bearing, onReset }: { bearing: number; onReset: () => void }) {
  const styles = useThemedStyles(makeStyles);
  const { visible, needleDeg } = compassState(bearing);
  if (!visible) return null;
  return (
    <Pressable
      onPress={onReset}
      accessibilityRole="button"
      accessibilityLabel="Térkép visszaforgatása északra"
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
    >
      <View style={[styles.needle, { transform: [{ rotate: `${needleDeg}deg` }] }]}>
        <View style={styles.north} />
        <View style={styles.south} />
      </View>
      <Text style={styles.n}>É</Text>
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
  pressed: { opacity: 0.6 },
  needle: { width: 8, height: 30, alignItems: 'center' },
  north: {
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderBottomWidth: 15,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: t.emergency,
  },
  south: {
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderTopWidth: 15,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: t.textMuted,
  },
  n: { position: 'absolute', top: 2, fontSize: 9, fontWeight: '700', color: t.text },
});
