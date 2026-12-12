import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import { hydrateCart } from '@/application/cart/cartSlice';
import { placeOrder } from '@/application/checkout/checkoutSlice';
import { restoreSession } from '@/application/session/sessionSlice';
import type { AppStore } from '@/application/store';
import { aUser, anAddress, fakeDependencies } from '@/application/testing/fakes';
import type { Cart } from '@/domain/entities/Cart';
import { DomainError } from '@/domain/errors/DomainError';
import { checkoutRequest, emptyDraft } from '@/domain/entities/Order';

import { renderWithProviders } from '../../testing/render';
import { CheckoutScreen } from './CheckoutScreen';
import { PixScreen } from './PixScreen';

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  navigate: jest.fn(),
  dismissTo: jest.fn(),
};
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-qrcode-svg', () => () => null);
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

const cart = (over: Partial<Cart['items'][number]> = {}): Cart => ({
  storeId: 's-praca',
  storeName: 'Pizzaria da Praça',
  halfPizzaRule: 'MAX',
  items: [
    {
      key: 'k1',
      productId: 'p-cala',
      name: 'Pizza Calabresa G',
      quantity: 1,
      optionIds: [],
      summary: '',
      notes: null,
      unitPrice: 44.9,
      adultOnly: false,
      ...over,
    },
  ],
});

const deps = (over: Parameters<typeof fakeDependencies>[0] = {}) =>
  fakeDependencies({
    tokens: { accessToken: 'a', refreshToken: 'r' },
    user: aUser(['CUSTOMER'], { canPlaceOrders: true, phone: '+5531999990000' }),
    addresses: [anAddress()],
    savedCart: cart(),
    ...over,
  });

const signedIn = async (store: AppStore) => {
  await store.dispatch(restoreSession());
  await store.dispatch(hydrateCart());
};

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

