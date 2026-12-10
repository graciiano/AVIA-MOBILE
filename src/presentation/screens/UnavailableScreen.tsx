import { restoreSession } from '@/application/session/sessionSlice';
import { useAppDispatch } from '@/application/store';
import { AppText, Button, Screen } from '@/presentation/components';

export function UnavailableScreen() {
  const dispatch = useAppDispatch();
  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="headlineMd">
        Sem conexão
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant">
        Não conseguimos falar com a AVIA. Confira a internet e tente de novo.
      </AppText>
      <Button title="Tentar de novo" onPress={() => dispatch(restoreSession())} />
    </Screen>
  );
}
