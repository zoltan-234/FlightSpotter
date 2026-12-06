import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/tokens';

/** A varázsló és a cserepárbeszéd közös stílusa. */
export const makeStepStyles = (t: Theme) =>
  StyleSheet.create({
    title: { color: t.text, fontSize: 24, fontWeight: '700' },
    purpose: { color: t.text, fontSize: 16, lineHeight: 22, marginTop: 8 },
    stepRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
    stepNum: { color: t.accent, fontSize: 15, fontWeight: '700', width: 18 },
    stepText: { flex: 1, color: t.text, fontSize: 15, lineHeight: 21 },
    secondaryBtn: {
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      marginTop: 16,
    },
    secondaryText: { color: t.accent, fontSize: 16, fontWeight: '600' },
    input: {
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surface2,
      color: t.text,
      fontSize: 15,
      paddingHorizontal: 14,
      marginTop: 16,
    },
    primaryBtn: {
      minHeight: 52,
      borderRadius: 14,
      backgroundColor: t.primaryBtn,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      marginTop: 12,
    },
    primaryDisabled: { opacity: 0.45 },
    primaryText: { color: t.onPrimaryBtn, fontSize: 16, fontWeight: '700' },
    okText: { color: t.ok, fontSize: 15, fontWeight: '600', marginTop: 10 },
    errorText: { color: t.dangerText, fontSize: 15, lineHeight: 21, marginTop: 10 },
  });
