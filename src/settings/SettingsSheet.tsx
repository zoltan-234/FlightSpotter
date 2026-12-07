import { useEffect, useState } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Plane } from '../data/types';
import { AIRLABS_MONTHLY, type AirlabsUsage } from '../data/airlabs';
import { quotaText, type Quota } from '../schedule/quota';
import { maskKey, type Credentials } from '../setup/credentials';
import { PRIVACY_BLOCKS, PRIVACY_TITLE } from './privacyText';
import type { Service } from '../setup/verify';
import { PLANE_IMAGES } from '../map/planeImages';
import { PLANE_COLOR_HEX, PLANE_COLOR_IDS, PLANE_COLOR_NAMES } from '../map/planePalette';
import { DEFAULT_PLANE_COLORS, duplicateOf, PLANE_GROUPS, type PlaneColors } from './planeColorPrefs';
import { unitsOf, type UnitSystem } from './unitPrefs';
import { type Scheme, type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { SwitchRow } from '../ui/SwitchRow';
import {
  BG_OPACITIES,
  COLOR_IDS,
  COLOR_NAMES,
  contrastRatio,
  labelText,
  PALETTE,
  type ColorId,
  type LabelField,
  type LabelPrefs,
} from './labelPrefs';

/** Mértékegység-választás: rendszer, gombfelirat, kis segédszöveg, akadálymentességi címke. */
const UNIT_CHOICES: [UnitSystem, string, string, string][] = [
  ['metric', 'Metrikus', 'm, km/h', 'Metrikus: méter, km/h'],
  ['aviation', 'Repülős', 'ft, kt', 'Repülős: láb, csomó'],
];

const SCHEME_CHOICES: [Scheme, string][] = [
  ['dark', 'Sötét'],
  ['light', 'Világos'],
];

const FIELD_NAMES: [LabelField, string][] = [
  ['callsign', 'Hívójel'],
  ['reg', 'Lajstrom'],
  ['type', 'Típus'],
  ['alt', 'Magasság'],
  ['speed', 'Sebesség'],
  ['vrate', 'Emelkedés/süllyedés'],
];

/** Az előnézet mintagépe. */
const SAMPLE: Plane = {
  hex: '471fa3', callsign: 'WZZ2376', reg: 'HA-LDI', type: 'A320', lat: 47, lon: 19, altFt: 10200, gsKt: 283,
  vrateFpm: -900, onGround: false, dbMil: false, seenPosS: 0, tFixMs: 0, lastSeenMs: 0, trail: [],
};

const hexA = (hex: string, a: number) =>
  `${hex}${Math.round(a * 255).toString(16).padStart(2, '0').toUpperCase()}`;

function Swatches(props: { label: string; value: ColorId; onPick(c: ColorId): void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.swatches}>
      {COLOR_IDS.map((c) => {
        const on = c === props.value;
        return (
          <Pressable
            key={c}
            onPress={() => props.onPick(c)}
            accessibilityRole="button"
            accessibilityLabel={`${props.label}: ${COLOR_NAMES[c]}`}
            accessibilityState={{ selected: on }}
            style={styles.swatchHit}
          >
            <View style={[styles.swatch, { backgroundColor: PALETTE[c] }, on && styles.swatchOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Beállítások lap: gépfeliratok és a menetrend havi kerete. */
type Page = 'main' | 'labels' | 'colors' | 'account' | 'privacy' | 'sources';

const PAGE_TITLES: Record<Page, string> = {
  main: 'Beállítások',
  labels: 'Gépfeliratok',
  colors: 'Gépszínek',
  account: 'Fiók és kulcsok',
  privacy: PRIVACY_TITLE,
  sources: 'Adatforrások',
};

export function SettingsSheet(props: {
  visible: boolean;
  onClose(): void;
  loadQuota(): Promise<Quota | null>;
  /** Az első indításkor megadott kulcsok és e-mail; a Csere gomb a `onReplace`-t hívja. */
  credentials: Credentials;
  onReplace(target: Service | 'email'): void;
  labels: LabelPrefs;
  onLabelsChange(next: LabelPrefs): void;
  loadAirlabsUsage(): Promise<AirlabsUsage>;
  unitSystem: UnitSystem;
  onUnitSystemChange(next: UnitSystem): void;
  pro: boolean;
  onProChange(next: boolean): void;
  /** Nyomvonal a kiválasztott gép mögött. */
  trail: boolean;
  onTrailChange(next: boolean): void;
  /** Indító videó az app indításakor (a következő indításkor érvényes). */
  intro: boolean;
  onIntroChange(next: boolean): void;
  planeColors: PlaneColors;
  onPlaneColorsChange(next: PlaneColors): void;
}) {
  const styles = useThemedStyles(makeStyles);
  const { visible, loadQuota, loadAirlabsUsage, labels, credentials } = props;
  const hasKey = credentials.aerodataboxKey !== '';
  const hasAirlabsKey = credentials.airlabsKey !== '';
  const [quota, setQuota] = useState<Quota | null | 'loading'>('loading');
  const [usage, setUsage] = useState<AirlabsUsage | null | 'loading'>('loading');
  const [page, setPage] = useState<Page>('main');
  const { height } = useWindowDimensions();
  const { theme: t, setScheme } = useTheme();
  const set = (patch: Partial<LabelPrefs>) => props.onLabelsChange({ ...labels, ...patch });

  useEffect(() => {
    if (!visible) {
      setPage('main');
      return;
    }
    let alive = true;
    setQuota('loading');
    setUsage('loading');
    loadQuota().then(
      (q) => alive && setQuota(q),
      () => alive && setQuota(null),
    );
    loadAirlabsUsage().then(
      (u) => alive && setUsage(u),
      () => alive && setUsage(null),
    );
    return () => {
      alive = false;
    };
    // A kulcscsere után is újratölt (a tárolt keret közben nullázódott).
  }, [visible, loadQuota, loadAirlabsUsage, credentials]);

  /** Android vissza: aloldalról a főoldalra, a főoldalról bezár. */
  const back = () => (page !== 'main' ? setPage('main') : props.onClose());
  const summary = labels.enabled
    ? `${FIELD_NAMES.filter(([f]) => labels.fields[f]).map(([, n]) => n).join(', ') || 'Nincs mező'} · ${COLOR_NAMES[labels.textColor]}`
    : 'Kikapcsolva';
  const usageText = !hasAirlabsKey
    ? 'Nincs kulcs beállítva'
    : usage === 'loading'
      ? 'Betöltés…'
      : `${usage?.count ?? 0} / ${AIRLABS_MONTHLY} lekérés ebben a hónapban`;

  const preview = labelText(SAMPLE, labels.fields, unitsOf(props.unitSystem));
  const lowContrast = labels.bg && contrastRatio(PALETTE[labels.textColor], PALETTE[labels.bgColor]) < 4.5;

  return (
    <Modal testID="settings-modal" visible={visible} transparent animationType="slide" onRequestClose={back}>
      <Pressable style={styles.backdrop} onPress={props.onClose} accessibilityLabel="Beállítások bezárása" />
      <View style={[styles.sheet, { maxHeight: height * 0.85 }]}>
        <View style={styles.header}>
          {page !== 'main' && (
            <Pressable
              onPress={() => setPage('main')}
              accessibilityRole="button"
              accessibilityLabel="Vissza a beállításokhoz"
              style={({ pressed }) => [styles.back, pressed && styles.pressed]}
            >
              <Text style={styles.backText}>‹ Vissza</Text>
            </Pressable>
          )}
          <Text style={styles.title} accessibilityRole="header">
            {PAGE_TITLES[page]}
          </Text>
          <Pressable
            onPress={props.onClose}
            accessibilityRole="button"
            accessibilityLabel="Beállítások bezárása"
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        {/* Oldalváltáskor elölről: az aloldal ne a főoldal görgetésével nyíljon. */}
        <ScrollView key={page} contentContainerStyle={styles.content}>
          {page === 'account' ? (
            <>
              {(
                [
                  ['aerodatabox', 'AeroDataBox-kulcs', maskKey(credentials.aerodataboxKey)],
                  ['airlabs', 'AirLabs-kulcs', maskKey(credentials.airlabsKey)],
                  ['email', 'E-mail a fotókhoz', credentials.photoEmail || 'Nincs megadva'],
                ] as const
              ).map(([target, label, value]) => (
                <View key={target} style={[styles.card, styles.credRow]}>
                  <View style={styles.credText}>
                    <Text style={styles.label}>{label}</Text>
                    <Text style={styles.value}>{value}</Text>
                  </View>
                  <Pressable
                    style={({ pressed }) => [styles.credBtn, pressed && styles.pressed]}
                    onPress={() => props.onReplace(target)}
                    accessibilityRole="button"
                    accessibilityLabel={target === 'email' ? 'E-mail cseréje' : `${label} cseréje`}
                  >
                    <Text style={styles.credBtnText}>Csere</Text>
                  </Pressable>
                </View>
              ))}

            </>
          ) : page === 'privacy' ? (
            <>
              {PRIVACY_BLOCKS.map((b) => (
                <View key={b.title} style={styles.card}>
                  <Text style={styles.cardTitle}>{b.title}</Text>
                  {b.body.map((line) => (
                    <Text key={line} style={styles.value}>
                      {line}
                    </Text>
                  ))}
                </View>
              ))}

            </>
          ) : page === 'sources' ? (
            <>
              <View style={styles.card}>
                <Text style={styles.label}>Repülők helyzete</Text>
                <Text style={styles.value}>adsb.fi (elsődleges) · adsb.lol (tartalék)</Text>
                <Text style={styles.note}>Önkéntesek vevőiből gyűjtött nyílt ADS-B adat, nem kereskedelmi használatra.</Text>
                <View style={styles.links}>
                  {(['adsb.fi', 'adsb.lol'] as const).map((site) => (
                    <Pressable
                      key={site}
                      onPress={() => void Linking.openURL(`https://${site}`).catch(() => {})}
                      accessibilityRole="link"
                      accessibilityLabel={`${site} weboldal megnyitása`}
                      style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.backText}>{site} ↗</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>Térkép</Text>
                <Text style={styles.value}>MapLibre · OpenFreeMap · © OpenStreetMap</Text>
                <Text style={styles.note}>Térképmotor, térképstílus és térképadat (ODbL).</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>AeroDataBox menetrend</Text>
                <Text style={styles.value}>
                  {quota === 'loading' ? 'Betöltés…' : quotaText(quota, Date.now(), hasKey)}
                </Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>AirLabs útvonalak</Text>
                <Text style={styles.value}>{usageText}</Text>
                {hasAirlabsKey && <Text style={styles.note}>Az app saját lekéréseit számolja.</Text>}
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>Katonai és hatósági gépek</Text>
                <Text style={styles.value}>plane-alert-db · ODbL 1.0</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>Légitársaságok</Text>
                <Text style={styles.value}>OpenFlights · ODbL 1.0</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>Időjárás-előrejelzés</Text>
                <Text style={styles.value}>Open-Meteo · CC BY 4.0</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>Csapadékradar</Text>
                <Text style={styles.value}>RainViewer</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>Időjárás (METAR)</Text>
                <Text style={styles.value}>aviationweather.gov</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>Pályák</Text>
                <Text style={styles.value}>OurAirports · közkincs</Text>
              </View>
              <View style={styles.card}>
                <Text style={styles.label}>Ország a gép adókódjából</Text>
                <Text style={styles.value}>ICAO Annex 10 · tar1090</Text>
              </View>
            </>
          ) : page === 'colors' ? (
            <>
              {PLANE_GROUPS.map(([g, name, icon]) => {
                const dup = duplicateOf(props.planeColors, g);
                return (
                  <View key={g} style={styles.card}>
                    <View style={styles.colorHead}>
                      <Image source={PLANE_IMAGES[`${icon}-${props.planeColors[g]}`]} style={styles.colorIcon} />
                      <Text style={styles.cardTitle}>{name}</Text>
                    </View>
                    <View style={styles.swatches}>
                      {PLANE_COLOR_IDS.map((c) => {
                        const on = c === props.planeColors[g];
                        return (
                          <Pressable
                            key={c}
                            onPress={() => props.onPlaneColorsChange({ ...props.planeColors, [g]: c })}
                            accessibilityRole="button"
                            accessibilityLabel={`${name}: ${PLANE_COLOR_NAMES[c]}`}
                            accessibilityState={{ selected: on }}
                            style={styles.swatchHit}
                          >
                            <View style={[styles.swatch, { backgroundColor: PLANE_COLOR_HEX[c] }, on && styles.swatchOn]} />
                          </Pressable>
                        );
                      })}
                    </View>
                    {!!dup && <Text style={styles.warn}>Ugyanaz a szín, mint: {dup}</Text>}
                  </View>
                );
              })}
              <Text style={styles.note}>A vészhelyzetet jelző gép (7500/7600/7700) mindig piros.</Text>
              <Pressable
                onPress={() => props.onPlaneColorsChange(DEFAULT_PLANE_COLORS)}
                accessibilityRole="button"
                accessibilityLabel="Alapszínek visszaállítása"
                style={({ pressed }) => [styles.resetBtn, pressed && styles.pressed]}
              >
                <Text style={styles.resetText}>Alapszínek visszaállítása</Text>
              </Pressable>
            </>
          ) : page === 'main' ? (
            <>
              <Pressable
                onPress={() => setPage('labels')}
                accessibilityRole="button"
                accessibilityLabel={`Gépfeliratok: ${summary}`}
                style={({ pressed }) => [styles.card, styles.navRow, pressed && styles.pressed]}
              >
                <View style={styles.navText}>
                  <Text style={styles.label}>Gépfeliratok</Text>
                  <Text style={styles.value}>{summary}</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>

              <Pressable
                onPress={() => setPage('colors')}
                accessibilityRole="button"
                accessibilityLabel="Gépszínek: leszálló, felszálló, normál, katonai, helikopter"
                style={({ pressed }) => [styles.card, styles.navRow, pressed && styles.pressed]}
              >
                <View style={styles.colorStrip}>
                  {PLANE_GROUPS.map(([g]) => (
                    <View key={g} style={[styles.colorDot, { backgroundColor: PLANE_COLOR_HEX[props.planeColors[g]] }]} />
                  ))}
                </View>
                <View style={styles.navText}>
                  <Text style={styles.label}>Gépszínek</Text>
                  <Text style={styles.value}>Leszálló, felszálló, normál, katonai, helikopter</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Megjelenés</Text>
                <View style={styles.segment}>
                  {SCHEME_CHOICES.map(([sc, name]) => {
                    const on = sc === t.scheme;
                    return (
                      <Pressable
                        key={sc}
                        onPress={() => setScheme(sc)}
                        accessibilityRole="button"
                        accessibilityLabel={`${name} megjelenés`}
                        accessibilityState={{ selected: on }}
                        style={[styles.segBtn, on && styles.segOn]}
                      >
                        <Text style={[styles.segText, on && styles.segTextOn]}>{name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Mértékegységek</Text>
                <View style={styles.segment}>
                  {UNIT_CHOICES.map(([sys, name, hint, label]) => {
                    const on = sys === props.unitSystem;
                    return (
                      <Pressable
                        key={sys}
                        onPress={() => props.onUnitSystemChange(sys)}
                        accessibilityRole="button"
                        accessibilityLabel={label}
                        accessibilityState={{ selected: on }}
                        style={[styles.segBtn, on && styles.segOn]}
                      >
                        <Text style={[styles.segText, on && styles.segTextOn]}>{name}</Text>
                        <Text style={styles.segHint}>{hint}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.card}>
                <SwitchRow label="Pro mód" value={props.pro} onChange={props.onProChange} />
                <Text style={styles.note}>Bekapcsolva minden repülési adat, légiforgalmi rövidítésekkel</Text>
              </View>

              <View style={styles.card}>
                <SwitchRow label="Nyomvonal a kiválasztott gép mögött" value={props.trail} onChange={props.onTrailChange} />
                <Text style={styles.note}>A gép megtett útja az elmúlt percekből, borostyán vonallal</Text>
              </View>

              <View style={styles.card}>
                <SwitchRow label="Indító videó" value={props.intro} onChange={props.onIntroChange} />
                <Text style={styles.note}>A következő indításkor érvényes</Text>
              </View>

              <Text style={styles.section}>Adatok</Text>
              <Pressable
                onPress={() => setPage('account')}
                accessibilityRole="button"
                accessibilityLabel={`Fiók és kulcsok: AeroDataBox, AirLabs, e-mail a fotókhoz`}
                style={({ pressed }) => [styles.card, styles.navRow, pressed && styles.pressed]}
              >
                <View style={styles.navText}>
                  <Text style={styles.label}>Fiók és kulcsok</Text>
                  <Text style={styles.value}>AeroDataBox, AirLabs, e-mail a fotókhoz</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
              <Pressable
                onPress={() => setPage('privacy')}
                accessibilityRole="button"
                accessibilityLabel={`Adatvédelem és felhasználás: Nincs szerver, minden a telefonon marad`}
                style={({ pressed }) => [styles.card, styles.navRow, pressed && styles.pressed]}
              >
                <View style={styles.navText}>
                  <Text style={styles.label}>Adatvédelem és felhasználás</Text>
                  <Text style={styles.value}>Nincs szerver, minden a telefonon marad</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
              <Pressable
                onPress={() => setPage('sources')}
                accessibilityRole="button"
                accessibilityLabel={`Adatforrások: Keretek és a felhasznált adatbázisok`}
                style={({ pressed }) => [styles.card, styles.navRow, pressed && styles.pressed]}
              >
                <View style={styles.navText}>
                  <Text style={styles.label}>Adatforrások</Text>
                  <Text style={styles.value}>Keretek és a felhasznált adatbázisok</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </>
          ) : (
            <>
          <View style={styles.preview} accessibilityLabel="Felirat előnézete">
            <Text style={styles.previewPlane}>✈</Text>
            {labels.enabled && preview !== '' ? (
              <Text
                style={[
                  styles.previewLabel,
                  { color: PALETTE[labels.textColor] },
                  labels.bg ? { backgroundColor: hexA(PALETTE[labels.bgColor], labels.bgOpacity) } : styles.previewHalo,
                ]}
              >
                {preview}
              </Text>
            ) : (
              <Text style={styles.previewOff}>{labels.enabled ? 'Nincs kiválasztott mező' : 'Feliratok kikapcsolva'}</Text>
            )}
          </View>
          {lowContrast && <Text style={styles.warn}>Nehezen olvasható színpár</Text>}

          <View style={styles.card}>
            <SwitchRow label="Feliratok" value={labels.enabled} onChange={(v) => set({ enabled: v })} />
          </View>

          {labels.enabled && (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Mit írjon ki</Text>
                {FIELD_NAMES.map(([f, name]) => (
                  <SwitchRow
                    key={f}
                    label={name}
                    value={labels.fields[f]}
                    onChange={(v) => set({ fields: { ...labels.fields, [f]: v } })}
                  />
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Betűszín</Text>
                <Swatches label="Betűszín" value={labels.textColor} onPick={(c) => set({ textColor: c })} />
              </View>

              <View style={styles.card}>
                <SwitchRow label="Háttér" value={labels.bg} onChange={(v) => set({ bg: v })} />
                {labels.bg && (
                  <>
                    <Swatches label="Háttérszín" value={labels.bgColor} onPick={(c) => set({ bgColor: c })} />
                    <View style={styles.segment}>
                      {BG_OPACITIES.map((o) => {
                        const on = o === labels.bgOpacity;
                        return (
                          <Pressable
                            key={o}
                            onPress={() => set({ bgOpacity: o })}
                            accessibilityRole="button"
                            accessibilityLabel={`Átlátszóság ${Math.round(o * 100)}%`}
                            accessibilityState={{ selected: on }}
                            style={[styles.segBtn, on && styles.segOn]}
                          >
                            <Text style={[styles.segText, on && styles.segTextOn]}>{Math.round(o * 100)} %</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}
              </View>
            </>
          )}

            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: t.backdrop },
  sheet: {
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
  back: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingRight: 12 },
  backText: { color: t.accent, fontSize: 15, fontWeight: '600' },
  navRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  navText: { flex: 1, gap: 2 },
  chevron: { color: t.textMuted, fontSize: 24, paddingLeft: 8 },
  colorStrip: { flexDirection: 'row', gap: 4, marginRight: 12 },
  colorDot: { width: 12, height: 12, borderRadius: 6 },
  colorHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  colorIcon: { width: 32, height: 32 },
  resetBtn: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' },
  resetText: { color: t.text, fontSize: 14, fontWeight: '600' },
  note: { color: t.textMuted, fontSize: 11 },
  closeText: { color: t.text, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  links: { flexDirection: 'row', gap: 16 },
  linkBtn: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  content: { gap: 12, paddingTop: 8, paddingBottom: 64 },
  section: { color: t.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  preview: {
    height: 92,
    borderRadius: 14,
    backgroundColor: t.mapBase,
    borderWidth: 1,
    borderColor: t.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  previewPlane: { color: t.planeDefault, fontSize: 22 },
  previewLabel: { fontSize: 12, lineHeight: 16, paddingHorizontal: 4, paddingVertical: 2 },
  previewHalo: { textShadowColor: '#000000', textShadowRadius: 2, textShadowOffset: { width: 0, height: 0 } },
  previewOff: { color: t.textMuted, fontSize: 12 },
  warn: { color: t.warn, fontSize: 12 },
  card: { backgroundColor: t.surface2, borderRadius: 14, padding: 14, gap: 8 },
  cardTitle: { color: t.text, fontSize: 14, fontWeight: '600' },
  label: { color: t.text, fontSize: 14 },
  value: { color: t.textMuted, fontSize: 13, lineHeight: 19 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap' },
  swatchHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  // Halvány körvonal, hogy a sötét minta is látsszon a kártyán.
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: t.border },
  swatchOn: { borderColor: t.swatchRing, transform: [{ scale: 1.1 }] },
  segment: { flexDirection: 'row', gap: 4, backgroundColor: t.mapBase, borderRadius: 12, padding: 4 },
  segBtn: { flex: 1, minHeight: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: t.border },
  segText: { color: t.textMuted, fontSize: 13 },
  segTextOn: { color: t.text, fontWeight: '700' },
  segHint: { color: t.textMuted, fontSize: 11 },
  credRow: { flexDirection: 'row', alignItems: 'center' },
  credText: { flex: 1, gap: 2 },
  credBtn: {
    minHeight: 44,
    minWidth: 64,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: t.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  credBtnText: { color: t.accent, fontSize: 14, fontWeight: '600' },
});
