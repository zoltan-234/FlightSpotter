import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { Theme } from '../theme/tokens';
import { useThemedStyles } from '../theme/ThemeProvider';
import { isValidEmail, type Credentials } from './credentials';
import { EmailStep } from './EmailStep';
import { KeyStep } from './KeyStep';
import { makeStepStyles } from './stepStyles';
import { WELCOME_CONSENT } from '../settings/privacyText';
import type { FetchFn } from './verify';

export type WizardStep = 'welcome' | 'aerodatabox' | 'airlabs' | 'email' | 'done';

const ORDER: WizardStep[] = ['welcome', 'aerodatabox', 'airlabs', 'email', 'done'];
const FADE_MS = 200;

/** Ahol folytatni kell: üres adatnál az üdvözlés, különben az első hiányzó lépés. */
export function firstStep(c: Credentials): WizardStep {
  const hasAdb = c.aerodataboxKey.trim() !== '';
  const hasAl = c.airlabsKey.trim() !== '';
  const hasMail = isValidEmail(c.photoEmail);
  if (!hasAdb && !hasAl && !c.photoEmail.trim()) return 'welcome';
  if (!hasAdb) return 'aerodatabox';
  if (!hasAl) return 'airlabs';
  if (!hasMail) return 'email';
  return 'done';
}

/** Első indítás: lépésenként bekéri és ellenőrzi a két kulcsot és a fotókhoz kellő e-mailt. */
export function SetupWizard(props: {
  initial: Credentials;
  fetchFn: FetchFn;
  onChange(next: Credentials): void;
  onFinish(): void;
}) {
  const s = useThemedStyles(makeStepStyles);
  const w = useThemedStyles(makeStyles);
  const [creds, setCreds] = useState(props.initial);
  const [step, setStep] = useState<WizardStep>(() => firstStep(props.initial));
  const opacity = useRef(new Animated.Value(1)).current;
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive || reduce) return;
        opacity.setValue(0);
        Animated.timing(opacity, { toValue: 1, duration: FADE_MS, useNativeDriver: true }).start();
      });
    return () => {
      alive = false;
    };
  }, [step, opacity]);

  const save = (patch: Partial<Credentials>) => {
    const next = { ...creds, ...patch };
    setCreds(next);
    props.onChange(next);
    // A következő hiányzó lépés; ha minden megvan, a „Kész”.
    const rest = firstStep(next);
    setStep(rest === 'welcome' ? 'aerodatabox' : rest);
  };
  const back = () => setStep(ORDER[Math.max(1, ORDER.indexOf(step) - 1)]);
  const dataIndex = step === 'aerodatabox' ? 1 : step === 'airlabs' ? 2 : step === 'email' ? 3 : 0;

  return (
    // A billentyűzet ne takarja a mezőt és a gombot.
    <KeyboardAvoidingView style={w.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={w.content} keyboardShouldPersistTaps="handled">
        {dataIndex > 0 && (
          <View style={w.top}>
            {dataIndex > 1 ? (
              <Pressable style={w.back} onPress={back} accessibilityRole="button" accessibilityLabel="Vissza">
                <Text style={w.backText}>‹ Vissza</Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Text style={w.counter} accessibilityLabel={`${dataIndex}. lépés a 3-ból`}>
              {`${dataIndex}/3`}
            </Text>
          </View>
        )}
        <Animated.View style={{ opacity }}>
          {step === 'welcome' && (
            <View>
              <Text style={s.title} accessibilityRole="header">
                Üdv a FlightSpotterben!
              </Text>
              <Text style={s.purpose}>
                Mielőtt indulunk, három dolgot kell beállítani: két ingyenes kulcsot a menetrendhez és az útvonalakhoz,
                és egy e-mail-címet a gépfotókhoz. Kb. 5 perc, és mindegyik ingyenes. Lépésenként végigvezetünk.
              </Text>
              <Text style={w.consent}>{WELCOME_CONSENT}</Text>
              <Pressable
                style={s.primaryBtn}
                accessibilityRole="button"
                accessibilityLabel="Kezdjük"
                onPress={() => setStep('aerodatabox')}
              >
                <Text style={s.primaryText}>Kezdjük</Text>
              </Pressable>
            </View>
          )}
          {step === 'aerodatabox' && (
            <KeyStep
              key="aerodatabox"
              service="aerodatabox"
              initialValue={creds.aerodataboxKey}
              fetchFn={props.fetchFn}
              onVerified={(k) => save({ aerodataboxKey: k })}
            />
          )}
          {step === 'airlabs' && (
            <KeyStep
              key="airlabs"
              service="airlabs"
              initialValue={creds.airlabsKey}
              fetchFn={props.fetchFn}
              onVerified={(k) => save({ airlabsKey: k })}
            />
          )}
          {step === 'email' && <EmailStep initialValue={creds.photoEmail} onSaved={(e) => save({ photoEmail: e })} />}
          {step === 'done' && (
            <View>
              <Text style={s.title} accessibilityRole="header">
                Minden kész!
              </Text>
              <Text style={s.purpose}>
                A kulcsok és az e-mail a telefonodon vannak elmentve. Később a Beállításokban bármikor cserélheted őket.
              </Text>
              <Pressable
                style={s.primaryBtn}
                accessibilityRole="button"
                accessibilityLabel="Irány a térkép"
                onPress={props.onFinish}
              >
                <Text style={s.primaryText}>Irány a térkép</Text>
              </Pressable>
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { ...StyleSheet.absoluteFill, backgroundColor: t.bg },
    content: { paddingTop: (StatusBar.currentHeight ?? 24) + 24, paddingHorizontal: 24, paddingBottom: 48 },
    top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    back: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
    backText: { color: t.accent, fontSize: 16, fontWeight: '600' },
    counter: { color: t.textMuted, fontSize: 14, fontWeight: '600' },
    consent: { color: t.textMuted, fontSize: 14, lineHeight: 20, marginTop: 16 },
  });
