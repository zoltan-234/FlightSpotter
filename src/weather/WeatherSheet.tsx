import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import type { UnitSystem } from '../settings/unitPrefs';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { SwitchRow } from '../ui/SwitchRow';
import type { Forecast, WindUnit } from './forecast';
import { addPlace, removePlace, samePlace, type Place } from './places';
import { weatherComRadarUrl } from './radar';
import { RadarPreview } from './RadarPreview';
import { dayLabel, fmtTemp, fmtWind, hourLabel, todayIsoAt, upcomingHours, windUnitOf } from './weatherFormat';
import { wmoInfo } from './wmo';

type Here = { place: Place; source: 'gps' | 'mapCenter' };
type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ok'; forecast: Forecast };

export type WeatherSheetProps = {
  visible: boolean;
  onClose(): void;
  rainOn: boolean;
  onRainChange(v: boolean): void;
  radarTileUrl: string | null;
  unitSystem: UnitSystem;
  places: Place[];
  onPlacesChange(p: Place[]): void;
  loadHere(): Promise<Here>;
  getForecast(lat: number, lon: number, wind: WindUnit, opts?: { fresh?: boolean }): Promise<Forecast | 'error'>;
  search(q: string): Promise<Place[] | 'error'>;
};

const SEARCH_DELAY_MS = 400;
const open = (url: string) => void Linking.openURL(url).catch(() => {});

