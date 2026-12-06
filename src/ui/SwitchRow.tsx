import { StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { Theme } from '../theme/tokens';

/** Felirat és kapcsoló egy sorban (Beállítások, Kereső); a kapcsoló akadálymentességi címkéje a felirat. */
export function SwitchRow(props: { label: string; value: boolean; onChange(v: boolean): void }) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{props.label}</Text>
      <Switch
        value={props.value}
        onValueChange={props.onChange}
        accessibilityLabel={props.label}
        trackColor={{ true: t.switchTrackOn, false: t.border }}
        thumbColor={props.value ? t.switchThumbOn : t.switchThumbOff}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 12 },
    label: { color: t.text, fontSize: 14, flexShrink: 1 },
  });
