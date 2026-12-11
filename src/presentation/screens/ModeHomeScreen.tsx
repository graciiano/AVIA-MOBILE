import { modeCleared, signOut } from '@/application/session/sessionSlice';
import { selectSession, useAppDispatch, useAppSelector } from '@/application/store';
import { availableModes, type AppMode } from '@/domain/entities/AppMode';
import { AppText, Button, Screen } from '@/presentation/components';

import { MODE_LABELS } from './modeLabels';
import { PushPrimerCard } from './push/PushPrimerCard';

/** Início provisório de cada modo, até as telas de cada perfil. */
export function ModeHomeScreen({ mode }: { mode: AppMode }) {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector(selectSession);
  const canSwitch = user ? availableModes(user.roles).length > 1 : false;

  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="headlineLg">
        Modo {MODE_LABELS[mode].title.toLowerCase()}
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant">
        Olá, {user?.name}. {MODE_LABELS[mode].description}: em construção.
      </AppText>
      <PushPrimerCard />
      {canSwitch && (
        <Button title="Trocar modo" variant="secondary" onPress={() => dispatch(modeCleared())} />
      )}
      <Button title="Sair" variant="ghost" onPress={() => dispatch(signOut())} />
    </Screen>
  );
}
