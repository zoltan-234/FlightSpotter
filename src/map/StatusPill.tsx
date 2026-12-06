import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import type { FeedStatus } from '../data/usePlanePolling';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { statusA11yLabel, statusDetail, statusShort, type StatusTone } from './statusText';

const dotOf = (t: Theme): Record<StatusTone, string> => ({ ok: t.ok, warn: t.warn, error: t.danger, muted: t.textMuted });

const AUTO_CLOSE_MS = 5_000;

/**
 * Tömör állapotjelző: pötty + gépszám. Koppintásra alatta buborék a forrással és az állapottal,
 * ami 5 s után magától eltűnik. Vezérelhető (`open` + `onOpenChange`), hogy a térképre koppintás is zárja.
 */
export function StatusPill(props: { status: FeedStatus; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const { status } = props;
  const { theme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [ownOpen, setOwnOpen] = useState(false);
  const open = props.open ?? ownOpen;
  const setOpen = (v: boolean) => {
    if (props.open === undefined) setOwnOpen(v);
    props.onOpenChange?.(v);
  };
  const setOpenRef = useRef(setOpen);
  setOpenRef.current = setOpen;

  // A buborékban lévő kor csak nyitva frissül másodpercenként.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const close = setTimeout(() => setOpenRef.current(false), AUTO_CLOSE_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(close);
    };
  }, [open]);

  const short = statusShort(status);
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => setOpen(!open)}
        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        accessibilityRole="button"
        accessibilityLabel={`${statusA11yLabel(status)}, koppints a részletekért`}
        accessibilityState={{ expanded: open }}
        accessibilityLiveRegion="polite"
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      >
        <View style={[styles.dot, { backgroundColor: dotOf(theme)[short.tone] }]} />
        <Text style={styles.text} numberOfLines={1} importantForAccessibility="no">
          {short.text}
        </Text>
      </Pressable>
      {open && <Bubble lines={statusDetail(status, now)} styles={styles} />}
    </View>
  );
}

function Bubble({ lines, styles }: { lines: string[]; styles: ReturnType<typeof makeStyles> }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((r) => alive && setReduce(r))
      .catch(() => {});
    Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    return () => {
      alive = false;
    };
  }, [anim]);
  const translateY = reduce ? 0 : anim.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] });
  return (
    <Animated.View style={[styles.bubble, { opacity: anim, transform: [{ translateY }] }]} pointerEvents="none">
      {lines.map((l, i) => (
        <Text key={i} style={i === 0 ? styles.bubbleTitle : styles.bubbleLine}>
          {l}
        </Text>
      ))}
    </Animated.View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { alignItems: 'center' },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      height: 36,
      minWidth: 64,
      paddingHorizontal: 14,
      borderRadius: 999,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      justifyContent: 'center',
    },
    pressed: { opacity: 0.6 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    text: { color: t.text, fontSize: 13, fontWeight: '700' },
    bubble: {
      position: 'absolute',
      top: 44,
      minWidth: 220,
      maxWidth: 300,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      gap: 2,
      zIndex: 10,
      elevation: 6,
    },
    bubbleTitle: { color: t.text, fontSize: 13, fontWeight: '700' },
    bubbleLine: { color: t.textMuted, fontSize: 12, lineHeight: 17 },
  });
