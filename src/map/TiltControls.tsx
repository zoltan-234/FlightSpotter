import { useMemo, useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { Theme } from '../theme/tokens';
import { DEFAULT_3D_DEG, dragDeg, MAX_DEG, releaseTarget } from './tilt';

/** A 3D gomb (bal fent, a kereső mellett): lapos nézetből bedönt, 3D-ből laposra áll. */
export function TiltButton(props: { on: boolean; onTilt(deg: number): void }) {
  const styles = useThemedStyles(makeStyles);
  const { on } = props;
  return (
    <Pressable
      onPress={() => props.onTilt(on ? 0 : DEFAULT_3D_DEG)}
      accessibilityRole="button"
      accessibilityLabel={on ? 'Kilépés a 3D nézetből' : '3D nézet'}
      accessibilityState={{ selected: on }}
      style={({ pressed }) => [styles.btn, on && styles.btnOn, pressed && styles.pressed]}
    >
      <Text style={[styles.btnText, on && styles.btnTextOn]}>3D</Text>
    </Pressable>
  );
}

const STEP_DEG = 5;
const THUMB = 28;

/**
 * Függőleges döntés-csúszka (3D módban, bal oldalt): felül a legnagyobb döntés, alul a lapos.
 * Húzás közben azonnal dönt; elengedéskor a küszöb alatt laposra áll, és a 3D mód kikapcsol.
 * A csúszka a térkép döntését mutatja (a két ujjas döntést is).
 */
export function TiltSlider(props: { pitch: number; height: number; onTilt(deg: number): void; onRelease(deg: number): void }) {
  const { theme } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const travel = Math.max(1, props.height - THUMB);
  const ref = useRef(props);
  ref.current = props;
  const start = useRef(0);
  const last = useRef(0);
  /** Az ujj szerinti döntés (alul nem szorítva: az elengedés dönti el, kell-e laposra állni). */
  const rawAt = (dy: number) => start.current - (dy / travel) * MAX_DEG;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          start.current = ref.current.pitch;
          last.current = ref.current.pitch;
        },
        onPanResponderMove: (_e, g) => {
          last.current = rawAt(g.dy);
          // Húzás közben a 3D mód megmarad (különben a csúszka eltűnne az ujj alól).
          ref.current.onTilt(dragDeg(start.current, g.dy, travel));
        },
        onPanResponderRelease: (_e, g) => ref.current.onRelease(releaseTarget(rawAt(g.dy))),
        onPanResponderTerminate: () => ref.current.onRelease(releaseTarget(last.current)),
      }),
    [travel], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const deg = Math.round(props.pitch);
  const thumbTop = (1 - Math.min(MAX_DEG, Math.max(0, props.pitch)) / MAX_DEG) * travel;
  return (
    <View
      {...pan.panHandlers}
      style={[styles.track, { height: props.height }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`Döntés: ${deg} fok`}
      accessibilityValue={{ min: 0, max: MAX_DEG, now: deg }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const next = e.nativeEvent.actionName === 'increment' ? deg + STEP_DEG : deg - STEP_DEG;
        props.onRelease(releaseTarget(next));
      }}
    >
      <View style={[styles.rail, { backgroundColor: theme.border }]} />
      <View style={[styles.thumb, { top: thumbTop }]} />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    btn: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnOn: { backgroundColor: t.accentBg, borderColor: t.accent },
    btnText: { color: t.text, fontSize: 15, fontWeight: '800' },
    btnTextOn: { color: t.accentText },
    pressed: { opacity: 0.6 },
    // A sáv 44 pt széles érintési felület, középen a vékony sín.
    track: { width: 44, alignItems: 'center' },
    rail: { position: 'absolute', top: THUMB / 2, bottom: THUMB / 2, width: 4, borderRadius: 2 },
    thumb: {
      position: 'absolute',
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      backgroundColor: t.accent,
      borderWidth: 3,
      borderColor: t.surface,
    },
  });
