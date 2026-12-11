import { Link } from 'expo-router';

import { selectDefaultAddress } from '@/application/address/addressSlice';
import { modeCleared, signOut } from '@/application/session/sessionSlice';
import { selectSession, useAppDispatch, useAppSelector } from '@/application/store';
import { addressLine } from '@/domain/entities/Address';
import { availableModes, type AppMode } from '@/domain/entities/AppMode';
import { AppText, Button, Screen } from '@/presentation/components';

import { MODE_LABELS } from './modeLabels';
import { PushPrimerCard } from './push/PushPrimerCard';

/** Início provisório de cada modo, até as telas de cada perfil. */
export function ModeHomeScreen({ mode }: { mode: AppMode }) {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector(selectSession);
  const canSwitch = user ? availableModes(user.roles).length > 1 : false;
  const address = useAppSelector(selectDefaultAddress);

  return (
    <Screen centered>
      <AppText accessibilityRole="header" variant="headlineLg">
        Modo {MODE_LABELS[mode].title.toLowerCase()}
      </AppText>
      <AppText variant="bodyLg" color="onSurfaceVariant">
        Olá, {user?.name}. {MODE_LABELS[mode].description}: em construção.
      </AppText>
      <PushPrimerCard />
      {mode === 'cliente' && (
        <Link href="/enderecos" asChild>
          <Button
            title={
              address ? `Entregar em: ${addressLine(address)}` : 'Adicionar endereço de entrega'
            }
            variant="secondary"
          />
        </Link>
      )}
      {canSwitch && (
        <Button title="Trocar modo" variant="secondary" onPress={() => dispatch(modeCleared())} />
      )}
      <Button title="Sair" variant="ghost" onPress={() => dispatch(signOut())} />
    </Screen>
  );
}
