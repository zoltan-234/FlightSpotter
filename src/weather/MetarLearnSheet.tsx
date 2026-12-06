import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Units } from '../format/units';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { Theme } from '../theme/tokens';
import { parseMetar } from './metar';
import { COMMON_CODES, explainToken, GROUP_NAMES } from './metarText';

const MONO = 'monospace';

/** Tanulás: a mostani METAR színes címkékre bontva; koppintásra a darab magyarázata. */
export function MetarLearnSheet(props: { visible: boolean; raw: string | null; units: Units; onClose(): void }) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { height } = useWindowDimensions();
  const tokens = useMemo(() => (props.raw ? parseMetar(props.raw).tokens : []), [props.raw]);
  /** Alapból az első érdemi darab: a szél (ha nincs, az első). */
  const first = Math.max(0, tokens.findIndex((x) => x.group === 'wind'));
  const [sel, setSel] = useState(first);
  useEffect(() => setSel(first), [first, props.visible]);
  const cur = tokens[sel];
  const card = cur ? explainToken(cur, props.units) : null;

  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={styles.backdrop} onPress={props.onClose} accessibilityLabel="Tanulás bezárása" />
      <View style={[styles.sheet, { height: height * 0.9 }]}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            Hogyan olvasd a METAR-t?
          </Text>
          <Pressable
            onPress={props.onClose}
            accessibilityRole="button"
            accessibilityLabel="Tanulás bezárása"
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {tokens.length === 0 ? (
            <Text style={styles.muted}>Most nincs METAR ehhez a repteréhez.</Text>
          ) : (
            <>
              <Text style={styles.muted}>Koppints egy darabra, és megmutatom, mit jelent.</Text>
              <View style={styles.chips}>
                {tokens.map((tok, i) => {
                  const c = t.metarGroup[tok.group];
                  const on = i === sel;
                  return (
                    <Pressable
                      key={`${i}-${tok.raw}`}
                      onPress={() => setSel(i)}
                      accessibilityRole="button"
                      accessibilityLabel={`${tok.raw}, ${GROUP_NAMES[tok.group]}`}
                      accessibilityState={{ selected: on }}
                      style={({ pressed }) => [
                        styles.chip,
                        { backgroundColor: c.bg, borderColor: on ? c.fg : c.bg },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.chipText, { color: c.fg }]}>{tok.raw}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {card && cur && (
                <View style={[styles.card, { borderColor: t.metarGroup[cur.group].fg }]}>
                  <Text style={styles.cardTitle} testID="card-title">
                    {card.name}
                  </Text>
                  <Text style={styles.cardRaw}>{cur.raw}</Text>
                  <Text style={styles.now}>{card.now}</Text>
                  <Text style={styles.howToTitle}>Hogyan olvasd</Text>
                  <Text style={styles.howTo}>{card.howTo}</Text>
                </View>
              )}
            </>
          )}

          <Text style={styles.section}>Gyakori jelölések</Text>
          <View style={styles.list}>
            {COMMON_CODES.map((c) => (
              <View key={c.code} style={styles.codeRow}>
                <Text style={styles.code}>{c.code}</Text>
                <Text style={styles.meaning}>{c.meaning}</Text>
              </View>
            ))}
          </View>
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
  content: { paddingTop: 8, paddingBottom: 40, gap: 12 },
  muted: { color: t.textMuted, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, minWidth: 44, borderRadius: 10, borderWidth: 2, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 15, fontWeight: '700', fontFamily: MONO },
  card: { backgroundColor: t.surface2, borderRadius: 14, borderWidth: 1, padding: 14, gap: 6 },
  cardTitle: { color: t.text, fontSize: 17, fontWeight: '700' },
  cardRaw: { color: t.textMuted, fontSize: 13, fontFamily: MONO },
  now: { color: t.text, fontSize: 15, lineHeight: 22 },
  howToTitle: { color: t.textMuted, fontSize: 12, fontWeight: '700', marginTop: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  howTo: { color: t.text, fontSize: 14, lineHeight: 21 },
  section: { color: t.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 8 },
  list: { backgroundColor: t.surface2, borderRadius: 14, padding: 12, gap: 10 },
  codeRow: { flexDirection: 'row', gap: 12 },
  code: { color: t.text, fontSize: 13, fontWeight: '700', fontFamily: MONO, width: 92 },
  meaning: { color: t.text, fontSize: 13, flex: 1, lineHeight: 19 },
  pressed: { opacity: 0.6 },
});
