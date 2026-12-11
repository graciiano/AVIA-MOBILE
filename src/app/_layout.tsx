import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Provider } from 'react-redux';

import { createAppStore } from '@/infra/container';
import { initMaps } from '@/infra/maps/mapbox';
import { initMonitoring, wrapRoot } from '@/infra/monitoring/sentry';
import { RootNavigator } from '@/presentation/navigation/RootNavigator';
import { FONTS, ThemeProvider } from '@/presentation/theme';

initMonitoring();
initMaps();
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Raiz de composição: store com as implementações da infra, tema e fontes. */
const store = createAppStore();

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONTS);
  if (!fontsLoaded && !fontError) return null;

  return (
    <Provider store={store}>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    </Provider>
  );
}

export default wrapRoot(RootLayout);
