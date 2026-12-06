import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { PlaneQuery } from '../data/findPlane';
import type { Photo } from '../data/photo';
import { DEFAULT_UNITS, fmtAlt, fmtDist, fmtSpeed, type Units } from '../format/units';
import type { FlightStatus } from '../schedule/fids';
import { statusHu } from '../schedule/match';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { TrafficRow } from './traffic';
import { PhotoViewer } from '../plane/PhotoViewer';

const MONO = 'monospace';
const isBad = (s: FlightStatus) => s === 'Canceled' || s === 'CanceledUncertain' || s === 'Diverted';

/** Az érkező/induló jelzés színe. */
export const roleColor = (t: Theme, role: 'arr' | 'dep') => (role === 'arr' ? t.roleArr : t.roleDep);

/** A menetrendi állapot szövegszíne: késés, törlés/elterelés kiemelve. */
const statusTextColor = (t: Theme, s: FlightStatus) => (s === 'Delayed' ? t.warn : isBad(s) ? t.dangerText : t.textMuted);

const hhmm = (ms?: number) => {
  if (ms === undefined) return undefined;
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Egy érkező/induló sor; koppintásra lenyílik az egyszerű adatokkal és az Ugrás gombbal. */
export function TrafficRowView(props: {
  r: TrafficRow;
  open: boolean;
  onPress: () => void;
  onJump?: () => void;
  /** A reptér saját kódja az útvonalsávhoz (IATA, ha van). */
  ourCode: string;
  getPhoto?: (hex: string) => Promise<Photo | null>;
  /** Nem betöltött gép megkeresése; true, ha megvan és a térkép odament. */
  onSearch?: (q: PlaneQuery, signal: AbortSignal) => Promise<boolean>;
  units?: Units;
}) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { r, open } = props;
  const trend = r.vrateFpm === undefined ? '' : r.vrateFpm > 100 ? ' ↑' : r.vrateFpm < -100 ? ' ↓' : '';
  const units = props.units ?? DEFAULT_UNITS;
  const alt = r.altFt !== undefined ? fmtAlt(r.altFt, units.alt) + trend : '';
  const place = r.otherEnd ?? (r.role === 'arr' ? 'ismeretlen honnan' : 'ismeretlen hová');
  const f = r.flight;
  const time = f ? hhmm(f.revisedMs ?? f.schedMs) : undefined;
  const dist = r.distanceKm !== undefined ? fmtDist(r.distanceKm, units.dist) : '';
  const label = f
    ? `${r.callsign}, ${place}, ${time ?? ''}, ${statusHu(f.status)}${r.hex ? ', a térképen' : ''}`
    : `${r.callsign}, ${place}${dist ? `, ${dist}` : ''}, ${r.source === 'db' ? 'adatbázis' : 'becslés'}`;
  return (
    <View>
      <Pressable
        onPress={props.onPress}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={label}
        style={({ pressed }) => [styles.row, open && styles.rowOpen, pressed && styles.pressed]}
      >
        <View style={[styles.roleDot, { backgroundColor: roleColor(t, r.role) }, f && !r.hex && styles.dotOff]} />
        <View style={styles.rowMain}>
          <View style={styles.rowTop}>
            <Text style={[styles.cs, r.numberOnly && styles.csNumber]}>{r.callsign}</Text>
            {!!r.type && (
              <Text style={styles.type} numberOfLines={1}>
                {r.type}
              </Text>
            )}
          </View>
          <Text style={styles.place} numberOfLines={1}>
            {r.role === 'arr' ? `${place} →` : `→ ${place}`}
            {alt ? ` · ${alt}` : ''}
          </Text>
        </View>
        <View style={styles.rowEnd}>
          {f ? (
            <>
              <Text style={styles.dist}>{time ?? '—'}</Text>
              <Text style={[styles.src, { color: statusTextColor(t, f.status) }]}>{statusHu(f.status)}</Text>
            </>
          ) : (
            <>
              <Text style={styles.dist}>{dist}</Text>
              <Text style={[styles.src, { color: r.source === 'db' ? t.dbSource : t.estSource }]}>
                {r.source === 'db' ? 'adatbázis' : 'becslés'}
              </Text>
            </>
          )}
        </View>
      </Pressable>
      {open && (
        <RowDetails
          r={r}
          onJump={props.onJump}
          ourCode={props.ourCode}
          getPhoto={props.getPhoto}
          onSearch={props.onSearch}
          units={units}
        />
      )}
    </View>
  );
}