describe('checkout', () => {
  it('pede o telefone antes e fecha com os valores do servidor', async () => {
    const fake = deps({ user: aUser(['CUSTOMER']) });
    const { store } = await renderWithProviders(<CheckoutScreen />, fake, signedIn);
    expect(screen.getByText('Telefone de contato')).toBeOnTheScreen();

    await fireEvent.press(await screen.findByRole('radio', { name: 'Dinheiro' }));
    // Total da API (o fake cobra 40 + 5 de entrega), não o subtotal da sacola (44,90).
    expect(await screen.findByText('Fazer pedido · R$ 45,00')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Fazer pedido · R$ 45,00' })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Celular com DDD'), '31999990000');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar telefone' }));
    await waitFor(() => expect(screen.queryByText('Telefone de contato')).toBeNull());
    expect(fake.session.updatePhone).toHaveBeenCalledWith('5531999990000');

    await fireEvent.press(screen.getByRole('button', { name: 'Fazer pedido · R$ 45,00' }));
    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith({
        pathname: '/pedido/[id]',
        params: { id: 'o1' },
      }),
    );
    // Pedido feito: a pilha volta ao Início antes de abrir o pedido (gesto de voltar não trava).
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/cliente/pedidos');
    expect(fake.orders.place.mock.calls[0]![0]).toMatchObject({
      type: 'DELIVERY',
      addressId: 'a-casa',
      paymentMethod: 'CASH',
      items: [{ productId: 'p-cala', quantity: 1, optionIds: [], notes: null }],
    });
    expect(store.getState().cart.cart).toBeNull();
  });

  it('cupom inválido fica no campo; válido entra no resumo', async () => {
    const fake = deps({
      checkoutError: (request) =>
        request.couponCode === 'NADA'
          ? { code: 'COUPON_NOT_FOUND', message: 'Cupom não encontrado.' }
          : null,
    });
    await renderWithProviders(<CheckoutScreen />, fake, signedIn);
    expect(await screen.findByText('Fazer pedido · R$ 45,00')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Código do cupom'), 'nada');
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByText('Cupom não encontrado.')).toBeOnTheScreen();
    expect(await screen.findByText('Fazer pedido · R$ 45,00')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Código do cupom'), 'bemvindo');
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByText('− R$ 10,00')).toBeOnTheScreen();
    expect(await screen.findByText('Fazer pedido · R$ 35,00')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Remover' })).toBeOnTheScreen();
  });

  it('+18 e troco travam o botão até estarem certos', async () => {
    await renderWithProviders(
      <CheckoutScreen />,
      deps({ savedCart: cart({ adultOnly: true }) }),
      signedIn,
    );
    await fireEvent.press(await screen.findByRole('radio', { name: 'Dinheiro' }));
    const button = await screen.findByRole('button', { name: 'Fazer pedido · R$ 45,00' });
    expect(button).toBeDisabled();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Tenho 18 anos ou mais' }));
    expect(screen.getByRole('button', { name: 'Fazer pedido · R$ 45,00' })).toBeEnabled();

    await fireEvent.changeText(screen.getByLabelText('Troco para quanto? (opcional)'), '30');
    expect(
      screen.getByText('O troco precisa ser para um valor maior que o total.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Fazer pedido · R$ 45,00' })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Troco para quanto? (opcional)'), '100');
    expect(screen.getByRole('button', { name: 'Fazer pedido · R$ 45,00' })).toBeEnabled();
  });

  it('prévia que falha mostra o erro e tenta de novo, em vez de calcular para sempre', async () => {
    const fake = deps();
    fake.orders.preview.mockRejectedValueOnce(
      new DomainError('NETWORK_ERROR', 'O servidor demorou para responder. Tente de novo.'),
    );
    await renderWithProviders(<CheckoutScreen />, fake, signedIn);
    expect(
      await screen.findByText('O servidor demorou para responder. Tente de novo.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Dinheiro' }));
    expect(await screen.findByText('Fazer pedido · R$ 45,00')).toBeOnTheScreen();
  });

  it('Pix leva para a tela do Pix sem esvaziar a sacola', async () => {
    const { store } = await renderWithProviders(<CheckoutScreen />, deps(), signedIn);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Pix no app' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Fazer pedido · R$ 45,00' }));
    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith({
        pathname: '/pix/[id]',
        params: { id: 'o1' },
      }),
    );
    // Pedido feito: a pilha volta ao Início antes de abrir o pedido (gesto de voltar não trava).
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/cliente/pedidos');
    expect(store.getState().cart.cart).not.toBeNull();
  });
});

describe('pix', () => {
  const placePix = async (store: AppStore) => {
    await signedIn(store);
    await store.dispatch(
      placeOrder(checkoutRequest(cart(), { ...emptyDraft('a-casa'), paymentMethod: 'PIX' })),
    );
  };

  it('mostra o código, copia e o pagamento leva ao pedido', async () => {
    mockParams = { id: 'o1' };
    const { store } = await renderWithProviders(<PixScreen />, deps(), placePix);
    expect(await screen.findByText('AVIA-DEV-PIX|o1')).toBeOnTheScreen();
    expect(screen.getByText(/^1[45]:\d\d$/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Copiar código Pix' }));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('AVIA-DEV-PIX|o1');
    expect(await screen.findByText('Código copiado')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Simular pagamento (dev)' }));
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: '/pedido/[id]',
        params: { id: 'o1' },
      }),
    );
    expect(store.getState().cart.cart).toBeNull();
  });

  it('Pix vencido oferece gerar outro com os mesmos itens', async () => {
    mockParams = { id: 'o1' };
    const fake = deps({ pixExpiresAt: new Date(Date.now() - 1000).toISOString() });
    await renderWithProviders(<PixScreen />, fake, placePix);
    expect(await screen.findByRole('header', { name: 'O Pix venceu' })).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Gerar novo Pix' }));
    });
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: '/pix/[id]',
        params: { id: 'o2' },
      }),
    );
    expect(fake.orders.place.mock.calls.map(([, key]) => key)).toEqual(['k1', 'k2']);
  });
});
