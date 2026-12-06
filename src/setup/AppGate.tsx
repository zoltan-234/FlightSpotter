import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { KV } from '../schedule/quota';
import { usePref } from '../settings/jsonPref';
import { useTheme } from '../theme/ThemeProvider';
import { CREDENTIALS_KEY, EMPTY_CREDENTIALS, isSetupComplete, parseCredentials, type Credentials } from './credentials';
import { SetupWizard } from './SetupWizard';
import type { FetchFn } from './verify';

type Phase = 'loading' | 'wizard' | 'app';

/** A térkép csak kész beállítással indul; addig a varázsló látszik. */
export function AppGate(props: {
  kv: KV;
  fetchFn: FetchFn;
  renderApp(c: Credentials, setCredentials: (next: Credentials) => void): ReactNode;
}) {
  const { theme } = useTheme();
  const [creds, setCreds, loaded] = usePref(props.kv, CREDENTIALS_KEY, parseCredentials, EMPTY_CREDENTIALS);
  const [phase, setPhase] = useState<Phase>('loading');

  // Csak a betöltéskor dönt: a varázsló közben teljessé váló adat még nem vált a térképre („Minden kész!”).
  useEffect(() => {
    if (loaded && phase === 'loading') setPhase(isSetupComplete(creds) ? 'app' : 'wizard');
  }, [loaded, phase, creds]);

  if (phase === 'app') return <>{props.renderApp(creds, setCreds)}</>;
  if (phase === 'wizard') {
    return <SetupWizard initial={creds} fetchFn={props.fetchFn} onChange={setCreds} onFinish={() => setPhase('app')} />;
  }
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg }]} />;
}