/** Címkeszínek: háttér és rajta jól olvasható betű. */
function statusTone(t: Theme, s: FlightStatus): { bg: string; fg: string } {
  if (s === 'Delayed') return t.statusChip.warn;
  if (isBad(s)) return t.statusChip.danger;
  if (s === 'Arrived' || s === 'Departed' || s === 'EnRoute') return t.statusChip.ok;
  return { bg: t.surface2, fg: t.text };
}

/** A sor gépének fotója; a kapott fotó a hex-hez kötött, így gépcserénél a régi nem látszik az újnál. */
function usePhoto(hex: string | undefined, getPhoto?: (hex: string) => Promise<Photo | null>) {
  const [got, setGot] = useState<{ hex: string; photo: Photo | null } | null>(null);
  useEffect(() => {
    if (!hex || !getPhoto) return;
    let alive = true;
    getPhoto(hex).then(
      (p) => alive && setGot({ hex, photo: p }),
      () => alive && setGot({ hex, photo: null }),
    );
    return () => {
      alive = false;
    };
  }, [hex, getPhoto]);
  if (!hex || !getPhoto) return null;
  return got?.hex === hex ? got.photo : 'loading';
}

function TimeCard({ title, ms }: { title: string; ms?: number }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.timeCard}>
      <Text style={styles.timeTitle}>{title}</Text>
      <Text style={styles.timeValue}>{hhmm(ms) ?? '—'}</Text>
    </View>
  );
}

/** A betöltött körzeten kívüli gép keresése a járat azonosítóival. */
function SearchButton({ r, onSearch }: { r: TrafficRow; onSearch: (q: PlaneQuery, signal: AbortSignal) => Promise<boolean> }) {
  const styles = useThemedStyles(makeStyles);
  const f = r.flight;
  const q: PlaneQuery = { hex: f?.hex, reg: f?.reg, callsign: f?.callsign };
  const usable = !!(q.hex || q.reg || q.callsign);
  const [state, setState] = useState<'idle' | 'searching' | 'notFound'>('idle');
  // A sor becsukásakor a futó keresés megszakad: késői találat se állapotot, se kamerát ne mozgasson.
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const run = () => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState('searching');
    onSearch(q, c.signal).then(
      (ok) => !c.signal.aborted && setState(ok ? 'idle' : 'notFound'),
      () => !c.signal.aborted && setState('notFound'),
    );
  };
  const disabled = !usable || state === 'searching';
  return (
    <View style={styles.searchBox}>
      <Pressable
        onPress={run}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled, busy: state === 'searching' }}
        accessibilityLabel={`Keresés: ${r.callsign}`}
        style={({ pressed }) => [styles.jump, disabled && styles.jumpOff, pressed && styles.pressed]}
      >
        <Text style={[styles.jumpText, disabled && styles.jumpTextOff]}>
          {!usable ? 'Nincs azonosító' : state === 'searching' ? 'Keresés…' : 'Keresés'}
        </Text>
      </Pressable>
      {state === 'notFound' && (
        <Text style={styles.searchMiss} accessibilityLiveRegion="polite">
          Most nem látható
        </Text>
      )}
    </View>
  );
}

