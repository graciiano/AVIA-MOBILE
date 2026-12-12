import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useTheme } from '@/presentation/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };

/** O modo cliente sempre começa na aba Início. */
export const unstable_settings = { initialRouteName: '(inicio)' };

/**
 * Abas do modo cliente (Figma C1/L1): Início, Busca, Pedidos e Perfil. Início e Busca têm pilha
 * própria (loja e produto abrem dentro delas): a barra não some durante a compra e tocar na aba
 * ativa volta ao começo dela.
 */
export function ClientTabs() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.onTangerineTint,
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: { backgroundColor: theme.colors.surfaceContainerLow },
      }}
    >
      <Tabs.Screen
        name="(inicio)"
        options={{ title: 'Início', tabBarIcon: icon('home-outline') }}
      />
      <Tabs.Screen name="(pesquisa)" options={{ title: 'Busca', tabBarIcon: icon('search') }} />
      <Tabs.Screen
        name="pedidos"
        options={{ title: 'Pedidos', tabBarIcon: icon('receipt-outline') }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: 'Perfil', tabBarIcon: icon('person-outline') }}
      />
    </Tabs>
  );
}
