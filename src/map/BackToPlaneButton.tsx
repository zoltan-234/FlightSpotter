import { Pressable, StyleSheet, View } from 'react-native';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { Theme } from '../theme/tokens';

/** Kör alakú célkereszt: követés közben, ha a térképet elhúztad, visszavisz a géphez (és folytatja a követést). */
export function BackToPlaneButton(props: { onPress(): void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel="Vissza a géphez"
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
    >
      <View style={styles.ring} />
      <View style={[styles.tick, styles.tickTop]} />
      <View style={[styles.tick, styles.tickBottom]} />
      <View style={[styles.tickH, styles.tickLeft]} />
      <View style={[styles.tickH, styles.tickRight]} />
      <View style={styles.dot} />
    </Pressable>
  );
}

const SIZE = 52;
const RING = 24;
const makeStyles = (t: Theme) =>
  StyleSheet.create({
    btn: {
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      backgroundColor: t.accentBg,
      borderWidth: 1,
      borderColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.6 },
    ring: { position: 'absolute', width: RING, height: RING, borderRadius: RING / 2, borderWidth: 2, borderColor: t.accentText },
    tick: { position: 'absolute', width: 2, height: 9, backgroundColor: t.accentText },
    tickTop: { top: (SIZE - RING) / 2 - 6 },
    tickBottom: { bottom: (SIZE - RING) / 2 - 6 },
    tickH: { position: 'absolute', width: 9, height: 2, backgroundColor: t.accentText },
    tickLeft: { left: (SIZE - RING) / 2 - 6 },
    tickRight: { right: (SIZE - RING) / 2 - 6 },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.accentText },
  });
