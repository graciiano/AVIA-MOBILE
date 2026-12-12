import { Stack, usePathname, useRouter, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';

import { watchConnectivity } from '@/application/connectivity/connectivitySlice';
import { routeGuards } from '@/application/navigation/routeGuards';
import { enablePush, listenPush } from '@/application/push/pushSlice';
import { restoreSession } from '@/application/session/sessionSlice';
import { selectSession, useAppDispatch, useAppSelector } from '@/application/store';
import { routeForNotification } from '@/domain/notifications/notificationRoute';
import { OfflineBanner } from '@/presentation/components';
import { useTheme } from '@/presentation/theme';

import { headerOptions } from './headerOptions';

/**
 * Ao abrir o app o cliente começa no Início, nunca numa tela de compra que tenha ficado aberta
 * (a sacola chegou a abrir sozinha). Só age na saída do carregamento.
 */
function useStartAtHome(loading: boolean, cliente: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const starting = useRef(true);
  useEffect(() => {
    if (loading) {
      starting.current = true;
      return;
    }
    if (!starting.current) return;
    starting.current = false;
    if (cliente && pathname !== '/cliente') router.dismissTo('/cliente');
  }, [loading, cliente, pathname, router]);
}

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

  useEffect(() => dispatch(watchConnectivity()), [dispatch]);

  useEffect(() => {
    if (!guard.loading) SplashScreen.hideAsync().catch(() => undefined);
  }, [guard.loading]);

  usePush(session.status === 'authenticated', session.mode);
  useStartAtHome(guard.loading, guard.cliente);

  return (
    <>
      <OfflineBanner />
      <Stack screenOptions={{ ...headerOptions(theme), headerShown: false }}>
        <Stack.Protected guard={guard.loading}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={guard.unavailable}>
          <Stack.Screen name="indisponivel" />
        </Stack.Protected>
        <Stack.Protected guard={guard.auth}>
          <Stack.Screen name="entrar" />
        </Stack.Protected>
        <Stack.Protected guard={guard.terms}>
          <Stack.Screen name="termos" />
        </Stack.Protected>
        <Stack.Protected guard={guard.cliente}>
          <Stack.Screen name="cliente" />
          <Stack.Screen
            name="enderecos/index"
            options={{ headerShown: true, title: 'Endereço de entrega' }}
          />
          <Stack.Screen
            name="enderecos/novo"
            options={{ headerShown: true, title: 'Novo endereço' }}
          />
          <Stack.Screen
            name="cidades"
            options={{ headerShown: true, title: 'Cidades atendidas' }}
          />
          <Stack.Screen
            name="enderecos/[id]"
            options={{ headerShown: true, title: 'Editar endereço' }}
          />
          <Stack.Screen
            name="entregador-cadastro"
            options={{ headerShown: true, title: 'Cadastro de entregador' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={guard.entregador}>
          <Stack.Screen name="entregador" />
          <Stack.Screen name="entregador-ganhos" options={{ headerShown: true, title: 'Ganhos' }} />
        </Stack.Protected>
        <Stack.Protected guard={guard.loja}>
          <Stack.Screen name="loja" />
          <Stack.Screen name="loja-esgotados" options={{ headerShown: true, title: 'Esgotados' }} />
        </Stack.Protected>
        <Stack.Protected guard={guard.noAccess}>
          <Stack.Screen name="sem-acesso" />
        </Stack.Protected>
        <Stack.Protected guard={guard.modeSelect}>
          <Stack.Screen name="modo" />
        </Stack.Protected>
        <Stack.Protected guard={guard.cliente}>
          {/* Folha da sacola (Sacola e Pagamento): sobe sobre a tela atual e fecha com ✕. */}
          <Stack.Screen name="sacola" options={{ presentation: 'modal' }} />
          <Stack.Screen name="pix/[id]" options={{ headerShown: true, title: 'Pagar com Pix' }} />
          <Stack.Screen name="conversa/[id]" options={{ headerShown: true, title: 'Conversa' }} />
          <Stack.Screen name="avaliar/[id]" options={{ headerShown: true, title: 'Avaliar' }} />
          <Stack.Screen
            name="ocorrencia/[id]"
            options={{ headerShown: true, title: 'Abrir ocorrência' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={guard.inMode}>
          <Stack.Screen name="pedido/[id]" options={{ headerShown: true, title: 'Pedido' }} />
        </Stack.Protected>
      </Stack>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
    </>
  );
}

/**
 * Push depois do login (RN 13): registra o token se a permissão já existe (o pedido do sistema
 * fica com a tela de explicação) e abre a tela certa ao tocar numa notificação.
 */
function usePush(signedIn: boolean, mode: ReturnType<typeof selectSession>['mode']) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    if (!signedIn) return;
    dispatch(enablePush({ ask: false }));
    let stop: (() => void) | null = null;
    let cancelled = false;
    dispatch(
      listenPush((data) => {
        const route = routeForNotification(data, modeRef.current);
        if (route) router.push(route as Href);
      }),
    )
      .then((unsubscribe) => {
        if (cancelled) unsubscribe();
        else stop = unsubscribe;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [signedIn, dispatch, router]);
}
