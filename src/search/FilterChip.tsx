import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/ThemeProvider';

/** Jól látható címke fent, amíg szűrő aktív: mi van bekapcsolva és hány gép maradt; ✕ mindet kikapcsolja. */
export function FilterChip(props: { text: string; count: number; onPress(): void; onClear(): void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={props.onPress}
        accessibilityRole="button"
        accessibilityLabel={`Szűrő aktív: ${props.text}, ${props.count} gép. Koppints a módosításhoz`}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <Text style={styles.text} numberOfLines={1}>
          Szűrő aktív: {props.text} · {props.count} gép
        </Text>
      </Pressable>
      <Pressable
        onPress={props.onClear}
        accessibilityRole="button"
        accessibilityLabel="Szűrők kikapcsolása"
        hitSlop={4}
        style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
      >
        <Text style={styles.clearText}>✕</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: t.warnBg,
    borderColor: t.warn,
    borderWidth: 1,
    borderRadius: 22,
    minHeight: 44,
    paddingLeft: 14,
    maxWidth: '100%',
  },
  body: { flexShrink: 1, minHeight: 44, justifyContent: 'center' },
  text: { color: t.warnText, fontSize: 14, fontWeight: '700' },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  clearText: { color: t.text, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
