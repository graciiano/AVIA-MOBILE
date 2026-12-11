import type { ExpoConfig } from 'expo/config';

/**
 * Identidade do app (card [MOB] Infra 2/8). Ícone e splash saem do Design System via
 * `npm run brand`; nunca edite `android/` ou `ios/` à mão.
 *
 * `EAS_PROJECT_ID`: id público do projeto no EAS, criado por `eas init` com a conta da AVIA.
 * Enquanto não existir, o app roda no Expo Go e em builds locais normalmente.
 */
const INK = '#121417';
const PAPER = '#F8F9FA';
const projectId = process.env.EAS_PROJECT_ID;

const config: ExpoConfig = {
  name: 'AVIA',
  slug: 'avia',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'avia',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'br.com.avia.app',
    supportsTablet: false,
  },
  android: {
    package: 'br.com.avia.app',
    adaptiveIcon: {
      backgroundColor: INK,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: PAPER,
        image: './assets/images/splash-icon.png',
        imageWidth: 96,
        dark: {
          backgroundColor: INK,
          image: './assets/images/splash-icon-dark.png',
        },
      },
    ],
    'expo-secure-store',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  ...(projectId ? { extra: { eas: { projectId } } } : {}),
};

export default config;
