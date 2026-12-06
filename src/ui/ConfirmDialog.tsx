import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { Theme } from '../theme/tokens';

/** Megerősítő ablak az app stílusában (a rendszer-ablak helyett): cím, szöveg, Mégse és OK. */
export function ConfirmDialog(props: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm(): void;
  onCancel(): void;
}) {
  const styles = useThemedStyles(makeStyles);
  const ok = props.confirmLabel ?? 'OK';
  const cancel = props.cancelLabel ?? 'Mégse';
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onCancel}>
      <View style={styles.wrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={props.onCancel} accessibilityLabel="Ablak bezárása" />
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            {props.title}
          </Text>
          <Text style={styles.message}>{props.message}</Text>
          <View style={styles.row}>
            <Pressable
              onPress={props.onCancel}
              accessibilityRole="button"
              accessibilityLabel={cancel}
              style={({ pressed }) => [styles.btn, styles.secondary, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>{cancel}</Text>
            </Pressable>
            <Pressable
              onPress={props.onConfirm}
              accessibilityRole="button"
              accessibilityLabel={ok}
              style={({ pressed }) => [styles.btn, styles.primary, pressed && styles.pressed]}
            >
              <Text style={styles.primaryText}>{ok}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { flex: 1, backgroundColor: t.backdrop, justifyContent: 'center', padding: 24 },
    card: { backgroundColor: t.surface, borderRadius: 20, borderWidth: 1, borderColor: t.border, padding: 20, gap: 12 },
    title: { color: t.text, fontSize: 18, fontWeight: '700' },
    message: { color: t.text, fontSize: 15, lineHeight: 22 },
    row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
    btn: { minHeight: 44, minWidth: 88, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    secondary: { backgroundColor: t.surface2 },
    secondaryText: { color: t.text, fontSize: 15, fontWeight: '600' },
    primary: { backgroundColor: t.accent },
    primaryText: { color: t.onAccent, fontSize: 15, fontWeight: '700' },
    pressed: { opacity: 0.6 },
  });
