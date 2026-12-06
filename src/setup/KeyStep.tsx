import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { GUIDES } from './guides';
import { makeStepStyles } from './stepStyles';
import { verifyKey, verifyMessage, type FetchFn, type Service } from './verify';

type Status = { kind: 'idle' } | { kind: 'checking' } | { kind: 'ok' } | { kind: 'error'; message: string };

/** Egy kulcs beállítása: mire kell, hol szerezhető, beillesztés és ellenőrzés. */
export function KeyStep(props: {
  service: Service;
  initialValue: string;
  fetchFn: FetchFn;
  onVerified(key: string): void;
  submitLabel?: string;
}) {
  const s = useThemedStyles(makeStepStyles);
  const { theme } = useTheme();
  const guide = GUIDES[props.service];
  const submitLabel = props.submitLabel ?? 'Kulcs ellenőrzése';
  const [value, setValue] = useState(props.initialValue);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const busy = useRef(false);
  // Bezárás (Mégse, Vissza) után a késve érkező eredmény már nem ment és nem lép tovább.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const check = async () => {
    if (busy.current) return;
    busy.current = true;
    setStatus({ kind: 'checking' });
    const key = value.trim();
    const r = await verifyKey(props.service, key, { fetchFn: props.fetchFn });
    busy.current = false;
    if (!alive.current) return;
    if (r.ok) {
      setStatus({ kind: 'ok' });
      props.onVerified(key);
    } else {
      setStatus({ kind: 'error', message: verifyMessage(props.service, r.reason) });
    }
  };

  const checking = status.kind === 'checking';
  return (
    <View>
      <Text style={s.title} accessibilityRole="header">
        {guide.title}
      </Text>
      <Text style={s.purpose}>{guide.purpose}</Text>
      {guide.steps.map((step, i) => (
        <View key={i} style={s.stepRow}>
          <Text style={s.stepNum}>{i + 1}.</Text>
          <Text style={s.stepText}>{step}</Text>
        </View>
      ))}
      <Pressable
        style={s.secondaryBtn}
        accessibilityRole="link"
        accessibilityLabel={guide.openLabel}
        onPress={() => Linking.openURL(guide.url).catch(() => {})}
      >
        <Text style={s.secondaryText}>{guide.openLabel}</Text>
      </Pressable>
      <TextInput
        style={s.input}
        value={value}
        onChangeText={(t) => {
          setValue(t);
          if (status.kind !== 'checking') setStatus({ kind: 'idle' });
        }}
        placeholder="Kulcs beillesztése"
        placeholderTextColor={theme.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={`${guide.title} kulcs`}
      />
      <Pressable
        style={[s.primaryBtn, checking && s.primaryDisabled]}
        accessibilityRole="button"
        accessibilityLabel={submitLabel}
        accessibilityState={{ disabled: checking, busy: checking }}
        onPress={check}
      >
        <Text style={s.primaryText}>{checking ? 'Ellenőrzés…' : submitLabel}</Text>
      </Pressable>
      <View accessibilityLiveRegion="polite">
        {status.kind === 'ok' && <Text style={s.okText}>✓ A kulcs működik</Text>}
        {status.kind === 'error' && <Text style={s.errorText}>{status.message}</Text>}
      </View>
    </View>
  );
}
