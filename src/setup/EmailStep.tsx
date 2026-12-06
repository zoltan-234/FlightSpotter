import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import { isValidEmail } from './credentials';
import { EMAIL_REASON } from './guides';
import { makeStepStyles } from './stepStyles';

/** A gépfotókhoz kért saját e-mail-cím, indoklással. Csak formai ellenőrzés. */
export function EmailStep(props: { initialValue: string; onSaved(email: string): void; submitLabel?: string }) {
  const s = useThemedStyles(makeStepStyles);
  const { theme } = useTheme();
  const submitLabel = props.submitLabel ?? 'Tovább';
  const [value, setValue] = useState(props.initialValue);
  const valid = isValidEmail(value);
  return (
    <View>
      <Text style={s.title} accessibilityRole="header">
        E-mail a gépfotókhoz
      </Text>
      <Text style={s.purpose}>{EMAIL_REASON}</Text>
      <TextInput
        style={s.input}
        value={value}
        onChangeText={setValue}
        placeholder="nev@pelda.hu"
        placeholderTextColor={theme.textMuted}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        accessibilityLabel="E-mail-cím"
      />
      <Pressable
        style={[s.primaryBtn, !valid && s.primaryDisabled]}
        accessibilityRole="button"
        accessibilityLabel={submitLabel}
        accessibilityState={{ disabled: !valid }}
        disabled={!valid}
        onPress={() => props.onSaved(value.trim())}
      >
        <Text style={s.primaryText}>{submitLabel}</Text>
      </Pressable>
    </View>
  );
}
