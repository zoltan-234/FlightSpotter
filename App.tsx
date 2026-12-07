import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { MapScreen } from './src/map/MapScreen';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { IntroVideo } from './src/intro/IntroVideo';
import { useStartupIntro } from './src/intro/useStartupIntro';
import { AppGate } from './src/setup/AppGate';

function ThemedStatusBar() {
  return <StatusBar style={useTheme().theme.statusBar} />;
}

export default function App() {
  // Az indító videó az app indításakor a térkép (vagy az első indításkor a beállító varázsló) fölött fut;
  // háttérből visszatérve nem, és a Beállításokban kikapcsolható.
  const { intro, done } = useStartupIntro(AsyncStorage);
  return (
    <ThemeProvider kv={AsyncStorage}>
      <AppGate
        kv={AsyncStorage}
        fetchFn={fetch}
        renderApp={(c, set) => <MapScreen credentials={c} onCredentialsChange={set} />}
      />
      {intro === 'cover' && <View style={[StyleSheet.absoluteFill, styles.cover]} />}
      {intro === 'play' && <IntroVideo onDone={done} />}
      <ThemedStatusBar />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  // A beállítás betöltéséig (néhány ms) a videó háttérszíne takar, hogy ne villanjon fel a térkép.
  cover: { backgroundColor: '#0B0F14', elevation: 100, zIndex: 100 },
});
