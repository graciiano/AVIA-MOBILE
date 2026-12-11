import { Link } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { googleLogin } from '@/application/auth/googleLogin';
import type { ErrorState } from '@/application/errors';
import { useAppDispatch } from '@/application/store';
import { AppText, Button, Checkbox, Screen } from '@/presentation/components';
import { useThemedStyles } from '@/presentation/theme';
import { APP_NAME } from '@/shared/app';
import { config } from '@/shared/config';

import { makeStyles } from './WelcomeScreen.styles';

/**
 * Boas-vindas de quem não está logado (RN 2.0: Google ou e-mail + código). Conta Google nova
 * aceita os termos aqui mesmo (422 SIGNUP_DATA_REQUIRED) e entra.
 */
export function WelcomeScreen() {
  const dispatch = useAppDispatch();
  const styles = useThemedStyles(makeStyles);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);
  const [needsTerms, setNeedsTerms] = useState(false);
  const [terms, setTerms] = useState(false);

  async function continueWithGoogle() {
    setBusy(true);
    setError(null);
    const result = await dispatch(
      googleLogin(needsTerms ? { termsVersion: config.termsVersion } : undefined),
    );
    setBusy(false);
    if (googleLogin.rejected.match(result) && result.payload) {
      if (result.payload.code === 'SIGNUP_DATA_REQUIRED') setNeedsTerms(true);
      else setError(result.payload);
    }
  }

  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="displayLgMobile" style={styles.centered}>
        {APP_NAME}
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant" style={styles.centered}>
        Delivery da sua cidade.
      </AppText>
      <View style={styles.actions}>
        {needsTerms && (
          <>
            <AppText variant="bodyMd">Falta só aceitar os termos para criar sua conta.</AppText>
            <Checkbox
              checked={terms}
              onChange={setTerms}
              label="Li e aceito os termos de uso e a política de privacidade"
            >
              <AppText>
                Li e aceito os{' '}
                {config.termsUrl ? (
                  <AppText
                    color="onTangerineTint"
                    style={styles.link}
                    accessibilityRole="link"
                    onPress={() => Linking.openURL(config.termsUrl)}
                  >
                    termos de uso e a política de privacidade
                  </AppText>
                ) : (
                  'termos de uso e a política de privacidade'
                )}
              </AppText>
            </Checkbox>
          </>
        )}
        <Button
          title={needsTerms ? 'Criar conta com Google' : 'Continuar com Google'}
          loading={busy}
          disabled={needsTerms && !terms}
          onPress={continueWithGoogle}
        />
        {error ? (
          <AppText color="error" accessibilityRole="alert">
            {error.message}
          </AppText>
        ) : null}
        <Link href="/entrar/email" asChild>
          <Button title="Entrar com e-mail" variant="secondary" />
        </Link>
      </View>
    </Screen>
  );
}
