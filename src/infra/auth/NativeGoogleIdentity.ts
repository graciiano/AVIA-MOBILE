import { TurboModuleRegistry } from 'react-native';

import { CLIENT_ERROR_CODES, DomainError } from '@/domain/errors/DomainError';
import type { GoogleIdentity } from '@/domain/ports';

type GoogleSignInModule = typeof import('@react-native-google-signin/google-signin');

const unavailable = () =>
  new DomainError(
    CLIENT_ERROR_CODES.googleUnavailable,
    'Entrar com Google só funciona no app instalado. Use o e-mail por enquanto.',
  );

/** O módulo nativo não existe no Expo Go nem nos testes. */
function load(): GoogleSignInModule | null {
  if (!TurboModuleRegistry.get('RNGoogleSignin')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as GoogleSignInModule;
  } catch {
    return null;
  }
}

/**
 * `@react-native-google-signin/google-signin`. O `webClientId` é a audiência do ID token que a
 * API valida (`GOOGLE_CLIENT_IDS`); o `iosClientId` muda por variante do app.
 */
export class NativeGoogleIdentity implements GoogleIdentity {
  private module: GoogleSignInModule | null | undefined;

  private ready(): GoogleSignInModule {
    if (this.module === undefined) {
      this.module = load();
      this.module?.GoogleSignin.configure({
        webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      });
    }
    if (!this.module || !process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID) throw unavailable();
    return this.module;
  }

  async signIn({ silent = false } = {}): Promise<string | null> {
    const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = this.ready();
    try {
      if (silent) {
        const quiet = await GoogleSignin.signInSilently();
        if (quiet.type === 'success' && quiet.data.idToken) return quiet.data.idToken;
      }
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      return isSuccessResponse(response) ? response.data.idToken : null;
    } catch (error) {
      if (isErrorWithCode(error)) {
        if (error.code === statusCodes.IN_PROGRESS) return null;
        if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw unavailable();
      }
      throw error;
    }
  }

  async signOut(): Promise<void> {
    const module = this.module ?? load();
    await module?.GoogleSignin.signOut();
  }
}
