import { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { MapScreen } from './src/map/MapScreen';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { IntroVideo } from './src/intro/IntroVideo';
import { AppGate } from './src/setup/AppGate';

function ThemedStatusBar() {
  return <StatusBar style={useTheme().theme.statusBar} />;
}

export default function App() {
  // Az indító videó a térkép (vagy az első indításkor a beállító varázsló) fölött fut.
  const [intro, setIntro] = useState(true);
  return (
    <ThemeProvider kv={AsyncStorage}>
      <AppGate
        kv={AsyncStorage}
        fetchFn={fetch}
        renderApp={(c, set) => <MapScreen credentials={c} onCredentialsChange={set} />}
      />
      {intro && <IntroVideo onDone={() => setIntro(false)} />}
      <ThemedStatusBar />
    </ThemeProvider>
  );
}
