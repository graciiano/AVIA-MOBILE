import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { routeGuards } from '@/application/navigation/routeGuards';
import { restoreSession } from '@/application/session/sessionSlice';
import { selectSession, useAppDispatch, useAppSelector } from '@/application/store';
import { useTheme } from '@/presentation/theme';

/**
 * Navegação por perfil. Cada grupo só existe enquanto a guarda dele vale; quando a sessão muda
 * (login, logout, troca de modo), o Expo Router tira a tela que deixou de valer e vai para a
 * única liberada (as guardas são exclusivas, veja routeGuards).
 */
export function RootNavigator() {
  const dispatch = useAppDispatch();
  const session = useAppSelector(selectSession);
  const theme = useTheme();
  const guard = routeGuards(session);

  useEffect(() => {
    dispatch(restoreSession());
  }, [dispatch]);

  useEffect(() => {
    if (!guard.loading) SplashScreen.hideAsync().catch(() => undefined);
  }, [guard.loading]);

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.surface },
        }}
      >
        <Stack.Protected guard={guard.loading}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={guard.unavailable}>
          <Stack.Screen name="indisponivel" />
        </Stack.Protected>
        <Stack.Protected guard={guard.auth}>
          <Stack.Screen name="entrar" />
        </Stack.Protected>
        <Stack.Protected guard={guard.cliente}>
          <Stack.Screen name="cliente" />
        </Stack.Protected>
        <Stack.Protected guard={guard.entregador}>
          <Stack.Screen name="entregador" />
        </Stack.Protected>
        <Stack.Protected guard={guard.loja}>
          <Stack.Screen name="loja" />
        </Stack.Protected>
        <Stack.Protected guard={guard.noAccess}>
          <Stack.Screen name="sem-acesso" />
        </Stack.Protected>
        <Stack.Protected guard={guard.modeSelect}>
          <Stack.Screen name="modo" />
        </Stack.Protected>
      </Stack>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
    </>
  );
}
