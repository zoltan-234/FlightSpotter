import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import type { Plane } from '../data/types';
import { type Theme } from '../theme/tokens';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { SwitchRow } from '../ui/SwitchRow';
import { activeCount, facets, type Facet, type Filters } from './filters';
import { airlineCode, airlineName } from './lookups';
import { searchLoaded, type WorldHit } from './search';

/** Ennyi érték látszik egy kategóriában, a többi a „Továbbiak” gombra. */
const SHOWN = 12;

function plainLabel(p: Plane): string {
  const code = airlineCode(p);
  return [p.callsign?.trim() || p.reg || p.hex.toUpperCase(), p.type, code ? airlineName(code) : undefined].filter(Boolean).join(' · ');
}

function FacetChips(props: { title: string; items: Facet[]; selected?: string; onToggle(value: string): void }) {
  const styles = useThemedStyles(makeStyles);
  const [all, setAll] = useState(false);
  if (props.items.length === 0) return null;
  const shown = all ? props.items : props.items.slice(0, SHOWN);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{props.title}</Text>
      <View style={styles.chips}>
        {shown.map((f) => {
          const on = f.value === props.selected;
          return (
            <Pressable
              key={f.value}
              onPress={() => props.onToggle(f.value)}
              accessibilityRole="button"
              accessibilityLabel={`${props.title}: ${f.label} (${f.count})`}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>
                {f.label} ({f.count})
              </Text>
            </Pressable>
          );
        })}
      </View>
      {props.items.length > SHOWN && (
        <Pressable
          onPress={() => setAll((v) => !v)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
        >
          <Text style={styles.moreText}>{all ? 'Kevesebb' : `Továbbiak (${props.items.length - SHOWN})`}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Keresés (betöltött gépek, majd a világ) és kombinálható szűrők egy lapon. */
export function SearchSheet(props: {
  visible: boolean;
  onClose(): void;
  /** A betöltött gépek pillanatképe. */
  planes(): Plane[];
  filters: Filters;
  onFiltersChange(next: Filters): void;
  onPickLoaded(hex: string): void;
  onPickWorld(hit: WorldHit): void;
  /** Üres lista: nincs találat; null: a keresőszolgáltatás nem érhető el. */
  searchWorld(query: string): Promise<WorldHit[] | null>;
}) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { visible, filters } = props;
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [world, setWorld] = useState<'idle' | 'loading' | 'down' | WorldHit[]>('idle');
  useEffect(() => setWorld('idle'), [query]);
  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);

  // Pillanatkép a lap megnyitásakor: gépelés közben nem számol újra mindent, és a darabszámok sem ugrálnak.
  const planes = useMemo(() => (visible ? props.planes() : []), [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const local = useMemo(() => searchLoaded(planes, query), [planes, query]);
  const fc = useMemo(() => facets(planes, filters), [planes, filters]);
  const set = (patch: Partial<Filters>) => props.onFiltersChange({ ...filters, ...patch });
  const toggle = (key: 'airline' | 'maker' | 'type' | 'country') => (v: string) => set({ [key]: filters[key] === v ? undefined : v });

  // Minden indított világkeresésnek sorszáma van: ha közben átírták a szöveget vagy bezárták a lapot,
  // a késve érkező régi eredményt eldobjuk.
  const worldSeq = useRef(0);
  useEffect(() => {
    worldSeq.current++;
  }, [query, visible]);
  const runWorld = () => {
    const my = ++worldSeq.current;
    setWorld('loading');
    const done = (r: WorldHit[] | 'down') => {
      if (my === worldSeq.current) setWorld(r);
    };
    props.searchWorld(query).then(
      (hits) => done(hits ?? 'down'),
      () => done('down'),
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={styles.backdrop} onPress={props.onClose} accessibilityLabel="Keresés bezárása" />
      <View style={[styles.sheet, { maxHeight: height * 0.88 }]}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            Keresés és szűrők
          </Text>
          <Pressable
            onPress={props.onClose}
            accessibilityRole="button"
            accessibilityLabel="Keresés bezárása"
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Hívójel, lajstrom, típus…"
            placeholderTextColor={t.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="Keresés"
            style={styles.input}
          />
          {local.map((p) => (
            <Pressable
              key={p.hex}
              onPress={() => props.onPickLoaded(p.hex)}
              accessibilityRole="button"
              accessibilityLabel={`Találat: ${plainLabel(p)}`}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Text style={styles.rowText} numberOfLines={1}>
                {plainLabel(p)}
              </Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
          {query.trim().length >= 2 && (
            <Pressable
              onPress={runWorld}
              disabled={world === 'loading'}
              accessibilityRole="button"
              accessibilityLabel="Keresés a világon"
              style={({ pressed }) => [styles.worldBtn, pressed && styles.pressed]}
            >
              <Text style={styles.worldText}>{world === 'loading' ? 'Keresés…' : '🌍 Keresés a világon'}</Text>
            </Pressable>
          )}
          {Array.isArray(world) && world.length === 0 && <Text style={styles.empty}>Nincs találat</Text>}
          {world === 'down' && <Text style={styles.empty}>A keresés most nem érhető el, próbáld később</Text>}
          {Array.isArray(world) &&
            world.map((h) => (
              <Pressable
                key={h.hex}
                onPress={() => props.onPickWorld(h)}
                accessibilityRole="button"
                accessibilityLabel={`Találat: ${h.label}`}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Text style={styles.rowText} numberOfLines={1}>
                  {h.label}
                </Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))}

          <View style={styles.sectionRow}>
            <Text style={styles.section}>Szűrők</Text>
            {activeCount(filters) > 0 && (
              <Pressable
                onPress={() => props.onFiltersChange({})}
                accessibilityRole="button"
                accessibilityLabel="Szűrők törlése"
                style={({ pressed }) => [styles.clearAll, pressed && styles.pressed]}
              >
                <Text style={styles.clearAllText}>Szűrők törlése</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.card}>
            <SwitchRow
              label={`Katonai (${fc.military})`}
              value={!!filters.military}
              onChange={(v) => set(v ? { military: true } : { military: false, country: undefined })}
            />
            <SwitchRow label={`Helikopter (${fc.heli})`} value={!!filters.heli} onChange={(v) => set({ heli: v })} />
          </View>
          {filters.military && (
            <FacetChips title="Ország" items={fc.country} selected={filters.country} onToggle={toggle('country')} />
          )}
          <FacetChips title="Légitársaság" items={fc.airline} selected={filters.airline} onToggle={toggle('airline')} />
          <FacetChips title="Gyártó" items={fc.maker} selected={filters.maker} onToggle={toggle('maker')} />
          <FacetChips title="Típus" items={fc.type} selected={filters.type} onToggle={toggle('type')} />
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
  closeText: { color: t.text, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  content: { gap: 10, paddingTop: 8, paddingBottom: 64 },
  input: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: t.surface2,
    borderWidth: 1,
    borderColor: t.border,
    color: t.text,
    fontSize: 16,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: t.surface2,
  },
  rowText: { flex: 1, color: t.text, fontSize: 15 },
  chevron: { color: t.textMuted, fontSize: 20, paddingLeft: 8 },
  worldBtn: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: t.accent, alignItems: 'center', justifyContent: 'center' },
  worldText: { color: t.accentText, fontSize: 14, fontWeight: '600' },
  empty: { color: t.textMuted, fontSize: 13, textAlign: 'center' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  section: { color: t.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  clearAll: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  clearAllText: { color: t.warn, fontSize: 13, fontWeight: '600' },
  card: { backgroundColor: t.surface2, borderRadius: 14, padding: 14, gap: 8 },
  cardTitle: { color: t.text, fontSize: 14, fontWeight: '600' },
  label: { color: t.text, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: t.mapBase,
    borderWidth: 1,
    borderColor: t.border,
    maxWidth: '100%',
  },
  chipOn: { backgroundColor: t.accentBg, borderColor: t.accent },
  chipText: { color: t.text, fontSize: 13 },
  chipTextOn: { color: t.accentText, fontWeight: '700' },
  more: { minHeight: 44, justifyContent: 'center' },
  moreText: { color: t.accent, fontSize: 13, fontWeight: '600' },
});
