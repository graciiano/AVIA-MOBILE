import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';

import { loadAddresses } from '@/application/address/addressSlice';
import { selectAddresses, useAppDispatch, useAppSelector } from '@/application/store';
import { AppText, Screen } from '@/presentation/components';
import { useTheme } from '@/presentation/theme';

import { NewAddressScreen } from './NewAddressScreen';

/** Editar endereço: o mesmo formulário, preenchido depois que a lista chega. */
export function EditAddressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const { items, status } = useAppSelector(selectAddresses);
  const existing = items.find((item) => item.id === id);

  useEffect(() => {
    if (status === 'idle') dispatch(loadAddresses());
  }, [dispatch, status]);

  if (existing) return <NewAddressScreen key={existing.id} addressId={existing.id} />;
  return (
    <Screen centered>
      {status === 'ready' || status === 'error' ? (
        <AppText variant="bodyLg">Endereço não encontrado.</AppText>
      ) : (
        <ActivityIndicator color={theme.colors.primary} />
      )}
    </Screen>
  );
}
