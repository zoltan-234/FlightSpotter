import { Image, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Photo } from '../data/photo';
import { THEMES, type Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/ThemeProvider';

/** A fotónézegető mindkét módban sötét. */
const PHOTO = THEMES.dark;

/** Gépfotó nagyítva, felugró ablakban: a gép adatlapja és a torony-nézet közös ablaka. */
export function PhotoViewer(props: { photo: Photo | null; title: string; visible: boolean; onClose(): void }) {
  const styles = useThemedStyles(makeStyles);
  const { photo, title } = props;
  return (
    <Modal visible={props.visible && !!photo} transparent animationType="fade" onRequestClose={props.onClose}>
      <Pressable style={styles.backdrop} onPress={props.onClose} accessibilityLabel="Fotó bezárása">
        {photo && (
          <>
            <Image source={{ uri: photo.url }} style={styles.large} resizeMode="contain" accessibilityLabel={`${title} fotója`} />
            <Text style={styles.credit}>
              {title} · Fotó: {photo.photographer} / planespotters.net
            </Text>
            <View style={styles.actions}>
              <Pressable
                onPress={() => Linking.openURL(photo.link).catch(() => {})}
                accessibilityRole="link"
                style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
              >
                <Text style={styles.btnText}>Megnyitás a planespotters.net-en</Text>
              </Pressable>
              <Pressable
                onPress={props.onClose}
                accessibilityRole="button"
                accessibilityLabel="Fotó bezárása"
                style={({ pressed }) => [styles.ok, pressed && styles.pressed]}
              >
                <Text style={styles.okText}>Bezárás</Text>
              </Pressable>
            </View>
          </>
        )}
      </Pressable>
    </Modal>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: t.backdropStrong, justifyContent: 'center', padding: 16, gap: 14 },
    large: { width: '100%', aspectRatio: 1.5, borderRadius: 12 },
    credit: { color: PHOTO.text, fontSize: 13, textAlign: 'center' },
    actions: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
    btn: {
      minHeight: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: PHOTO.border,
      paddingHorizontal: 14,
      justifyContent: 'center',
    },
    btnText: { color: PHOTO.text, fontSize: 14, fontWeight: '600' },
    ok: {
      minWidth: 88,
      minHeight: 44,
      borderRadius: 12,
      backgroundColor: t.primaryBtn,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    okText: { color: t.onPrimaryBtn, fontSize: 14, fontWeight: '700' },
    pressed: { opacity: 0.6 },
  });
