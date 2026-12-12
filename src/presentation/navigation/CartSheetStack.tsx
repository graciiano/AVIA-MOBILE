import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { NavigationContext } from 'expo-router/react-navigation';
import { useContext } from 'react';
import { Pressable } from 'react-native';

import { useTheme } from '@/presentation/theme';

import { headerOptions } from './headerOptions';

/**
 * Fecha a folha da sacola inteira (Sacola e Pagamento). Quem está por trás (início, loja,
 * produto) continua como estava. Fora da folha (nos testes) não faz nada.
 */
export function useCloseSheet() {
  // Contexto direto: nos testes a tela é desenhada fora da navegação.
  const navigation = useContext(NavigationContext);
  return () => {
    const parent = navigation?.getParent();
    if (parent?.canGoBack()) parent.goBack();
    else if (navigation?.canGoBack()) navigation.goBack();
  };
}

function CloseButton() {
  const theme = useTheme();
  const close = useCloseSheet();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={8} onPress={close}>
      <Ionicons name="close" size={24} color={theme.colors.onSurface} />
    </Pressable>
  );
}

/**
 * Folha da sacola (navegação v1.5): Sacola e Pagamento sobem juntos sobre a tela atual.
 * ✕ ou arrastar para baixo fecha tudo; no Pagamento, a seta volta para a Sacola.
 */
export function CartSheetStack() {
  const theme = useTheme();
  return (
    <Stack screenOptions={{ ...headerOptions(theme), headerShown: true }}>
      <Stack.Screen name="index" options={{ title: 'Sacola', headerLeft: () => <CloseButton /> }} />
      <Stack.Screen
        name="pagamento"
        options={{ title: 'Pagamento', headerRight: () => <CloseButton /> }}
      />
    </Stack>
  );
}