/** Időjárás-ablak: hely, mostani idő, óránként, radar-előnézet, 7 nap; felül az eső kapcsolója. */
export function WeatherSheet(props: WeatherSheetProps) {
  const { visible, unitSystem } = props;
  const styles = useThemedStyles(makeStyles);
  const { theme: t } = useTheme();
  const { height } = useWindowDimensions();
  const wind = windUnitOf(unitSystem);

  const [here, setHere] = useState<Here | null>(null);
  // null: a mostani hely („Itt”); különben a választott hely.
  const [chosen, setChosen] = useState<Place | null>(null);
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | 'error' | null>(null);
  const seq = useRef(0);
  const fnRef = useRef(props);
  fnRef.current = props;

  const target = chosen ?? here?.place ?? null;

  const fetchFor = useCallback(
    (p: Place, fresh = false) => {
      const my = ++seq.current;
      setLoad({ kind: 'loading' });
      void fnRef.current.getForecast(p.lat, p.lon, wind, fresh ? { fresh: true } : undefined).then((r) => {
        if (my !== seq.current) return; // közben másik hely lett kiválasztva
        setLoad(r === 'error' ? { kind: 'error' } : { kind: 'ok', forecast: r });
      });
    },
    [wind],
  );

  // Nyitáskor mindig a mostani hellyel indul.
  // Bezáráskor törlődik az előző hely, hogy újranyitáskor ne a régi hely adatait kérje.
  useEffect(() => {
    if (!visible) {
      seq.current++;
      setChosen(null);
      setSearching(false);
      setHere(null);
      setLoad({ kind: 'loading' });
      return;
    }
    let alive = true;
    void fnRef.current.loadHere().then((h) => {
      if (!alive) return;
      setHere(h);
    });
    return () => {
      alive = false;
    };
  }, [visible]);

  // A kiválasztott hely (vagy a mostani hely, ha megjött) adatai.
  const targetKey = target ? `${target.lat},${target.lon}` : '';
  useEffect(() => {
    if (visible && target) fetchFor(target);
  }, [visible, targetKey, fetchFor]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keresés késleltetve, hogy ne kérjen minden leütésre.
  useEffect(() => {
    if (!searching) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      void fnRef.current.search(q).then((r) => alive && setResults(r));
    }, SEARCH_DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, searching]);

  const choose = (p: Place | null) => {
    setChosen(p);
    setSearching(false);
    setQuery('');
    setResults(null);
  };

  const confirmRemove = (p: Place) =>
    Alert.alert('Törlöd a mentett helyet?', p.name, [
      { text: 'Mégse', style: 'cancel' },
      {
        text: 'Törlés',
        style: 'destructive',
        onPress: () => {
          props.onPlacesChange(removePlace(props.places, p));
          if (chosen && samePlace(chosen, p)) choose(null);
        },
      },
    ]);

  const canSave = chosen !== null && !props.places.some((x) => samePlace(x, chosen));
  const subtitle = chosen ? chosen.detail : here ? (here.source === 'gps' ? 'Itt vagy' : 'Helyhozzáférés nélkül: a térkép közepe') : '';

  return (
    <Modal testID="weather-modal" visible={visible} transparent animationType="slide" onRequestClose={props.onClose}>
      {/* A billentyűzet fölé húzódik, hogy a keresési találatok látsszanak. */}
      <KeyboardAvoidingView
        style={[styles.root, { paddingTop: (StatusBar.currentHeight ?? 24) + 8 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={styles.backdrop} onPress={props.onClose} accessible={false} />
        <View style={[styles.sheet, { maxHeight: height * 0.85 }]}>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              Időjárás
            </Text>
            <Pressable
              onPress={props.onClose}
              accessibilityRole="button"
              accessibilityLabel="Időjárás bezárása"
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.card}>
              <SwitchRow label="Eső a térképen" value={props.rainOn} onChange={props.onRainChange} />
              <Text style={styles.note}>Élő csapadékradar a fő térképen (RainViewer, közelítve elmosódik).</Text>
            </View>

            <View>
              <View style={styles.placeRow}>
                <Text style={styles.place} importantForAccessibility="no">
                  📍
                </Text>
                <Text style={styles.place} accessibilityRole="header">
                  {target ? target.name : 'Hely meghatározása…'}
                </Text>
              </View>
              {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              <Chip label="Itt" a11y="A mostani helyem időjárása" on={chosen === null} onPress={() => choose(null)} styles={styles} />
              {props.places.map((p) => (
                <Chip
                  key={`${p.lat},${p.lon}`}
                  label={p.name}
                  a11y={`${p.name} időjárása`}
                  on={chosen !== null && samePlace(chosen, p)}
                  onPress={() => choose(p)}
                  onLongPress={() => confirmRemove(p)}
                  styles={styles}
                />
              ))}
              <Chip label="⌕ Keresés" a11y="Hely keresése" on={searching} onPress={() => setSearching((s) => !s)} styles={styles} />
            </ScrollView>

            {searching && (
              <View style={styles.card}>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Város vagy hely neve"
                  placeholderTextColor={t.textMuted}
                  accessibilityLabel="Keresett hely neve"
                  autoFocus
                  style={styles.input}
                />
                {results === 'error' && <Text style={styles.warn}>Nem sikerült keresni – próbáld újra.</Text>}
                {Array.isArray(results) && results.length === 0 && <Text style={styles.note}>Nincs találat.</Text>}
                {Array.isArray(results) &&
                  results.map((r) => (
                    <Pressable
                      key={`${r.lat},${r.lon}`}
                      onPress={() => choose(r)}
                      accessibilityRole="button"
                      accessibilityLabel={r.detail ? `${r.name}, ${r.detail}` : r.name}
                      style={({ pressed }) => [styles.result, pressed && styles.pressed]}
                    >
                      <Text style={styles.label}>{r.name}</Text>
                      {!!r.detail && <Text style={styles.note}>{r.detail}</Text>}
                    </Pressable>
                  ))}
              </View>
            )}

            {canSave && (
              <Pressable
                onPress={() => props.onPlacesChange(addPlace(props.places, chosen))}
                accessibilityRole="button"
                accessibilityLabel="Hely mentése"
                style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
              >
                <Text style={styles.saveText}>☆ Mentés a helyeim közé</Text>
              </Pressable>
            )}

            {load.kind === 'loading' && (
              <View accessibilityLabel="Betöltés…">
                <Text style={styles.note}>Betöltés…</Text>
                <View style={[styles.skeleton, { height: 96 }]} />
                <View style={[styles.skeleton, { height: 72 }]} />
              </View>
            )}

            {load.kind === 'error' && (
              <View style={styles.card}>
                <Text style={styles.label}>Nem sikerült betölteni</Text>
                <Pressable
                  onPress={() => target && fetchFor(target, true)}
                  accessibilityRole="button"
                  accessibilityLabel="Újra"
                  style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.saveText}>Újra</Text>
                </Pressable>
              </View>
            )}

            {load.kind === 'ok' && target && (
              <Report forecast={load.forecast} wind={wind} place={target} radarTileUrl={props.radarTileUrl} styles={styles} />
            )}

            <View style={styles.sources}>
              <Text style={styles.note}>Időjárás:</Text>
              <Link label="Open-Meteo" url="https://open-meteo.com/" styles={styles} />
              <Text style={styles.note}>· Radar:</Text>
              <Link label="RainViewer" url="https://www.rainviewer.com/" styles={styles} />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Report(props: { forecast: Forecast; wind: WindUnit; place: Place; radarTileUrl: string | null; styles: Styles }) {
  const { forecast: f, wind, place, styles } = props;
  const c = f.current;
  const now = wmoInfo(c.code, c.isDay);
  const today = todayIsoAt(Date.now(), f.utcOffsetSec);
  const first = f.daily[0];
  const hours = upcomingHours(f.hourly, Date.now());
  const rows: [string, string][] = [
    ['Hőérzet', fmtTemp(c.feels)],
    ['Páratartalom', c.humidity === null ? '–' : `${Math.round(c.humidity)} %`],
    ['Szél', fmtWind(c.windSpeed, c.windDir, wind)],
    ['Széllökés', fmtWind(c.gusts, null, wind)],
    ['Légnyomás', c.pressure === null ? '–' : `${Math.round(c.pressure)} hPa`],
    ['Látótávolság', c.visibilityKm === null ? '–' : `${String(c.visibilityKm).replace('.', ',')} km`],
    ['Csapadék', c.precip === null ? '–' : `${String(c.precip).replace('.', ',')} mm`],
    ['Napkelte', first?.sunrise ?? '–'],
    ['Napnyugta', first?.sunset ?? '–'],
  ];
  return (
    <>
      <View style={styles.card}>
        <View style={styles.nowRow}>
          <Text style={styles.nowIcon} importantForAccessibility="no">
            {now.icon}
          </Text>
          <Text style={styles.nowTemp}>{fmtTemp(c.temp)}</Text>
          <Text style={styles.nowText}>{now.text}</Text>
        </View>
        <View style={styles.grid}>
          {rows.map(([k, v]) => (
            <View key={k} style={styles.cell}>
              <Text style={styles.cellLabel}>{k}</Text>
              <Text style={styles.cellValue}>{v}</Text>
            </View>
          ))}
        </View>
      </View>

      {hours.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.section}>Óránként</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hours}>
            {hours.map((h, i) => {
              const w = wmoInfo(h.code, h.isDay);
              const label = hourLabel(h.timeMs, f.utcOffsetSec, i === 0);
              return (
                <View
                  key={h.timeMs}
                  style={styles.hour}
                  accessible
                  accessibilityLabel={`${label}: ${fmtTemp(h.temp)}, ${w.text}${h.precipProb !== null ? `, eső ${h.precipProb} %` : ''}`}
                >
                  <Text style={styles.cellLabel}>{label}</Text>
                  <Text style={styles.hourIcon}>{w.icon}</Text>
                  <Text style={styles.cellValue}>{fmtTemp(h.temp)}</Text>
                  <Text style={styles.rain}>{h.precipProb === null ? '' : `${h.precipProb}%`}</Text>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      <RadarPreview lat={place.lat} lon={place.lon} tileUrl={props.radarTileUrl} onOpen={() => open(weatherComRadarUrl(place.lat, place.lon))} />

      {f.daily.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.section}>Napi előrejelzés</Text>
          {f.daily.map((d) => {
            const w = wmoInfo(d.code, true);
            const day = dayLabel(d.dateIso, today);
            return (
              <View
                key={d.dateIso}
                style={styles.dayRow}
                accessible
                accessibilityLabel={`${day}: ${w.text}, ${fmtTemp(d.min)} – ${fmtTemp(d.max)}${d.precipProb !== null ? `, eső ${d.precipProb} %` : ''}`}
              >
                <Text style={[styles.label, styles.dayName]}>{day}</Text>
                <Text style={styles.hourIcon}>{w.icon}</Text>
                <Text style={[styles.rain, styles.dayRain]}>{d.precipProb === null ? '' : `${d.precipProb}%`}</Text>
                <Text style={styles.dayTemps}>
                  {fmtTemp(d.min)} / {fmtTemp(d.max)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </>
  );
}

function Chip(props: { label: string; a11y: string; on: boolean; onPress(): void; onLongPress?(): void; styles: Styles }) {
  const { styles } = props;
  return (
    <Pressable
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      accessibilityRole="button"
      accessibilityLabel={props.a11y}
      accessibilityState={{ selected: props.on }}
      accessibilityHint={props.onLongPress ? 'Hosszan nyomva törölhető' : undefined}
      style={({ pressed }) => [styles.chip, props.on && styles.chipOn, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, props.on && styles.chipTextOn]}>{props.label}</Text>
    </Pressable>
  );
}

function Link(props: { label: string; url: string; styles: Styles }) {
  return (
    <Pressable
      onPress={() => open(props.url)}
      accessibilityRole="link"
      accessibilityLabel={`${props.label} weboldal megnyitása`}
      style={({ pressed }) => [props.styles.link, pressed && props.styles.pressed]}
    >
      <Text style={props.styles.linkText}>{props.label}</Text>
    </Pressable>
  );
}

type Styles = ReturnType<typeof makeStyles>;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.backdrop },
    backdrop: { flex: 1 },
    sheet: {
      flexShrink: 1,
      backgroundColor: t.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderTopWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 16,
      paddingTop: 12,
    },
    header: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
    title: { flex: 1, color: t.text, fontSize: 18, fontWeight: '700' },
    close: { width: 44, height: 44, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' },
    closeText: { color: t.text, fontSize: 16, fontWeight: '700' },
    pressed: { opacity: 0.6 },
    content: { gap: 12, paddingTop: 8, paddingBottom: 64 },
    card: { backgroundColor: t.surface2, borderRadius: 14, padding: 14, gap: 8 },
    section: { color: t.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
    label: { color: t.text, fontSize: 14 },
    note: { color: t.textMuted, fontSize: 12 },
    warn: { color: t.warn, fontSize: 12 },
    place: { color: t.text, fontSize: 20, fontWeight: '700' },
    placeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    subtitle: { color: t.textMuted, fontSize: 13, marginTop: 2 },
    chips: { gap: 8 },
    chip: {
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface2,
      justifyContent: 'center',
    },
    chipOn: { backgroundColor: t.accentBg, borderColor: t.accent },
    chipText: { color: t.text, fontSize: 14 },
    chipTextOn: { color: t.accentText, fontWeight: '700' },
    input: {
      minHeight: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 12,
      color: t.text,
      fontSize: 15,
      backgroundColor: t.surface,
    },
    result: { minHeight: 44, justifyContent: 'center', paddingVertical: 4 },
    saveBtn: {
      minHeight: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    saveText: { color: t.accent, fontSize: 14, fontWeight: '600' },
    skeleton: { backgroundColor: t.surface2, borderRadius: 14, marginTop: 8 },
    nowRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    nowIcon: { fontSize: 40 },
    nowTemp: { color: t.text, fontSize: 40, fontWeight: '700' },
    nowText: { color: t.text, fontSize: 16, flexShrink: 1 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
    cell: { width: '50%', gap: 1 },
    cellLabel: { color: t.textMuted, fontSize: 12 },
    cellValue: { color: t.text, fontSize: 14, fontWeight: '600' },
    hours: { gap: 14, paddingVertical: 4 },
    hour: { alignItems: 'center', gap: 4, minWidth: 40 },
    hourIcon: { fontSize: 20 },
    rain: { color: t.accent, fontSize: 12, minHeight: 16 },
    dayRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 10 },
    dayName: { flex: 1 },
    dayRain: { width: 40, textAlign: 'right' },
    dayTemps: { color: t.text, fontSize: 14, fontWeight: '600', width: 84, textAlign: 'right' },
    sources: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6 },
    link: { minHeight: 44, justifyContent: 'center' },
    linkText: { color: t.accent, fontSize: 12, fontWeight: '600' },
  });
