import { Link } from 'expo-router';

import { AppText, Button, Screen } from '@/presentation/components';
import { APP_NAME } from '@/shared/app';

/**
 * Boas-vindas de quem não está logado (RN 2.0: Google ou e-mail + código).
 * "Continuar com Google" entra quando houver development build e client IDs (Infra 3/8).
 */
export function WelcomeScreen() {
  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="displayLgMobile" style={{ textAlign: 'center' }}>
        {APP_NAME}
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
        Delivery da sua cidade.
      </AppText>
      <Link href="/entrar/email" asChild>
        <Button title="Entrar com e-mail" />
      </Link>
    </Screen>
  );
}
