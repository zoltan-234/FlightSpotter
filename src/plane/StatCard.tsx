import { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { AviationStat } from './aviationStats';

const MONO = 'monospace';
const HALF_FLIP_MS = 120;

/**
 * Adatkártya: elöl légiforgalmi rövidítés és mértékegység, koppintásra megfordul,
 * hátul magyarul és érthető mértékegységgel, egy ⓘ gombbal a magyarázathoz.
 */
export function StatCard({ stat, onInfo }: { stat: AviationStat; onInfo: (s: AviationStat) => void }) {
  const styles = useThemedStyles(makeStyles);
  const [back, setBack] = useState(false);
  const turn = useRef(new Animated.Value(0)).current;

  const flip = () => {
    Animated.timing(turn, { toValue: 1, duration: HALF_FLIP_MS, useNativeDriver: true }).start(() => {
      setBack((b) => !b);
      Animated.timing(turn, { toValue: 0, duration: HALF_FLIP_MS, useNativeDriver: true }).start();
    });
  };
  const rotateY = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] });

  return (
    <Animated.View style={[styles.wrap, { transform: [{ perspective: 600 }, { rotateY }] }]}>
      <Pressable
        onPress={flip}
        accessibilityRole="button"
        accessibilityLabel={back ? `${stat.backLabel}: ${stat.back}` : `${stat.abbr}: ${stat.front}`}
        accessibilityHint={back ? 'Koppints a légiforgalmi értékhez' : 'Koppints a magyar magyarázathoz'}
        style={({ pressed }) => [styles.card, back && styles.cardBack, pressed && styles.pressed]}
      >
        {back ? (
          <>
            <Text style={styles.backLabel} numberOfLines={1}>
              {stat.backLabel}
            </Text>
            <Text style={styles.backValue} numberOfLines={2}>
              {stat.back}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.abbr}>{stat.abbr}</Text>
            <Text style={styles.value} numberOfLines={1}>
              {stat.front}
            </Text>
          </>
        )}
      </Pressable>
      {back && (
        <Pressable
          onPress={() => onInfo(stat)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={`Mit jelent: ${stat.abbr}`}
          style={styles.info}
        >
          <Text style={styles.infoText}>i</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  wrap: { width: '48.5%' },
  card: {
    minHeight: 64,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: t.surface2,
    borderWidth: 1,
    borderColor: t.border,
    gap: 4,
    justifyContent: 'center',
  },
  cardBack: { borderColor: t.handle, backgroundColor: t.surfaceAlt },
  pressed: { opacity: 0.7 },
  abbr: { color: t.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  value: { color: t.text, fontSize: 16, fontWeight: '600', fontFamily: MONO },
  backLabel: { color: t.textMuted, fontSize: 11, paddingRight: 26 },
  backValue: { color: t.text, fontSize: 14, fontWeight: '600' },
  info: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: t.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: { color: t.text, fontSize: 12, fontWeight: '700', fontStyle: 'italic' },
});

/** A ⓘ felugró ablak tartalma: rövidítés feloldása és magyarázat. */
export function InfoBody({ stat }: { stat: AviationStat }) {
  const { theme: t } = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ color: t.text, fontSize: 17, fontWeight: '700' }}>{stat.info.title}</Text>
      <Text style={{ color: t.text, fontSize: 14, lineHeight: 21 }}>{stat.info.text}</Text>
      <Text style={{ color: t.textMuted, fontSize: 13 }}>
        Most: {stat.front} · {stat.backLabel}: {stat.back}
      </Text>
    </View>
  );
}
