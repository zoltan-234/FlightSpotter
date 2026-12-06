import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Airport } from '../config/airports';
import type { Units } from '../format/units';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { Theme } from '../theme/tokens';
import { parseMetar } from '../weather/metar';
import { summaryLines } from '../weather/metarText';
import type { MetarState } from '../weather/useMetar';
import type { RunwayGuess } from './runway';
import { ChannelRow } from '../radio/ChannelRow';
import type { MultiRadio } from '../radio/RadioDock';

const MONO = 'monospace';


const hhmm = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const ageText = (ms: number) => {
  const min = Math.max(0, Math.round((Date.now() - ms) / 60_000));
  return min < 1 ? 'most' : min < 120 ? `${min} perce` : `${Math.round(min / 60)} órája`;
};

/** A reptér panel Infó füle: a mostani időjárás, a becsült pálya, a forgalom és a rádiócsatornák. */
export function InfoTab(props: {
  airport: Airport;
  metar: MetarState;
  runway: RunwayGuess;
  arrivals: number;
  departures: number;
  units: Units;
  radio: MultiRadio;
  onLearn(): void;
}) {
  const styles = useThemedStyles(makeStyles);
  const { metar, runway, radio } = props;
  const summary = metar.kind === 'ok' ? parseMetar(metar.report.raw).summary : null;
  const nil = summary?.nil ?? false;

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          Időjárás most
        </Text>
        {metar.kind === 'loading' && <Text style={styles.muted}>METAR betöltése…</Text>}
        {(metar.kind === 'none' || metar.kind === 'off') && <Text style={styles.muted}>Ehhez a reptérhez nincs METAR</Text>}
        {metar.kind === 'error' && <Text style={styles.warn}>METAR nem érhető el – újrapróbálja 10 perc múlva</Text>}
        {metar.kind === 'ok' && (
          <>
            <Text style={styles.muted}>
              Jelentés {hhmm(metar.report.obsMs)}-kor · {ageText(metar.report.obsMs)}
            </Text>
            {metar.stale && <Text style={styles.warn}>Frissítés sikertelen – a legutóbbi jelentés</Text>}
            {nil && <Text style={styles.warn}>A jelentés hiányzik (NIL)</Text>}
            {!nil && summaryLines(summary!, props.units).map((l) => (
              <View key={l.label} style={styles.line}>
                <Text style={styles.label}>{l.label}</Text>
                <Text style={styles.value}>{l.value}</Text>
              </View>
            ))}
            <Text style={styles.raw} selectable>
              {metar.report.raw}
            </Text>
          </>
        )}
        <Pressable
          onPress={props.onLearn}
          accessibilityRole="button"
          accessibilityLabel="Hogyan olvasd a METAR-t?"
          style={({ pressed }) => [styles.learn, pressed && styles.pressed]}
        >
          <Text style={styles.learnText}>Hogyan olvasd? →</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          Használt pálya
        </Text>
        {runway ? (
          <View style={styles.runwayRow}>
            <Text style={styles.runway}>{runway.ident}</Text>
            <Text style={styles.muted}>
              becslés · {runway.basis === 'planes' ? `${runway.count} gép alapján` : 'a szél alapján'}
            </Text>
          </View>
        ) : (
          <Text style={styles.muted}>Most nem becsülhető</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          Forgalom
        </Text>
        <Text style={styles.value}>
          {props.arrivals} érkező · {props.departures} induló
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          Rádiófrekvenciák
        </Text>
        {props.airport.channels.length === 0 && <Text style={styles.muted}>Ehhez a reptérhez nincs élő rádió</Text>}
        {props.airport.channels.map((c) => {
          const r = radio.channels.find((x) => x.id === c.id);
          return (
            <ChannelRow
              key={c.id}
              channel={c}
              state={r?.state ?? { kind: 'idle', gen: 0 }}
              volume={r?.volume ?? 1}
              onToggle={() => radio.toggle(c.id)}
              onVolume={(v) => radio.setVolume(c.id, v)}
            />
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  wrap: { gap: 10 },
  card: { backgroundColor: t.surface2, borderRadius: 14, padding: 14, gap: 8 },
  cardTitle: { color: t.text, fontSize: 15, fontWeight: '700' },
  muted: { color: t.textMuted, fontSize: 13 },
  warn: { color: t.warn, fontSize: 13, fontWeight: '600' },
  line: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  label: { color: t.textMuted, fontSize: 14, width: 96 },
  value: { color: t.text, fontSize: 15, fontWeight: '600', flex: 1 },
  raw: { color: t.textMuted, fontSize: 12, fontFamily: MONO, lineHeight: 18 },
  learn: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: t.accent, alignItems: 'center', justifyContent: 'center' },
  learnText: { color: t.accentText, fontSize: 14, fontWeight: '700' },
  runwayRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  runway: { color: t.text, fontSize: 24, fontWeight: '700', fontFamily: MONO },
  ch: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: 12, backgroundColor: t.surface },
  chOn: { borderWidth: 1, borderColor: t.live },
  freq: { color: t.text, fontSize: 14, fontWeight: '600', fontFamily: MONO, minWidth: 72 },
  chName: { color: t.text, fontSize: 14, flex: 1 },
  chHint: { color: t.textMuted, fontSize: 12 },
  chLive: { color: t.liveText, fontSize: 12, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