function RowDetails(props: {
  r: TrafficRow;
  onJump?: () => void;
  ourCode: string;
  getPhoto?: (hex: string) => Promise<Photo | null>;
  onSearch?: (q: PlaneQuery, signal: AbortSignal) => Promise<boolean>;
  units: Units;
}) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { r, onJump, ourCode, units } = props;
  const f = r.flight;
  const photo = usePhoto(r.hex ?? f?.hex, props.getPhoto);
  const otherCode = f?.other?.iata ?? f?.other?.icao ?? '—';
  const otherName = f?.other?.name ?? r.otherEnd;
  const [fromCode, toCode] = r.role === 'arr' ? [otherCode, ourCode] : [ourCode, otherCode];
  const [fromName, toName] = r.role === 'arr' ? [otherName, undefined] : [undefined, otherName];
  // Hely-adatok külön cellákban: csak ami van.
  const where = (
    f
      ? [
          ['Terminál', f.terminal],
          ['Kapu', f.gate],
          ['Pálya', f.runway],
          ['Szalag', f.belt],
        ]
      : []
  ).filter((c): c is [string, string] => !!c[1]);
  const [photoOpen, setPhotoOpen] = useState(false);
  const shown = photo && photo !== 'loading' ? photo : null;
  const aircraft = [f?.model ?? r.type, r.reg ?? f?.reg].filter(Boolean).join(' · ');
  const trend = r.vrateFpm === undefined ? '' : r.vrateFpm > 100 ? '↑' : r.vrateFpm < -100 ? '↓' : '';
  const live = [
    r.altFt !== undefined ? fmtAlt(r.altFt, units.alt) : '',
    r.gsKt !== undefined ? fmtSpeed(r.gsKt, units.speed) : '',
    trend,
    r.distanceKm !== undefined ? `${fmtDist(r.distanceKm, units.dist)} a reptértől` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const tone = f ? statusTone(t, f.status) : undefined;
  const title = r.callsign;
  // A járatszám csak kis alcím: a felhasználót a hívójel érdekli.
  const flightLine = f ? [f.number, f.airline].filter(Boolean).join(' · ') : '';
  const routeLabel =
    r.role === 'arr'
      ? `Útvonal: ${otherName ?? '—'} (${otherCode}) → ${ourCode}`
      : `Útvonal: ${ourCode} → ${otherName ?? '—'} (${otherCode})`;

  return (
    <View style={styles.details}>
      <View style={styles.head}>
        {shown ? (
          <Pressable
            onPress={() => setPhotoOpen(true)}
            accessibilityRole="imagebutton"
            accessibilityLabel={`${title} fotója, koppints a nagyításhoz`}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Image source={{ uri: shown.url }} style={styles.photo} />
          </Pressable>
        ) : (
          <View
            style={[styles.photo, styles.photoEmpty, photo === 'loading' && styles.photoWait]}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            {photo !== 'loading' && <Text style={styles.photoText}>fotó</Text>}
          </View>
        )}
        <View style={styles.headText}>
          <View style={styles.headRow}>
            <Text style={styles.headTitle} numberOfLines={1}>
              {title}
            </Text>
            {f && tone && (
              <View style={[styles.badge, { backgroundColor: tone.bg }]}>
                <Text style={[styles.badgeText, { color: tone.fg }]}>{statusHu(f.status)}</Text>
              </View>
            )}
          </View>
          {!!flightLine && (
            <Text style={styles.sub} numberOfLines={1}>
              {flightLine}
            </Text>
          )}
          {!!aircraft && (
            <Text style={styles.sub} numberOfLines={1}>
              {aircraft}
            </Text>
          )}
          {shown && (
            <Text style={styles.credit} numberOfLines={2}>
              Fotó: {shown.photographer} / planespotters.net
            </Text>
          )}
        </View>
      </View>
      <PhotoViewer photo={shown} title={title} visible={photoOpen} onClose={() => setPhotoOpen(false)} />

      {(!!f || !!r.otherEnd) && (
        <View style={styles.route} accessible accessibilityLabel={routeLabel}>
          <View style={styles.routeEnd}>
            <Text style={styles.routeCode}>{fromCode}</Text>
            {!!fromName && (
              <Text style={styles.routeName} numberOfLines={1}>
                {fromName}
              </Text>
            )}
          </View>
          <View style={styles.routeLine}>
            <View style={styles.routeRule} />
            <Text style={styles.routePlane}>✈</Text>
            <View style={styles.routeRule} />
          </View>
          <View style={[styles.routeEnd, styles.routeEndRight]}>
            <Text style={styles.routeCode}>{toCode}</Text>
            {!!toName && (
              <Text style={styles.routeName} numberOfLines={1}>
                {toName}
              </Text>
            )}
          </View>
        </View>
      )}

      {!!f && (
        <View style={styles.times}>
          <TimeCard title="Menetrend" ms={f.schedMs} />
          <TimeCard title="Várható" ms={f.revisedMs} />
          <TimeCard title="Tényleges" ms={f.runwayMs} />
        </View>
      )}

      {where.length > 0 && (
        <View style={styles.cells}>
          {where.map(([k, v]) => (
            <View key={k} style={styles.cell}>
              <Text style={styles.cellLabel}>{k}</Text>
              <Text style={styles.cellValue}>{v}</Text>
            </View>
          ))}
        </View>
      )}
      {!!live && <Text style={styles.detailText}>{live}</Text>}

      {!onJump && props.onSearch ? (
        <SearchButton r={r} onSearch={props.onSearch} />
      ) : (
        <Pressable
          onPress={onJump}
          disabled={!onJump}
          accessibilityRole="button"
          accessibilityState={{ disabled: !onJump }}
          accessibilityLabel={`Ugrás a géphez: ${r.callsign}`}
          style={({ pressed }) => [styles.jump, !onJump && styles.jumpOff, pressed && styles.pressed]}
        >
          <Text style={[styles.jumpText, !onJump && styles.jumpTextOff]}>{onJump ? 'Ugrás' : 'Nincs a térképen'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6, borderBottomWidth: 1, borderColor: t.divider },
  rowOpen: { borderBottomWidth: 0 },
  pressed: { opacity: 0.6 },
  roleDot: { width: 10, height: 10, borderRadius: 5 },
  dotOff: { opacity: 0.35 },
  rowMain: { flex: 1, gap: 3, minWidth: 0 },
  rowTop: { flexDirection: 'row', gap: 8, alignItems: 'baseline' },
  cs: { color: t.text, fontSize: 14, fontWeight: '700', fontFamily: MONO },
  csNumber: { color: t.textMuted, fontWeight: '500' },
  type: { color: t.textMuted, fontSize: 12, flexShrink: 1 },
  place: { color: t.textMuted, fontSize: 12 },
  rowEnd: { alignItems: 'flex-end', gap: 3 },
  dist: { color: t.text, fontSize: 13, fontWeight: '600', fontFamily: MONO },
  src: { fontSize: 11 },
  details: { paddingLeft: 22, paddingBottom: 12, gap: 6, borderBottomWidth: 1, borderColor: t.divider },
  detailText: { color: t.text, fontSize: 13, lineHeight: 18 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 4 },
  headText: { flex: 1, minWidth: 0, gap: 2 },
  // Mint a gép adatlapján: kis kép, koppintásra nagyítás.
  photo: { width: 104, height: 70, borderRadius: 12, backgroundColor: t.surface2 },
  photoEmpty: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border },
  photoWait: { opacity: 0.6 },
  photoText: { color: t.textMuted, fontSize: 11 },
  credit: { color: t.textMuted, fontSize: 11 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { backgroundColor: t.surface2, borderRadius: 10, paddingVertical: 5, paddingHorizontal: 10, gap: 1, minWidth: 64 },
  cellLabel: { color: t.textMuted, fontSize: 11 },
  cellValue: { color: t.text, fontSize: 14, fontWeight: '700', fontFamily: MONO },
  headTitle: { flex: 1, color: t.text, fontSize: 15, fontWeight: '700' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  sub: { color: t.textMuted, fontSize: 12 },
  route: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4 },
  routeEnd: { minWidth: 56 },
  routeEndRight: { alignItems: 'flex-end' },
  routeCode: { color: t.text, fontSize: 18, fontWeight: '700', fontFamily: MONO },
  routeName: { color: t.textMuted, fontSize: 11, maxWidth: 110 },
  routeLine: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  routeRule: { flex: 1, height: 1, backgroundColor: t.handle },
  routePlane: { color: t.text, fontSize: 14 },
  times: { flexDirection: 'row', gap: 6 },
  timeCard: { flex: 1, backgroundColor: t.surface2, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 8, gap: 2 },
  timeTitle: { color: t.textMuted, fontSize: 11 },
  timeValue: { color: t.text, fontSize: 15, fontWeight: '700', fontFamily: MONO },
  jump: {
    marginTop: 6,
    alignSelf: 'flex-start',
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: t.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jumpOff: { backgroundColor: t.surface2 },
  searchBox: { gap: 4 },
  searchMiss: { color: t.warn, fontSize: 12 },
  jumpText: { color: t.onAccent, fontSize: 14, fontWeight: '700' },
  jumpTextOff: { color: t.textMuted, fontWeight: '500' },
});
