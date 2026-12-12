import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { loadStoreMenu } from '@/application/catalog/catalogSlice';
import { aMenu, aProduct, aStore, anAddress, fakeDependencies } from '@/application/testing/fakes';
import type { Cart } from '@/domain/entities/Cart';

import { renderWithProviders } from '../../testing/render';
import { CartScreen } from './CartScreen';
import { ProductScreen } from './ProductScreen';
import { StoreScreen } from './StoreScreen';

const mockRouter = { back: jest.fn(), push: jest.fn(), navigate: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string> = { id: 's-praca' };

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

const deps = (over: Parameters<typeof fakeDependencies>[0] = {}) =>
  fakeDependencies({ addresses: [anAddress()], stores: [aStore()], ...over });

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { id: 's-praca' };
});

describe('loja', () => {
  it('mostra a loja, as categorias e os esgotados desabilitados', async () => {
    await renderWithProviders(<StoreScreen />, deps());
    expect(await screen.findByRole('header', { name: 'Pizzaria da Praça' })).toBeOnTheScreen();
    expect(
      screen.getByText('4.9 ★ · 25–35 min · entrega R$ 5,00 · mín. R$ 20,00'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Bebidas' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Suco de laranja, R$ 9,00, esgotado' }),
    ).toBeDisabled();
    expect(screen.getByText('+18')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Pizza Margherita M, R$ 52,90' }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/cliente/(inicio)/lojas/[id]/produto/[productId]',
      params: { id: 's-praca', productId: 'p-marg' },
    });
  });

  it('loja fechada mostra o cardápio sem deixar pedir (RN 4.3)', async () => {
    await renderWithProviders(<StoreScreen />, deps({ stores: [aStore({ open: false })] }));
    expect(await screen.findByText(/Loja fechada agora/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Pizza Margherita M, R$ 52,90' })).toBeDisabled();
  });
});

async function openProduct(productId: string, over: Parameters<typeof fakeDependencies>[0] = {}) {
  mockParams = { id: 's-praca', productId };
  const fake = deps(over);
  const rendered = await renderWithProviders(<ProductScreen />, fake);
  await act(async () => {
    await rendered.store.dispatch(loadStoreMenu('s-praca'));
  });
  return rendered;
}

describe('produto', () => {
  it('soma complementos ao vivo e respeita o máximo do grupo', async () => {
    const { store } = await openProduct('p-marg');
    expect(screen.getByRole('radio', { name: 'Tradicional' })).toBeChecked();
    expect(screen.getByText('Adicionar · R$ 52,90')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Integral' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar Bacon extra' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Aumentar Bacon extra' }));
    expect(screen.getByText('Adicionar · R$ 68,90')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Adicionar Borda de catupiry' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Adicionar Azeitona' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Aumentar unidades' }));
    expect(screen.getByText('Adicionar · R$ 137,80')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Adicionar · R$ 137,80'));

    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(store.getState().cart.cart!.items[0]).toMatchObject({
      productId: 'p-marg',
      quantity: 2,
      optionIds: ['integral', 'bacon', 'bacon'],
      summary: 'Integral · 2x Bacon extra',
      unitPrice: 68.9,
    });
  });

  it('"escolha 2 a 3" bloqueia o botão com 1 opção marcada', async () => {
    const menu = aMenu();
    menu.categories[0]!.products[0] = aProduct({
      optionGroups: [
        {
          id: 'sabores',
          name: 'Sabores',
          minSelect: 2,
          maxSelect: 3,
          flavor: true,
          options: [
            { id: 'calabresa', name: 'Calabresa', extraPrice: 10, available: true },
            { id: 'quatro', name: 'Quatro queijos', extraPrice: 15, available: true },
          ],
        },
      ],
    });
    await openProduct('p-marg', { menu });
    expect(screen.getByText('OBRIGATÓRIO')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar Calabresa' }));
    expect(screen.getByRole('button', { name: /^Adicionar · / })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar Quatro queijos' }));
    // Sabores pelo maior preço (regra MAX da loja): 52,90 + 15.
    expect(screen.getByRole('button', { name: 'Adicionar · R$ 67,90' })).toBeEnabled();
  });

  it('item de outra loja pergunta antes de esvaziar a sacola (RN 5)', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const savedCart: Cart = {
      storeId: 's-brasa',
      storeName: 'Hamburgueria Brasa',
      halfPizzaRule: null,
      items: [
        {
          key: 'k1',
          productId: 'x',
          name: 'X-Burger',
          quantity: 1,
          optionIds: [],
          summary: '',
          notes: null,
          unitPrice: 30,
          adultOnly: false,
        },
      ],
    };
    const { store } = await openProduct('p-cala', { savedCart });
    await fireEvent.press(screen.getByText('Adicionar · R$ 44,90'));
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(alert.mock.calls[0]![0]).toBe('Esvaziar a sacola e começar de novo?');
    expect(store.getState().cart.cart!.storeId).toBe('s-brasa');

    await act(async () => {
      alert.mock.calls[0]![2]!.find((b) => b.text === 'Esvaziar e adicionar')!.onPress!();
    });
    await waitFor(() => expect(store.getState().cart.cart!.storeId).toBe('s-praca'));
    alert.mockRestore();
  });
});

describe('sacola', () => {
  const savedCart: Cart = {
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
        unitPrice: 40,
        adultOnly: false,
      },
    ],
  };

  it('abre com o preço atual do cardápio e esvazia ao zerar', async () => {
    await renderWithProviders(<CartScreen />, deps({ savedCart }));
    expect(await screen.findByText('Continuar · R$ 44,90')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Diminuir Pizza Calabresa G' }));
    expect(await screen.findByRole('header', { name: 'Sua sacola está vazia' })).toBeOnTheScreen();
  });

  it('esvaziar a sacola pede confirmação e tira tudo', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const { store } = await renderWithProviders(<CartScreen />, deps({ savedCart }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Esvaziar sacola' }));
    expect(store.getState().cart.cart).not.toBeNull();
    const buttons = alert.mock.calls[0]![2]!;
    await act(async () => buttons.find((button) => button.text === 'Esvaziar')!.onPress!());
    expect(store.getState().cart.cart).toBeNull();
    expect(await screen.findByText('Sua sacola está vazia')).toBeOnTheScreen();
    alert.mockRestore();
  });

  it('item esgotado bloqueia o checkout até sair da sacola', async () => {
    const menu = aMenu();
    menu.categories[0]!.products[1] = { ...menu.categories[0]!.products[1]!, available: false };
    await renderWithProviders(<CartScreen />, deps({ savedCart, menu }));
    expect(await screen.findByText('Esgotado: tire da sacola para continuar.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Continuar/ })).toBeDisabled();
  });
});
