import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

import { scrub } from './scrub';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';

/**
 * Sentry por ambiente (`APP_ENV` do app.config.ts), sem dados pessoais: `sendDefaultPii: false`
 * e todo evento passa pelo `scrub` (RN 15). Sem DSN (testes, máquina local), fica desligado.
 */
export function initMonitoring() {
  if (!DSN) return;
  const environment = String(Constants.expoConfig?.extra?.appEnv ?? 'local');
  Sentry.init({
    dsn: DSN,
    environment,
    sendDefaultPii: false,
    tracesSampleRate: environment === 'production' ? 0.1 : 1,
    beforeSend: (event) => scrub(event),
    beforeBreadcrumb: (breadcrumb) => scrub(breadcrumb),
  });
}

export const wrapRoot = Sentry.wrap;
