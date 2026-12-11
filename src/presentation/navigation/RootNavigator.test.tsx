import { act, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { Provider } from 'react-redux';

import { chooseMode, modeCleared, signOut } from '@/application/session/sessionSlice';
import { makeStore } from '@/application/store';
import { aUser, fakeDependencies } from '@/application/testing/fakes';
import type { AppMode } from '@/domain/entities/AppMode';
import type { Role } from '@/domain/entities/User';

import { ThemeProvider } from '../theme';
import { RootNavigator } from './RootNavigator';

const tokens = { accessToken: 'a', refreshToken: 'r' };
const page = (name: string) =>
  function Page() {
    return <Text>tela:{name}</Text>;
  };

async function openApp(deps: ReturnType<typeof fakeDependencies>) {
  const store = makeStore(deps);
  function Layout() {
    return (
      <Provider store={store}>
        <ThemeProvider>
          <RootNavigator />
        </ThemeProvider>
      </Provider>
    );
  }
  await renderRouter(
    {
      _layout: Layout,
      index: page('carregando'),
      indisponivel: page('indisponivel'),
      entrar: page('entrar'),
      cliente: page('cliente'),
      entregador: page('entregador'),
      loja: page('loja'),
      'sem-acesso': page('sem-acesso'),
      modo: page('modo'),
      'pedido/[id]': page('pedido'),
    },
    { initialUrl: '/' },
  );
  return store;
}

const signedIn = (roles: Role[], lastMode: AppMode | null = null) =>
  fakeDependencies({ tokens, user: aUser(roles), lastMode });

describe('navegação por perfil', () => {
  it('sem sessão vai para o login', async () => {
    await openApp(fakeDependencies());
    expect(await screen.findByText('tela:entrar')).toBeOnTheScreen();
  });

  it('com um papel vai direto ao modo', async () => {
    await openApp(signedIn(['ATTENDANT']));
    expect(await screen.findByText('tela:loja')).toBeOnTheScreen();
  });

  it('com dois papéis mostra o seletor', async () => {
    await openApp(signedIn(['CUSTOMER', 'COURIER']));
    expect(await screen.findByText('tela:modo')).toBeOnTheScreen();
  });

  it('com dois papéis e um modo lembrado abre nele', async () => {
    await openApp(signedIn(['CUSTOMER', 'COURIER'], 'entregador'));
    expect(await screen.findByText('tela:entregador')).toBeOnTheScreen();
  });

  it('conta só interna cai no aviso de usar o painel web', async () => {
    await openApp(signedIn(['INTERNAL_OPS']));
    expect(await screen.findByText('tela:sem-acesso')).toBeOnTheScreen();
  });

  it('sem internet mostra a tela de indisponível', async () => {
    const deps = signedIn(['CUSTOMER']);
    deps.session.me.mockRejectedValueOnce(new Error('offline'));
    await openApp(deps);
    expect(await screen.findByText('tela:indisponivel')).toBeOnTheScreen();
  });

  it('trocar de modo volta ao seletor; sair volta ao login', async () => {
    const store = await openApp(signedIn(['CUSTOMER', 'COURIER'], 'cliente'));
    expect(await screen.findByText('tela:cliente')).toBeOnTheScreen();

    await act(async () => {
      store.dispatch(modeCleared());
    });
    expect(await screen.findByText('tela:modo')).toBeOnTheScreen();

    await act(async () => {
      await store.dispatch(signOut());
    });
    expect(await screen.findByText('tela:entrar')).toBeOnTheScreen();
  });
});

describe('seletor de modo', () => {
  it('escolher um modo abre a tela dele', async () => {
    const store = await openApp(signedIn(['CUSTOMER', 'STORE_OWNER']));
    expect(await screen.findByText('tela:modo')).toBeOnTheScreen();

    await act(async () => {
      await store.dispatch(chooseMode('loja'));
    });
    expect(await screen.findByText('tela:loja')).toBeOnTheScreen();
  });

  it('tocar numa notificação de pedido abre o pedido', async () => {
    const deps = signedIn(['CUSTOMER']);
    await openApp(deps);
    expect(await screen.findByText('tela:cliente')).toBeOnTheScreen();
    await act(async () => deps.emitOpened({ orderId: 'o-1' }));
    expect(await screen.findByText('tela:pedido')).toBeOnTheScreen();
  });

  it('logado com permissão já dada registra o token do aparelho', async () => {
    const deps = fakeDependencies({ tokens, user: aUser(['CUSTOMER']), pushPermission: 'granted' });
    await openApp(deps);
    await screen.findByText('tela:cliente');
    expect(deps.devices.register).toHaveBeenCalledWith('fcm-1', 'ANDROID');
  });
});
