import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ALERT_GROUP_HU, alertInfo } from '../data/alertDb';
import { countryFromReg } from '../data/regCountry';
import type { Route, RouteAirport } from '../data/route';
import { DEFAULT_UNITS, fmtAlt, type Units } from '../format/units';
import { isMilitary } from '../map/planeColor';
import type { Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/ThemeProvider';

import { buildAviationStats, buildSimpleStats, type AviationStat } from './aviationStats';
import { isRoutePlausible } from '../airport/routeCheck';
import { snapExpanded } from './sheetSnap';
import { InfoBody, StatCard } from './StatCard';
import { PhotoViewer } from './PhotoViewer';
import type { SheetEvent, SheetMode } from './sheetMode';
import type { Selection } from './useSelectedPlane';

const MONO = 'monospace';
/** Lecsukott állapotban ennyi látszik a lapból alul (a navigációs sávval együtt). */
export const SHEET_PEEK = 132;

function airportLine(a?: RouteAirport): { code: string; name: string } {
  if (!a) return { code: '—', name: 'ismeretlen' };
  return { code: a.iata ?? a.icao ?? '—', name: a.city ?? a.name };
}

function RouteBar({ route, doubtful }: { route: Route | null | 'loading'; doubtful: boolean }) {
  const styles = useThemedStyles(makeStyles);
  if (route === 'loading') return <Text style={styles.routeMuted}>Útvonal betöltése…</Text>;
  if (!route || (!route.origin && !route.destination)) return <Text style={styles.routeMuted}>Útvonal ismeretlen</Text>;
  const o = airportLine(route.origin);
  const d = airportLine(route.destination);
  if (doubtful) {
    // A hívójelhez az adatbázisban egy másik járat tartozik; a gép mozgása nem ezt mutatja.
    return (
      <View style={styles.routeDoubt} accessibilityLiveRegion="polite">
        <Text style={styles.routeDoubtTitle}>Útvonal bizonytalan</Text>
        <Text style={styles.routeDoubtText}>
          Az adatbázis szerint {o.code} → {d.code}, de a gép mozgása nem ezt mutatja (a hívójelhez más járat tartozhat).
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.route} accessible accessibilityLabel={`Honnan: ${o.name}, hová: ${d.name}`}>
      <View style={styles.routeSide}>
        <Text style={styles.routeCode}>{o.code}</Text>
        <Text style={styles.routeName} numberOfLines={2}>
          {o.name}
        </Text>
      </View>
      <View style={styles.routeDash} />
      <View style={[styles.routeSide, styles.routeEnd]}>
        <Text style={styles.routeCode}>{d.code}</Text>
        <Text style={[styles.routeName, styles.routeNameEnd]} numberOfLines={2}>
          {d.name}
        </Text>
      </View>
    </View>
  );
}

/** Megosztás ikon (doboz felfelé mutató nyíllal), rajzolva: nincs ikoncsomag, és emoji helyett. */
function ShareIcon({ color }: { color: string }) {
  return (
    <View style={iconStyles.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[iconStyles.tray, { borderColor: color }]} />
      <View style={[iconStyles.stem, { backgroundColor: color }]} />
      <View style={[iconStyles.head, { borderColor: color }]} />
    </View>
  );
}

const iconStyles = StyleSheet.create({
  box: { width: 20, height: 20 },
  tray: { position: 'absolute', left: 2, right: 2, bottom: 1, height: 10, borderWidth: 2, borderTopWidth: 0, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  stem: { position: 'absolute', left: 9, top: 2, width: 2, height: 12, borderRadius: 1 },
  head: { position: 'absolute', left: 6, top: 2, width: 8, height: 8, borderLeftWidth: 2, borderTopWidth: 2, transform: [{ rotate: '45deg' }] },
});

export function PlaneSheet(props: {
  selection: Selection;
  height: number;
  /** Nyitott lap vagy alsó csík, és a követés (lásd sheetMode). */
  mode: SheetMode;
  onEvent: (e: SheetEvent) => void;
  onClose: () => void;
  /** Mértékegységek (Beállítások). */
  units?: Units;
  /** Pro mód: teljes légiforgalmi adatlap; kikapcsolva egyszerű magyar kártyák. */
  pro?: boolean;
  /** Megosztható kártya készítése; nélküle nincs Megosztás gomb. */
  onShare?: () => void;
  /** A kártya épp készül: a gomb helyén állapotjelző. */
  sharing?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const pro = props.pro ?? true;
  const units = props.units ?? DEFAULT_UNITS;
  const { selection, height, mode, onEvent } = props;
  const expanded = mode.view === 'open';
  const following = mode.follow !== 'off';
  const open = selection.kind !== 'none';
  const collapsedY = height - SHEET_PEEK;
  const y = useRef(new Animated.Value(height)).current;
  const [info, setInfo] = useState<AviationStat | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);

  const target = !open ? height : expanded ? 0 : collapsedY;
  useEffect(() => {
    Animated.spring(y, { toValue: target, useNativeDriver: true, bounciness: 4, speed: 14 }).start();
  }, [target, y]);

  // Húzás a fogantyún vagy a fejlécen: le → csíkká csukja, fel vagy koppintás a csíkon → kinyit.
  const stateRef = useRef({ expanded, collapsedY, onEvent });
  stateRef.current = { expanded, collapsedY, onEvent };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 4,
        onPanResponderMove: (_e, g) => {
          const s = stateRef.current;
          const base = s.expanded ? 0 : s.collapsedY;
          y.setValue(Math.min(s.collapsedY, Math.max(0, base + g.dy)));
        },
        onPanResponderRelease: (_e, g) => {
          const s = stateRef.current;
          // Koppintás a lecsukott sávra: kinyit.
          const isTap = Math.abs(g.dy) < 4 && Math.abs(g.dx) < 4;
          const next = isTap ? true : snapExpanded(s.expanded, g.dy, g.vy);
          if (next !== s.expanded) s.onEvent(next ? 'peekTap' : 'dragDown');
          // Ha nem volt elég a húzás, visszarugózik; különben az új állapot célja mozgatja.
          else Animated.spring(y, { toValue: s.expanded ? 0 : s.collapsedY, useNativeDriver: true }).start();
        },
      }),
    [y],
  );

  if (selection.kind === 'none') {
    return <Animated.View pointerEvents="none" style={[styles.sheet, { height, transform: [{ translateY: y }] }]} />;
  }

  const p = selection.plane;
  const live = selection.kind === 'live' ? selection : null;
  const route = live ? live.route : null;
  const photo = live && live.photo !== 'loading' ? live.photo : null;
  const airline = route && route !== 'loading' ? route.airline : undefined;
  const title = p.callsign ?? p.reg ?? p.hex.toUpperCase();
  const sub = [airline, p.desc ?? p.type].filter(Boolean).join(' · ');
  const meta = [p.reg, countryFromReg(p.reg), p.category].filter(Boolean).join(' · ');
  // Katonai/hatósági gép: a példatárból csoport · üzemeltető · szerep; ha csak jelző vagy hívójel szerint, „Katonai”.
  const alert = alertInfo(p.hex);
  const authority = alert
    ? [ALERT_GROUP_HU[alert.group], alert.operator, alert.tag !== ALERT_GROUP_HU[alert.group] ? alert.tag : undefined]
        .filter(Boolean)
        .join(' · ')
    : isMilitary(p)
      ? ALERT_GROUP_HU.mil
      : '';
  const stats = buildAviationStats(p, Date.now(), units);
  const peekLine = [title, p.type, p.onGround ? 'földön' : p.altFt !== undefined ? fmtAlt(p.altFt, units.alt) : undefined].filter(Boolean).join(' · ');

  return (
    <Animated.View style={[styles.sheet, { height, transform: [{ translateY: y }] }]}>
      <View
        {...pan.panHandlers}
        style={styles.grip}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={expanded ? 'Adatlap lecsukása' : `Adatlap kinyitása: ${peekLine}`}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => onEvent(expanded ? 'dragDown' : 'peekTap')}
      >
        <View style={styles.handle} />
        {!expanded && (
          <View style={styles.peek}>
            {following && <Text style={styles.followDot}>◉</Text>}
            <Text style={styles.peekText} numberOfLines={1}>
              {peekLine}
            </Text>
            {following && (
              <Pressable
                onPress={() => onEvent('followEnd')}
                accessibilityRole="button"
                accessibilityLabel="Követés vége"
                style={({ pressed }) => [styles.followEnd, pressed && styles.pressed]}
              >
                {/* Keskeny telefonon is férjen ki a magasság: a felirat rövid, a képernyőolvasónak teljes. */}
                <Text style={styles.followEndText}>Vége</Text>
              </Pressable>
            )}
            <Pressable
              onPress={props.onClose}
              accessibilityRole="button"
              accessibilityLabel="Kijelölés megszüntetése"
              style={({ pressed }) => [styles.peekClose, pressed && styles.pressed]}
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* A fejléc a görgetésen kívül: innen is lehúzható a lap. */}
      {expanded && (
        <View {...pan.panHandlers} testID="sheet-head" style={[styles.head, styles.headFixed]}>
          {photo ? (
            <Pressable
              onPress={() => setPhotoOpen(true)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`${title} fotója, koppints a nagyításhoz`}
            >
              <Image source={{ uri: photo.url }} style={styles.photo} />
            </Pressable>
          ) : (
            <View style={[styles.photo, styles.photoEmpty]}>
              <Text style={styles.photoText}>fotó</Text>
            </View>
          )}
          <View style={styles.headText}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {!!sub && (
              <Text style={styles.sub} numberOfLines={1}>
                {sub}
              </Text>
            )}
            {!!meta && (
              <Text style={styles.meta} numberOfLines={1}>
                {meta}
              </Text>
            )}
            {!!authority && (
              <Text style={styles.authority} numberOfLines={2} accessibilityLabel={`Hatósági gép: ${authority}`}>
                {authority}
              </Text>
            )}
            {photo && (
              <Text style={styles.credit} numberOfLines={2}>
                Fotó: {photo.photographer} / planespotters.net
              </Text>
            )}
          </View>
          {props.onShare &&
            (props.sharing ? (
              <View style={styles.close} accessible accessibilityLabel="Kártya készül…" accessibilityLiveRegion="polite">
                <ActivityIndicator size="small" color={styles.closeText.color} />
              </View>
            ) : (
              <Pressable
                onPress={props.onShare}
                accessibilityRole="button"
                accessibilityLabel="Megosztás"
                style={({ pressed }) => [styles.close, pressed && styles.pressed]}
              >
                <ShareIcon color={styles.closeText.color} />
              </Pressable>
            ))}
          <Pressable
            onPress={props.onClose}
            accessibilityRole="button"
            accessibilityLabel="Adatlap bezárása"
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.content}
        scrollEnabled={expanded}
        // Lecsukva csak a sáv látszik; a tartalom ne lógjon ki a navigációs sáv mögött.
        style={!expanded && styles.hidden}
        pointerEvents={expanded ? 'auto' : 'none'}
        importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
      >
        {selection.kind === 'stale' && (
          <View style={styles.stale} accessibilityLiveRegion="polite">
            <Text style={styles.staleText}>Nincs friss adat</Text>
          </View>
        )}

        <Pressable
          onPress={() => onEvent(following ? 'followEnd' : 'follow')}
          // Elévült gépet nem lehet követni (a Követés vége viszont mindig működik).
          disabled={!following && selection.kind !== 'live'}
          accessibilityRole="button"
          accessibilityLabel={following ? 'Követés vége' : 'Követés'}
          accessibilityState={{ selected: following, disabled: !following && selection.kind !== 'live' }}
          style={({ pressed }) => [
            styles.followBtn,
            following && styles.followBtnOn,
            !following && selection.kind !== 'live' && styles.disabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.followBtnText, following && styles.followBtnTextOn]}>
            {following ? '◉ Követés vége' : '◎ Követés'}
          </Text>
        </Pressable>

        <RouteBar route={route} doubtful={route !== null && route !== 'loading' && !isRoutePlausible(p, route)} />
        {pro && !!live?.routeSource && route !== null && route !== 'loading' && (
          <Text style={styles.routeSource}>Forrás: {live.routeSource}</Text>
        )}

        {pro ? (
          <>
            <Text style={styles.hint}>Koppints egy kártyára a magyar magyarázathoz</Text>
            <View style={styles.grid}>
              {stats.map((s) => (
                <StatCard key={s.key} stat={s} onInfo={setInfo} />
              ))}
            </View>
          </>
        ) : (
          <View style={styles.grid}>
            {buildSimpleStats(p, units).map((s) => (
              <View key={s.key} style={styles.simpleCard} accessible accessibilityLabel={`${s.label}: ${s.value}`}>
                <Text style={styles.simpleLabel}>{s.label}</Text>
                <Text style={styles.simpleValue}>{s.value}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <PhotoViewer photo={photo} title={title} visible={photoOpen} onClose={() => setPhotoOpen(false)} />

      <Modal visible={info !== null} transparent animationType="fade" onRequestClose={() => setInfo(null)}>
        <Pressable style={styles.backdrop} onPress={() => setInfo(null)} accessibilityLabel="Magyarázat bezárása">
          <Pressable style={styles.dialog} onPress={() => {}}>
            {info && <InfoBody stat={info} />}
            <Pressable
              onPress={() => setInfo(null)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.ok, pressed && styles.pressed]}
            >
              <Text style={styles.okText}>Értem</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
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
  hidden: { opacity: 0 },
  grip: { paddingTop: 10, paddingBottom: 8, paddingHorizontal: 16, minHeight: 44 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.handle },
  peek: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 32 },
  peekText: { flex: 1, color: t.text, fontSize: 16, fontWeight: '700' },
  followDot: { color: t.accent, fontSize: 14 },
  followEnd: { minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: t.surface2, justifyContent: 'center' },
  followEndText: { color: t.text, fontSize: 13, fontWeight: '600' },
  followBtn: { minHeight: 44, borderRadius: 14, backgroundColor: t.surface2, alignItems: 'center', justifyContent: 'center' },
  followBtnOn: { backgroundColor: t.accentBg },
  disabled: { opacity: 0.45 },
  followBtnText: { color: t.text, fontSize: 15, fontWeight: '600' },
  followBtnTextOn: { color: t.accentText },
  peekClose: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: t.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: 16, paddingBottom: 72, gap: 12 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  headFixed: { paddingHorizontal: 16, paddingBottom: 12 },
  photo: { width: 104, height: 70, borderRadius: 12 },
  photoEmpty: {
    backgroundColor: t.surface2,
    borderWidth: 1,
    borderColor: t.handle,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoText: { color: t.textMuted, fontSize: 11 },
  headText: { flex: 1, gap: 3, minWidth: 0 },
  title: { color: t.text, fontSize: 20, fontWeight: '700', fontFamily: MONO },
  sub: { color: t.text, fontSize: 14 },
  meta: { color: t.textMuted, fontSize: 12 },
  // A katonai ikonszínhez illő piros, sötét háttéren jól olvasható.
  authority: { color: t.dangerText, fontSize: 12, fontWeight: '700', marginTop: 2 },
  credit: { color: t.textMuted, fontSize: 11 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: t.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: t.text, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  stale: { backgroundColor: t.warnBg, borderRadius: 10, padding: 8 },
  staleText: { color: t.warn, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  route: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: t.surface2,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  routeEnd: { alignItems: 'flex-end' },
  // A teljes reptérnevek (pl. „London Heathrow Airport”) se lógjanak ki: mindkét vég legfeljebb ~40%.
  routeSide: { maxWidth: '40%', flexShrink: 1 },
  routeNameEnd: { textAlign: 'right' },
  routeDash: { flex: 1, borderTopWidth: 2, borderColor: t.handle, borderStyle: 'dashed' },
  routeCode: { color: t.text, fontSize: 15, fontWeight: '700', fontFamily: MONO },
  routeName: { color: t.textMuted, fontSize: 11 },
  routeDoubt: { backgroundColor: t.warnBg, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, gap: 3 },
  routeDoubtTitle: { color: t.warn, fontSize: 13, fontWeight: '700' },
  routeDoubtText: { color: t.text, fontSize: 12, lineHeight: 17 },
  routeSource: { color: t.textMuted, fontSize: 11, marginTop: -4 },
  routeMuted: { color: t.textMuted, fontSize: 13, paddingVertical: 6 },
  hint: { color: t.textMuted, fontSize: 11 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  simpleCard: {
    width: '48.5%',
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
  simpleLabel: { color: t.textMuted, fontSize: 12, fontWeight: '600' },
  simpleValue: { color: t.text, fontSize: 18, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: t.backdrop, justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: t.surface, borderRadius: 20, borderWidth: 1, borderColor: t.border, padding: 20, gap: 16 },
  ok: {
    alignSelf: 'flex-end',
    minWidth: 88,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: t.primaryBtn,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  okText: { color: t.onPrimaryBtn, fontSize: 14, fontWeight: '700' },
});
