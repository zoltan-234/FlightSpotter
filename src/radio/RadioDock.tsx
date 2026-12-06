import { useState } from 'react';
import { PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Airport } from '../config/airports';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { ChannelRow } from './ChannelRow';
import type { ChannelRadio } from './useRadioMulti';
import { radioStatusText, toneOf, type RadioTone } from './radioStatusText';

const MONO = 'monospace';

let notifAsked = false;
/** Android 13+: az értesítési engedély a médiavezérlőhöz; elutasítva is szól a hang. */
async function askNotificationsOnce() {
  if (notifAsked || Platform.OS !== 'android' || Number(Platform.Version) < 33) return;
  notifAsked = true;
  try {
    await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as never);
  } catch {
    // nem baj, a hang így is szól
  }
}

/** Több csatorna egyszerre (useRadioMulti). */
export type MultiRadio = {
  channels: ChannelRadio[];
  toggle(id: string): void;
  stopAll(): void;
  resume(): void;
  setVolume(id: string, v: number): void;
  liveCount: number;
};

/** Lebegő rádió-buborék alul; koppintásra kinyílik a csatornalista és a hangerő. */
/** Az összecsukott buborék mérete (a GPS gomb alatt, jobbra). */
export const DOCK_MINI = 52;

export function RadioDock(props: {
  radio: MultiRadio;
  airport: Airport;
  bottom: number;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { radio, airport, bottom, collapsed, onCollapsedChange } = props;
  const [open, setOpen] = useState(false);
  const [lastId, setLastId] = useState(airport.channels[0]?.id);
  const on = radio.channels.filter((c) => c.state.kind !== 'idle');
  const paused = on.length > 0 && on.every((c) => c.state.kind === 'paused');
  const active = on.length > 0 && !paused;
  const shownId = on[0]?.id ?? lastId;
  const shown = airport.channels.find((c) => c.id === shownId);
  // Egy csatornánál a saját állapota; többnél: „N csatorna”, élő, ha bármelyik szól.
  const one = radioStatusText(on[0]?.state ?? radio.channels.find((c) => c.id === shownId)?.state ?? { kind: 'idle', gen: 0 });
  const anyLive = on.some((c) => radioStatusText(c.state).tone === 'live');
  const st: { text: string; tone: RadioTone } =
    on.length >= 2 ? { text: `${on.length} csatorna · ${anyLive ? '● ÉLŐ' : 'csatlakozás…'}`, tone: anyLive ? 'live' : 'busy' } : one;
  const names = on.length >= 2 ? on.map((c) => airport.channels.find((x) => x.id === c.id)?.name).join(' + ') : shown?.name ?? '';

  if (airport.channels.length === 0) return null;

  const toggleChannel = (id: string) => {
    setLastId(id);
    void askNotificationsOnce();
    radio.toggle(id);
  };
  const toggle = () => (paused ? radio.resume() : active ? radio.stopAll() : shownId && toggleChannel(shownId));

  if (collapsed) {
    return (
      <Pressable
        onPress={() => onCollapsedChange(false)}
        accessibilityRole="button"
        accessibilityLabel={on.length >= 2 ? `Rádió kinyitása. ${st.text}` : `Rádió kinyitása. ${shown?.name ?? ''} ${shown?.freq ?? ''}: ${st.text}`}
        style={({ pressed }) => [
          styles.mini,
          { bottom },
          st.tone === 'live' && styles.miniLive,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.miniWaves}>
          <View style={[styles.miniBar, { height: 10 }]} />
          <View style={[styles.miniBar, { height: 18 }]} />
          <View style={[styles.miniBar, { height: 12 }]} />
        </View>
        {st.tone === 'live' && <View style={styles.miniDot} />}
      </Pressable>
    );
  }

  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      {open && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>
            {airport.icao} · {airport.name} · LiveATC
          </Text>
          <Text style={styles.section}>CSATORNÁK</Text>
          {airport.channels.map((c) => {
            const r = radio.channels.find((x) => x.id === c.id);
            return (
              <ChannelRow
                key={c.id}
                channel={c}
                state={r?.state ?? { kind: 'idle', gen: 0 }}
                volume={r?.volume ?? 1}
                onToggle={() => toggleChannel(c.id)}
                onVolume={(v) => radio.setVolume(c.id, v)}
              />
            );
          })}
          <Text style={styles.note}>Egyszerre több csatorna is szólhat, mindegyik saját hangerővel. Háttérben és lezárt képernyőnél is szól.</Text>
        </View>
      )}

      <View style={styles.bubble}>
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={active ? 'Rádió leállítása' : paused ? 'Rádió folytatása' : `Rádió indítása: ${shown?.name ?? ''}`}
          style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
        >
          {active ? <View style={styles.stopIcon} /> : <View style={styles.playIcon} />}
        </Pressable>
        <Pressable
          onPress={() => setOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Rádiópanel bezárása' : 'Rádiópanel kinyitása'}
          style={styles.info}
        >
          <Text style={styles.title} numberOfLines={1}>
            Rádió · {airport.icao} {names}
          </Text>
          <View style={styles.subRow}>
            {st.tone === 'live' && <View style={styles.liveDot} />}
            <Text style={[styles.sub, { color: toneOf(t)[st.tone] }]} numberOfLines={1}>
              {on.length >= 2 ? st.text : `${shown?.freq ?? ''} · ${st.text}`}
            </Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => setOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Rádiópanel bezárása' : 'Rádiópanel kinyitása'}
          style={styles.chev}
        >
          <Text style={styles.chevText}>{open ? '⌄' : '⌃'}</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            setOpen(false);
            onCollapsedChange(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Rádió-buborék összecsukása jobbra"
          style={styles.chev}
        >
          <Text style={styles.chevText}>»</Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, gap: 10 },
  mini: {
    position: 'absolute',
    right: 16,
    width: DOCK_MINI,
    height: DOCK_MINI,
    borderRadius: 16,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  miniLive: { borderColor: t.live },
  miniWaves: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 18 },
  miniBar: { width: 4, borderRadius: 2, backgroundColor: t.text },
  miniDot: { position: 'absolute', top: 7, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: t.live },
  bubble: {
    height: 68,
    borderRadius: 34,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    elevation: 8,
  },
  playBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: t.primaryBtn, alignItems: 'center', justifyContent: 'center' },
  playIcon: {
    marginLeft: 4,
    width: 0,
    height: 0,
    borderTopWidth: 9,
    borderBottomWidth: 9,
    borderLeftWidth: 15,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: t.bg,
  },
  stopIcon: { width: 16, height: 16, borderRadius: 3, backgroundColor: t.bg },
  info: { flex: 1, minHeight: 48, justifyContent: 'center', gap: 3 },
  title: { color: t.text, fontSize: 15, fontWeight: '600' },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.live },
  sub: { fontSize: 12, fontFamily: MONO },
  chev: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  chevText: { color: t.textMuted, fontSize: 20 },
  pressed: { opacity: 0.6 },
  panel: {
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 24,
    padding: 16,
    gap: 8,
    elevation: 8,
  },
  panelTitle: { color: t.text, fontSize: 14, fontWeight: '700' },
  section: { color: t.textMuted, fontSize: 11, fontWeight: '600', letterSpacing: 0.5, marginTop: 6 },
  note: { color: t.textMuted, fontSize: 12, lineHeight: 17, marginTop: 4 },
});
