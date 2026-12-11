import type { ExpoConfig } from 'expo/config';

/**
 * Identidade do app (card [MOB] Infra 2/8). Ícone e splash saem do Design System via
 * `npm run brand`; nunca edite `android/` ou `ios/` à mão.
 *
 * Variante por `APP_ENV` (card [MOB] Infra 3/8): local ("AVIA Dev"),
 * staging ("AVIA Beta") e production ("AVIA"), com bundle ids próprios.
 *
 * Projeto no EAS: @diogograciano/avia (id público, ligado ao repositório AVIA-MOBILE).
 */

/**
 * Variante do app por ambiente. Os perfis do `eas.json` definem `APP_ENV`, e as variáveis do
 * EAS (`eas env`) definem `EXPO_PUBLIC_API_URL` em cada ambiente. Nenhum segredo passa por aqui
 * (RN 15). Fica neste arquivo porque o Expo não resolve imports TypeScript do app.config.
 */
export const APP_ENVS = ['local', 'staging', 'production'] as const;
export type AppEnv = (typeof APP_ENVS)[number];

export type AppVariant = {
  appEnv: AppEnv;
  /** Nome no celular: os três apps convivem lado a lado. */
  name: string;
  /** `ios.bundleIdentifier` e `android.package`. */
  bundleId: string;
  /** Esquema de deep link, diferente por variante para não abrir o app errado. */
  scheme: string;
  apiUrl: string;
};

const BASE_ID = 'br.com.avia.app';

const VARIANTS: Record<AppEnv, Omit<AppVariant, 'appEnv' | 'apiUrl'>> = {
  local: { name: 'AVIA Dev', bundleId: `${BASE_ID}.dev`, scheme: 'avia-dev' },
  staging: { name: 'AVIA Beta', bundleId: `${BASE_ID}.preview`, scheme: 'avia-beta' },
  production: { name: 'AVIA', bundleId: BASE_ID, scheme: 'avia' },
};

const isAppEnv = (value: string): value is AppEnv =>
  (APP_ENVS as readonly string[]).includes(value);

export function resolveAppVariant(env: Record<string, string | undefined>): AppVariant {
  const appEnv = env.APP_ENV?.trim() || 'local';
  if (!isAppEnv(appEnv)) {
    throw new Error(`APP_ENV inválido: "${appEnv}". Use ${APP_ENVS.join(', ')}.`);
  }

  const apiUrl = (env.EXPO_PUBLIC_API_URL?.trim() || '').replace(/\/$/, '');
  if (appEnv === 'local') {
    return { appEnv, ...VARIANTS.local, apiUrl: apiUrl || 'http://localhost:8080' };
  }
  // Staging e produção: endereço obrigatório e só HTTPS (RN 15).
  if (!apiUrl) {
    throw new Error(`EXPO_PUBLIC_API_URL é obrigatória em ${appEnv} (defina com "eas env").`);
  }
  if (!apiUrl.startsWith('https://')) {
    throw new Error(`EXPO_PUBLIC_API_URL em ${appEnv} precisa ser HTTPS.`);
  }
  return { appEnv, ...VARIANTS[appEnv], apiUrl };
}

const INK = '#121417';
const PAPER = '#F8F9FA';
const EAS_PROJECT_ID = 'a6fd8a27-bdd7-49ce-9e38-05522eeb26e3';
const variant = resolveAppVariant(process.env);

/** `com.googleusercontent.apps.<id>` a partir do client id do iOS; sem id, sem plugin. */
export function googleSignInPlugin(iosClientId: string | undefined): [string, object][] {
  const id = iosClientId?.replace(/\.apps\.googleusercontent\.com$/, '');
  return id
    ? [
        [
          '@react-native-google-signin/google-signin',
          { iosUrlScheme: `com.googleusercontent.apps.${id}` },
        ],
      ]
    : [];
}

const config: ExpoConfig = {
  name: variant.name,
  slug: 'avia',
  owner: 'diogograciano',
  version: '0.1.0',
  // EAS Update: uma atualização só chega a binários com o mesmo nativo (fingerprint).
  runtimeVersion: { policy: 'fingerprint' },
  updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: variant.scheme,
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: variant.bundleId,
    // Arquivos do Firebase: variáveis de arquivo do EAS (secret), nunca no repositório (RN 15).
    googleServicesFile: process.env.GOOGLE_SERVICE_INFO_PLIST,
    supportsTablet: false,
  },
  android: {
    package: variant.bundleId,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON,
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
    ['expo-notifications', { defaultChannel: 'pedidos' }],
    // Google Sign-In: o esquema de URL do iOS é o client id do iOS ao contrário (público).
    ...googleSignInPlugin(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID),
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'A AVIA usa sua localização para achar o endereço de entrega e mostrar o mapa.',
        locationAlwaysAndWhenInUsePermission:
          'Enquanto você estiver online como entregador, a AVIA usa sua localização, mesmo com o app em segundo plano, para oferecer corridas próximas e mostrar ao cliente onde está o pedido.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    [
      'expo-camera',
      {
        cameraPermission:
          'A AVIA usa a câmera para fotografar documentos do cadastro e a entrega concluída.',
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'A AVIA usa suas fotos para enviar documentos e a foto do perfil.',
        cameraPermission:
          'A AVIA usa a câmera para fotografar documentos do cadastro e a entrega concluída.',
        microphonePermission: false,
      },
    ],
    // Só com o token de download (veja react-native.config.js).
    ...(process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN ? ['@rnmapbox/maps'] : []),
    [
      '@sentry/react-native/expo',
      // Públicos. O SENTRY_AUTH_TOKEN (source maps) fica só nas variáveis do EAS.
      { url: 'https://sentry.io/', organization: 'diogo-x6', project: 'avia-mobile' },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    appEnv: variant.appEnv,
    eas: { projectId: EAS_PROJECT_ID },
  },
};

export default config;
