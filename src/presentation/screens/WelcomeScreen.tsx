import { AppText, Screen } from '@/presentation/components';
import { APP_NAME } from '@/shared/app';

/** Entrada de quem não está logado. O formulário de login chega no card [MOB] Login. */
export function WelcomeScreen() {
  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="displayLgMobile" style={{ textAlign: 'center' }}>
        {APP_NAME}
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
        Delivery da sua cidade. Em construção.
      </AppText>
    </Screen>
  );
}
