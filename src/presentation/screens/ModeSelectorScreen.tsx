import { chooseMode } from '@/application/session/sessionSlice';
import { selectSession, useAppDispatch, useAppSelector } from '@/application/store';
import { availableModes } from '@/domain/entities/AppMode';
import { AppText, Button, Card, Screen } from '@/presentation/components';

import { MODE_LABELS } from './modeLabels';

/**
 * RN 2: quem tem mais de um papel escolhe o modo; o último fica lembrado no aparelho.
 * Ao escolher, a guarda do modo passa a valer e o roteador abre a tela dele.
 */
export function ModeSelectorScreen() {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector(selectSession);
  const modes = user ? availableModes(user.roles) : [];

  return (
    <Screen>
      <AppText accessibilityRole="header" variant="headlineLg">
        Como você quer usar a AVIA agora?
      </AppText>
      {modes.map((mode) => (
        <Card key={mode}>
          <AppText variant="titleLg">{MODE_LABELS[mode].title}</AppText>
          <AppText color="onSurfaceVariant">{MODE_LABELS[mode].description}</AppText>
          <Button
            title={`Entrar como ${MODE_LABELS[mode].title.toLowerCase()}`}
            onPress={() => dispatch(chooseMode(mode))}
          />
        </Card>
      ))}
    </Screen>
  );
}
