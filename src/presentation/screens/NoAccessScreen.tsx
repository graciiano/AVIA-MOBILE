import { signOut } from '@/application/session/sessionSlice';
import { useAppDispatch } from '@/application/store';
import { AppText, Button, Screen } from '@/presentation/components';

/** Conta só da equipe AVIA (papéis INTERNAL_*): o trabalho dela é no painel web. */
export function NoAccessScreen() {
  const dispatch = useAppDispatch();
  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="headlineMd">
        Use o painel web
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant">
        Sua conta é da equipe AVIA e não tem um modo no app. Entre pelo painel no computador.
      </AppText>
      <Button title="Sair" variant="ghost" onPress={() => dispatch(signOut())} />
    </Screen>
  );
}
