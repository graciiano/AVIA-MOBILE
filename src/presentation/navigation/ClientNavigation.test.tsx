import { fireEvent } from '@testing-library/react-native';
import { Stack, router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { ThemeProvider } from '../theme';
import { CartSheetStack } from './CartSheetStack';
import { ClientTabs, unstable_settings as tabsSettings } from './ClientTabs';
import { CART_SHEET, storeHref } from './routes';
import { ShopStack, unstable_settings as shopSettings } from './ShopStack';

const page = (name: string) =>
  function Page() {
    return <Text>tela:{name}</Text>;
  };

function Root() {
  return (
    <ThemeProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="cliente" />
        <Stack.Screen name="sacola" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}

/** As mesmas pastas de src/app, com páginas falsas. */
async function openApp(initialUrl = '/cliente') {
  await renderRouter(
    {
      _layout: Root,
      'cliente/_layout': { default: ClientTabs, unstable_settings: tabsSettings },
      'cliente/(inicio,pesquisa)/_layout': {
        default: ShopStack as never,
        unstable_settings: shopSettings,
      },
      'cliente/(inicio,pesquisa)/index': page('inicio'),
      'cliente/(inicio,pesquisa)/busca': page('busca'),
      'cliente/(inicio,pesquisa)/lojas/[id]/index': page('loja'),
      'cliente/(inicio,pesquisa)/lojas/[id]/produto/[productId]': page('produto'),
      'cliente/pedidos': page('pedidos'),
      'cliente/perfil': page('perfil'),
      'sacola/_layout': CartSheetStack,
      'sacola/index': page('sacola'),
      'sacola/pagamento': page('pagamento'),
    },
    { initialUrl },
  );
}

const openStore = () => act(() => router.push(storeHref('inicio', 's1')));

describe('navegação do cliente (v1.5)', () => {
  it('abre no Início, com as abas', async () => {
    await openApp();
    expect(await screen.findByText('tela:inicio')).toBeOnTheScreen();
    expect(screen).toHaveSegments(['cliente', '(inicio)']);
    expect(screen.getByText('Pedidos')).toBeOnTheScreen();
  });

  it('a loja abre dentro da aba Início, com as abas à vista, e voltar leva ao Início', async () => {
    await openApp();
    await openStore();
    expect(await screen.findByText('tela:loja')).toBeOnTheScreen();
    expect(screen).toHavePathname('/cliente/lojas/s1');
    expect(screen.getByText('Pedidos')).toBeOnTheScreen();
    await act(() => router.back());
    expect(await screen.findByText('tela:inicio')).toBeOnTheScreen();
  });

  it('loja aberta direto (link, notificação) ainda tem o Início por baixo', async () => {
    await openApp('/cliente/lojas/s1');
    expect(await screen.findByText('tela:loja')).toBeOnTheScreen();
    await act(() => router.back());
    expect(await screen.findByText('tela:inicio')).toBeOnTheScreen();
  });

  it('a loja aberta pela Busca fica na aba Busca', async () => {
    await openApp();
    await act(() => router.push('/cliente/(pesquisa)/busca'));
    expect(await screen.findByText('tela:busca')).toBeOnTheScreen();
    await act(() => router.push(storeHref('pesquisa', 's2')));
    expect(await screen.findByText('tela:loja')).toBeOnTheScreen();
    expect(screen).toHaveSegments(['cliente', '(pesquisa)', 'lojas', '[id]']);
    await act(() => router.back());
    expect(await screen.findByText('tela:busca')).toBeOnTheScreen();
  });

  it('pedido feito: a folha da sacola fecha e a aba Pedidos fica ativa', async () => {
    await openApp();
    await openStore();
    await act(() => router.push(CART_SHEET));
    expect(await screen.findByText('tela:sacola')).toBeOnTheScreen();
    await act(() => router.push('/sacola/pagamento'));
    expect(await screen.findByText('tela:pagamento')).toBeOnTheScreen();
    await act(() => router.dismissTo('/cliente/pedidos'));
    expect(await screen.findByText('tela:pedidos')).toBeOnTheScreen();
    expect(screen).toHavePathname('/cliente/pedidos');
  });

  it('✕ no Pagamento fecha a folha inteira e volta para a loja', async () => {
    await openApp();
    await openStore();
    await act(() => router.push(CART_SHEET));
    await act(() => router.push('/sacola/pagamento'));
    expect(await screen.findByText('tela:pagamento')).toBeOnTheScreen();
    const closes = screen.getAllByRole('button', { name: 'Fechar' });
    await fireEvent.press(closes[closes.length - 1]);
    expect(await screen.findByText('tela:loja')).toBeOnTheScreen();
    expect(screen).toHavePathname('/cliente/lojas/s1');
  });
});
