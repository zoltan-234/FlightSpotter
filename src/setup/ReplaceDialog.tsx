import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import type { Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { Credentials } from './credentials';
import { EmailStep } from './EmailStep';
import { KeyStep } from './KeyStep';
import type { FetchFn, Service } from './verify';

/** Egy kulcs vagy az e-mail cseréje a Beállításokból, ugyanazzal a lépéssel és ellenőrzéssel, mint a varázslóban. */
export function ReplaceDialog(props: {
  target: Service | 'email' | null;
  credentials: Credentials;
  fetchFn: FetchFn;
  onReplaced(next: Credentials, target: Service | 'email'): void;
  onClose(): void;
}) {
  const st = useThemedStyles(makeStyles);
  const { target, credentials: c } = props;
  return (
    <Modal visible={target !== null} animationType="slide" onRequestClose={props.onClose}>
      {/* A billentyűzet ne takarja a mezőt és a gombot. */}
      <KeyboardAvoidingView style={st.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={st.content} keyboardShouldPersistTaps="handled">
          {target === 'email' && (
            <EmailStep
              initialValue={c.photoEmail}
              submitLabel="Mentés"
              onSaved={(e) => props.onReplaced({ ...c, photoEmail: e }, 'email')}
            />
          )}
          {(target === 'aerodatabox' || target === 'airlabs') && (
            <KeyStep
              key={target}
              service={target}
              initialValue=""
              fetchFn={props.fetchFn}
              submitLabel="Ellenőrzés és mentés"
              onVerified={(k) =>
                props.onReplaced({ ...c, ...(target === 'aerodatabox' ? { aerodataboxKey: k } : { airlabsKey: k }) }, target)
              }
            />
          )}
          <Pressable style={st.cancel} onPress={props.onClose} accessibilityRole="button" accessibilityLabel="Mégse">
            <Text style={st.cancelText}>Mégse</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.bg },
    content: { padding: 24, paddingTop: 48 },
    cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    cancelText: { color: t.textMuted, fontSize: 16, fontWeight: '600' },
  });
