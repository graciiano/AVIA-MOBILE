import { ActivityIndicator } from 'react-native';

import { Screen } from '@/presentation/components';
import { useTheme } from '@/presentation/theme';

/** Enquanto a sessão guardada é lida (a splash costuma cobrir esta tela). */
export function LoadingScreen() {
  const theme = useTheme();
  return (
    <Screen centered>
      <ActivityIndicator accessibilityLabel="Carregando" color={theme.colors.primary} />
    </Screen>
  );
}
