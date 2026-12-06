import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, FlatList, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { MetarState } from '../weather/useMetar';
import { MetarLearnSheet } from '../weather/MetarLearnSheet';
import { InfoTab } from './InfoTab';
import type { RunwayGuess } from './runway';
import { DEFAULT_AIRPORT, type Airport } from '../config/airports';
import { ChannelRow } from '../radio/ChannelRow';
import type { MultiRadio } from '../radio/RadioDock';
import { roleColor, TrafficRowView } from './TrafficRowView';
import { snapStop, tapStop, type Stop } from '../plane/sheetSnap';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { PlaneQuery } from '../data/findPlane';
import { DEFAULT_UNITS, type Units } from '../format/units';
import type { Photo } from '../data/photo';
import type { TrafficRow } from './traffic';

const MONO = 'monospace';
/** Lecsukva ennyi látszik a panelből alul (a navigációs sávval együtt). */
export const AIRPORT_PEEK = 136;

type Tab = 'arr' | 'dep' | 'radio' | 'info';


export function AirportPanel(props: {
  airport: Airport;
  arrivals: TrafficRow[];
  departures: TrafficRow[];
  /** A teljes (felhúzott) magasság. */
  height: number;
  /** A fél állásban látható magasság. */
  halfHeight: number;
  stop: Stop;
  onStopChange: (stop: Stop) => void;
  /** Az Ugrás gomb: a térképet a géphez viszi (a géplap nem nyílik). */
  onJump: (hex: string) => void;
  onExit: () => void;
  /** Pl. „Menetrend: 10:04”; üresen nem látszik. */
  scheduleText: string;
  /** Csak ha van: Frissítés gomb. */
  onRefresh?: () => void;
  /** A listák a menetrendből jönnek. */
  fromSchedule?: boolean;
  /** Géplap alatt: rejtve, de az állapota (fül, lenyitott sor) megmarad. */
  hidden?: boolean;
  /** A lenyitott sor fotója (planespotters). */
  getPhoto?: (hex: string) => Promise<Photo | null>;
  /** Nem betöltött gép keresése (true, ha a térkép odament). */
  onSearch?: (q: PlaneQuery, signal: AbortSignal) => Promise<boolean>;
  /** Mértékegységek (Beállítások). */
  units?: Units;
  radio: MultiRadio;
  /** Infó fül: a reptér METAR-ja és a becsült pálya. */
  metar?: MetarState;
  runway?: RunwayGuess;
  /** Az Infó fül nyitva van-e (a pályabecslés csak ilyenkor fut). */
  onInfoOpenChange?: (open: boolean) => void;
}) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { airport, arrivals, departures, height, halfHeight, stop, onStopChange, radio } = props;
  const expanded = stop !== 'peek';
  const [tab, setTabState] = useState<Tab>('arr');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [learnOpen, setLearnOpen] = useState(false);
  // Másik reptérre váltva elölről: Érkezők fül (a régi reptér pályabecslése se maradjon látható).
  const lastIcao = useRef(airport.icao);
  useEffect(() => {
    if (lastIcao.current === airport.icao) return;
    lastIcao.current = airport.icao;
    setTab('arr');
  }, [airport.icao]); // eslint-disable-line react-hooks/exhaustive-deps
  const metar: MetarState = props.metar ?? { kind: 'off' };
  const setTab = (t: Tab) => {
    setTabState(t);
    setOpenKey(null);
    props.onInfoOpenChange?.(t === 'info');
  };
  const yOf = (st: Stop) => (st === 'full' ? 0 : st === 'half' ? Math.max(0, height - halfHeight) : height - AIRPORT_PEEK);
  const y = useRef(new Animated.Value(height)).current;

  useEffect(() => {
    Animated.spring(y, { toValue: yOf(stop), useNativeDriver: true, bounciness: 4, speed: 14 }).start();
  }, [stop, height, halfHeight, y]); // eslint-disable-line react-hooks/exhaustive-deps

  const stateRef = useRef({ stop, yOf, onStopChange });
  stateRef.current = { stop, yOf, onStopChange };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 4,
        onPanResponderMove: (_e, g) => {
          const s = stateRef.current;
          y.setValue(Math.min(s.yOf('peek'), Math.max(0, s.yOf(s.stop) + g.dy)));
        },
        onPanResponderRelease: (_e, g) => {
          const s = stateRef.current;
          const isTap = Math.abs(g.dy) < 4 && Math.abs(g.dx) < 4;
          const next = isTap ? tapStop(s.stop) : snapStop(s.stop, g.dy, g.vy);
          if (next !== s.stop) s.onStopChange(next);
          else Animated.spring(y, { toValue: s.yOf(s.stop), useNativeDriver: true }).start();
        },
      }),
    [y],
  );

  /** Teljes állásban előbb fél állásba ereszt, hogy a gép látsszon a térképen. */
  const jump = (hex: string) => {
    if (stop === 'full') onStopChange('half');
    props.onJump(hex);
  };
  const { onSearch } = props;
  const search = onSearch
    ? (q: PlaneQuery, signal: AbortSignal) => {
        if (stop === 'full') onStopChange('half');
        return onSearch(q, signal);
      }
    : undefined;

  const tabs: { id: Tab; label: string }[] = [
    { id: 'arr', label: `Érkezők ${arrivals.length}` },
    { id: 'dep', label: `Indulók ${departures.length}` },
    { id: 'radio', label: 'Rádió' },
    { id: 'info', label: 'Infó' },
  ];
  const list = tab === 'arr' ? arrivals : departures;
  const channels = airport.channels.length > 0 ? airport.channels : DEFAULT_AIRPORT.channels;

  return (
    <Animated.View style={[styles.sheet, { height, transform: [{ translateY: y }] }, props.hidden && styles.gone]}>
      {/* Fejléc: a reptér neve, a forgalom és a kilépés; húzással le- és felcsukható. */}
      <View {...pan.panHandlers} style={styles.grip}>
        <View
          style={styles.handleHit}
          accessible
          accessibilityRole="button"
          accessibilityLabel={stop === 'half' ? 'Reptér panel felhúzása' : stop === 'full' ? 'Reptér panel fél magasságra' : 'Reptér panel kinyitása'}
        >
          <View style={styles.handle} />
        </View>
        <View style={styles.header}>
          <View style={styles.codeChip}>
            <Text style={styles.code}>{airport.icao}</Text>
          </View>
          <View style={styles.headText}>
            <Text style={styles.name} numberOfLines={1}>
              {airport.name}
            </Text>
            <Text style={styles.counts} numberOfLines={1}>
              <Text style={{ color: roleColor(t, 'arr') }}>● </Text>
              {arrivals.length} érkező{'   '}
              <Text style={{ color: roleColor(t, 'dep') }}>● </Text>
              {departures.length} induló
              {airport.iata ? `   ·   ${airport.iata}` : ''}
            </Text>
          </View>
          <Pressable
            onPress={props.onExit}
            accessibilityRole="button"
            accessibilityLabel="Kilépés a reptér módból"
            hitSlop={6}
            style={({ pressed }) => [styles.exit, pressed && styles.pressed]}
          >
            <Text style={styles.exitText}>✕</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.body, !expanded && styles.hidden]} pointerEvents={expanded ? 'auto' : 'none'}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {tabs.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => setTab(t.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t.id }}
              style={[styles.tab, tab === t.id && styles.tabOn]}
            >
              <Text style={[styles.tabText, tab === t.id && styles.tabTextOn]} numberOfLines={1}>
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {(tab === 'arr' || tab === 'dep') && (!!props.scheduleText || !!props.onRefresh) && (
          <View style={styles.schedLine}>
            <Text style={styles.schedText} numberOfLines={1}>
              {props.scheduleText}
            </Text>
            {props.onRefresh && (
              <Pressable
                onPress={props.onRefresh}
                accessibilityRole="button"
                accessibilityLabel="Menetrend frissítése"
                hitSlop={6}
                style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}
              >
                <Text style={styles.refreshText}>Frissítés</Text>
              </Pressable>
            )}
          </View>
        )}

        {(tab === 'arr' || tab === 'dep') && (
          <FlatList
            data={list}
            keyExtractor={(r) => r.key}
            extraData={openKey}
            renderItem={({ item }) => (
              <TrafficRowView
                r={item}
                open={openKey === item.key}
                onPress={() => setOpenKey((k) => (k === item.key ? null : item.key))}
                onJump={item.hex ? () => jump(item.hex!) : undefined}
                ourCode={airport.iata ?? airport.icao}
                getPhoto={props.getPhoto}
                onSearch={search}
                units={props.units}
              />
            )}
            testID="airport-list"
            // Fél állásban a panel alja a képernyő alá lóg: ennyivel kipárnázzuk, hogy az utolsó sor is felgörgethető legyen.
            contentContainerStyle={[styles.listContent, { paddingBottom: 72 + (stop === 'full' ? 0 : Math.max(0, height - halfHeight)) }]}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {props.fromSchedule
                  ? 'Nincs járat a következő órákban.'
                  : tab === 'arr'
                    ? 'Most nincs ismert érkező gép.'
                    : 'Most nincs ismert induló gép.'}
              </Text>
            }
          />
        )}

        {tab === 'radio' && (
          <View style={styles.listContent}>
            {airport.channels.length === 0 && (
              <View style={styles.noRadio}>
                <Text style={styles.noRadioText}>Ehhez a reptérhez nincs élő rádió a LiveATC-n. Ferihegy csatornái:</Text>
              </View>
            )}
            {channels.map((c) => {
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
        )}

        {tab === 'info' && (
          <ScrollView
            testID="airport-info"
            contentContainerStyle={[styles.listContent, { paddingBottom: 72 + (stop === 'full' ? 0 : Math.max(0, height - halfHeight)) }]}
          >
            <InfoTab
              airport={airport}
              metar={metar}
              runway={props.runway ?? null}
              arrivals={arrivals.length}
              departures={departures.length}
              units={props.units ?? DEFAULT_UNITS}
              radio={radio}
              onLearn={() => setLearnOpen(true)}
            />
          </ScrollView>
        )}
        <MetarLearnSheet
          visible={learnOpen}
          raw={metar.kind === 'ok' ? metar.report.raw : null}
          units={props.units ?? DEFAULT_UNITS}
          onClose={() => setLearnOpen(false)}
        />
      </View>
    </Animated.View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: t.surface,
    borderTopWidth: 1,
    borderColor: t.border,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  grip: { paddingHorizontal: 16, paddingBottom: 10 },
  handleHit: { alignSelf: 'center', paddingTop: 10, paddingBottom: 8, paddingHorizontal: 24 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: t.handle },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  codeChip: {
    minWidth: 56,
    height: 40,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: t.surface2,
    borderWidth: 1,
    borderColor: t.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  code: { color: t.text, fontSize: 14, fontWeight: '700', fontFamily: MONO },
  headText: { flex: 1, minWidth: 0, gap: 3 },
  name: { color: t.text, fontSize: 17, fontWeight: '700' },
  counts: { color: t.textMuted, fontSize: 12 },
  exit: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: t.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exitText: { color: t.text, fontSize: 16, fontWeight: '700' },
  body: { flex: 1, paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  hidden: { opacity: 0 },
  tabs: { flexDirection: 'row', gap: 4, backgroundColor: t.mapBase, borderRadius: 14, padding: 4 },
  tab: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  tabOn: { backgroundColor: t.border },
  tabText: { color: t.textMuted, fontSize: 13, fontWeight: '500' },
  tabTextOn: { color: t.text, fontWeight: '700' },
  listContent: { paddingBottom: 72, gap: 6 },
  pressed: { opacity: 0.6 },
  gone: { display: 'none' },
  schedLine: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  schedText: { flex: 1, color: t.textMuted, fontSize: 12 },
  refresh: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: t.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshText: { color: t.text, fontSize: 13, fontWeight: '600' },
  empty: { color: t.textMuted, fontSize: 13, paddingVertical: 16, textAlign: 'center' },
  noRadio: { backgroundColor: t.surface2, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: t.handle, borderStyle: 'dashed' },
  noRadioText: { color: t.text, fontSize: 13, lineHeight: 19 },
  chRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, borderRadius: 12, backgroundColor: t.surface2 },
  chOn: { borderWidth: 1, borderColor: t.live },
  freq: { color: t.text, fontSize: 14, fontWeight: '600', fontFamily: MONO, minWidth: 84 },
  chName: { color: t.text, fontSize: 14, flex: 1 },
  chState: { color: t.liveText, fontSize: 12, fontWeight: '700' },
});
