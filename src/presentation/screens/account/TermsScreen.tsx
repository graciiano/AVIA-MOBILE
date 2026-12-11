import { useState } from 'react';
import { Linking } from 'react-native';

import { acceptTerms, signOut } from '@/application/session/sessionSlice';
import { selectSession, useAppDispatch, useAppSelector } from '@/application/store';
import { AppText, Button, Screen } from '@/presentation/components';
import { config } from '@/shared/config';

/**
 * Novo aceite dos termos (RN 15): aparece quando a conta não aceitou a versão vigente. Até
 * aceitar, o app não mostra outra tela; dá para sair.
 */
export function TermsScreen() {
  const dispatch = useAppDispatch();
  const { termsVersion } = useAppSelector(selectSession);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = async () => {
    if (!termsVersion) return;
    setBusy(true);
    setError(null);
    const result = await dispatch(acceptTerms(termsVersion));
    setBusy(false);
    if (acceptTerms.rejected.match(result)) {
      setError(result.payload?.message ?? 'Não deu para registrar o aceite.');
    }
  };

  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="headlineMd">
        Atualizamos os termos
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant">
        Para continuar usando a AVIA, leia e aceite a nova versão dos Termos de Uso e da Política de
        Privacidade{termsVersion ? ` (versão ${termsVersion})` : ''}.
      </AppText>
      {config.termsUrl ? (
        <Button
          title="Ler os termos"
          variant="secondary"
          onPress={() => Linking.openURL(config.termsUrl)}
        />
      ) : null}
      {error ? (
        <AppText variant="bodyMd" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <Button title="Li e aceito" loading={busy} onPress={accept} />
      <Button title="Sair" variant="ghost" onPress={() => dispatch(signOut())} />
    </Screen>
  );
}
