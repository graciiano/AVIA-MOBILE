import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Provider } from 'react-redux';

import { createAppStore } from '@/infra/container';
import { RootNavigator } from '@/presentation/navigation/RootNavigator';
import { FONTS, ThemeProvider } from '@/presentation/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Raiz de composição: store com as implementações da infra, tema e fontes. */
const store = createAppStore();

export default function RootLayout() {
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
