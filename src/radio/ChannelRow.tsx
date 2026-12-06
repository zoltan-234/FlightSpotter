import { useMemo, useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Channel } from '../config/airports';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { Theme } from '../theme/tokens';
import type { RadioState } from './radioMachine';
import { radioStatusText } from './radioStatusText';
import { toneOf } from './radioStatusText';

const MONO = 'monospace';
const STEP = 0.1;
const clamp = (v: number) => Math.min(1, Math.max(0, Math.round(v * 10) / 10));
const THUMB = 22;

/**
 * Vízszintes hangerősáv: koppintásra oda ugrik, húzásra 1%-onként állít (csak ha a százalék változik).
 * A sáv 44 pt magas érintési felület, középen a vékony sín és a fogantyú.
 */
function VolumeBar(props: { volume: number; label: string; onVolume(v: number): void; styles: ReturnType<typeof makeStyles> }) {
  const { styles } = props;
  const ref = useRef(props);
  ref.current = props;
  const width = useRef(0);
  const startX = useRef(0);
  const sent = useRef<number | null>(null);
  const pct = Math.round(props.volume * 100);
  const emit = (x: number) => {
    const w = width.current;
    if (w <= 0) return;
    const p = Math.min(100, Math.max(0, Math.round((x / w) * 100)));
    if (p === sent.current) return;
    sent.current = p;
    ref.current.onVolume(p / 100);
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        // A görgethető panel ne vegye el húzás közben.
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          sent.current = null;
          startX.current = e.nativeEvent.locationX;
          emit(startX.current);
        },
        onPanResponderMove: (_e, g) => emit(startX.current + g.dx),
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <View
      {...pan.panHandlers}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
      style={styles.volBar}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${props.label} hangereje ${pct}%`}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        props.onVolume(clamp(props.volume + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP)))
      }
    >
      <View style={styles.volRail} pointerEvents="none">
        <View style={[styles.volFill, { width: `${pct}%` }]} />
      </View>
      <View style={[styles.volThumb, { left: `${pct}%` }]} pointerEvents="none" />
    </View>
  );
}

/**
 * Egy rádiócsatorna sora: koppintásra be- vagy kikapcsol (a többi csatorna szól tovább).
 * Bekapcsolva alatta a csatorna saját hangereje (−, sáv, +), 10%-os lépésekkel.
 */
export function ChannelRow(props: {
  channel: Channel;
  state: RadioState;
  volume: number;
  onToggle(): void;
  onVolume(v: number): void;
}) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { channel: c, state, volume } = props;
  const on = state.kind !== 'idle';
  const st = radioStatusText(state);
  const pct = Math.round(volume * 100);
  return (
    <View style={[styles.wrap, on && styles.wrapOn]}>
      <Pressable
        onPress={props.onToggle}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={on ? `${c.name} ${c.freq} leállítása` : `${c.name} ${c.freq} hallgatása`}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <Text style={styles.freq} numberOfLines={1}>
          {c.freq}
        </Text>
        <Text style={styles.name}>{c.name}</Text>
        {on && <Text numberOfLines={2} style={[styles.state, { color: toneOf(t)[st.tone] }]}>{st.tone === 'live' ? '● ÉLŐ' : state.kind === 'paused' ? 'Szünetel' : st.text}</Text>}
      </Pressable>
      {on && (
        <View style={styles.volRow}>
          <Pressable
            onPress={() => props.onVolume(clamp(volume - STEP))}
            accessibilityRole="button"
            accessibilityLabel={`${c.name} halkítása`}
            style={({ pressed }) => [styles.volBtn, pressed && styles.pressed]}
          >
            <Text style={styles.volBtnText}>−</Text>
          </Pressable>
          <VolumeBar volume={volume} label={c.name} onVolume={props.onVolume} styles={styles} />
          <Pressable
            onPress={() => props.onVolume(clamp(volume + STEP))}
            accessibilityRole="button"
            accessibilityLabel={`${c.name} hangosítása`}
            style={({ pressed }) => [styles.volBtn, pressed && styles.pressed]}
          >
            <Text style={styles.volBtnText}>+</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { borderRadius: 12, backgroundColor: t.surface2, borderWidth: 1, borderColor: 'transparent' },
    wrapOn: { borderColor: t.live },
    row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
    freq: { color: t.text, fontSize: 14, fontWeight: '600', fontFamily: MONO, minWidth: 72 },
    // A név nem nyomódik össze; a (hosszú) állapotszöveg a maradék helyen, jobbra igazítva tördelődik.
    name: { color: t.text, fontSize: 14, flexShrink: 0 },
    state: { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'right' },
    volRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 10 },
    volBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' },
    volBtnText: { color: t.text, fontSize: 20, fontWeight: '700' },
    // 44 pt magas érintési felület; a fogantyú fele kilóghat a sín két végén.
    volBar: { flex: 1, height: 44, justifyContent: 'center', marginHorizontal: THUMB / 2 },
    volRail: { height: 8, borderRadius: 4, backgroundColor: t.surface, overflow: 'hidden' },
    volFill: { height: 8, backgroundColor: t.primaryBtn },
    volThumb: {
      position: 'absolute',
      width: THUMB,
      height: THUMB,
      marginLeft: -THUMB / 2,
      borderRadius: THUMB / 2,
      backgroundColor: t.primaryBtn,
      borderWidth: 3,
      borderColor: t.surface2,
    },
    pressed: { opacity: 0.6 },
  });
