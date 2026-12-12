import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { aStore, anAddress, fakeDependencies } from '@/application/testing/fakes';
import { DomainError } from '@/domain/errors/DomainError';

import { renderWithProviders } from '../../testing/render';
import { StoreHomeScreen } from './StoreHomeScreen';
import { StoreSearchScreen } from './StoreSearchScreen';

const stores = [
  aStore(),
  aStore({
    id: 's-brasa',
    name: 'Hamburgueria Brasa',
    categories: ['SNACK_BAR'],
    rating: 4.7,
    deliveryFee: 6,
  }),
  aStore({ id: 's-rosa', name: 'Forno a Lenha Dona Rosa', open: false }),
];

const withAddress = (over = {}) => fakeDependencies({ addresses: [anAddress()], stores, ...over });

describe('início do cliente', () => {
  it('mostra o endereço padrão e as lojas que entregam nele', async () => {
    await renderWithProviders(<StoreHomeScreen />, withAddress());
    expect(await screen.findByText('Casa · Rua das Flores, 120')).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(/Pizzaria da Praça, aberto, 4.9 · 25–35 min · R\$ 5,00/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/Forno a Lenha Dona Rosa, fechado/)).toBeOnTheScreen();
  });

  it('filtra por categoria', async () => {
    const deps = withAddress();
    await renderWithProviders(<StoreHomeScreen />, deps);
    await screen.findByLabelText(/^Pizzaria da Praça,/);
    await fireEvent.press(screen.getByRole('radio', { name: 'Lanches' }));
    await waitFor(() => expect(screen.queryByLabelText(/^Pizzaria da Praça,/)).toBeNull());
    expect(screen.getByLabelText(/^Hamburgueria Brasa,/)).toBeOnTheScreen();
    expect(deps.storefront.list).toHaveBeenLastCalledWith('a-casa', { category: 'SNACK_BAR' }, 0);
  });

  it('mostra o estado da sessão ao lado do endereço', async () => {
    await renderWithProviders(<StoreHomeScreen />, withAddress());
    expect(await screen.findByRole('link', { name: 'Estado: MG' })).toBeOnTheScreen();
  });

  it('puxar para atualizar: o indicador some quando a resposta chega', async () => {
    const deps = withAddress();
    await renderWithProviders(<StoreHomeScreen />, deps);
    await screen.findByLabelText(/^Pizzaria da Praça,/);
    let answer: (value: unknown) => void = () => undefined;
    deps.storefront.list.mockImplementationOnce(
      () => new Promise((resolve) => (answer = resolve)) as never,
    );
    // O controle nativo é simulado sem props; a lista recebe o elemento em `refreshControl`.
    const control = () => screen.getByTestId('lista-home').props.refreshControl.props;
    await act(async () => {
      void control().onRefresh();
    });
    expect(control().refreshing).toBe(true);
    await act(async () => answer({ items: stores, page: 0, total: stores.length }));
    await waitFor(() => expect(control().refreshing).toBe(false));
  });

  it('endereços que não chegaram (servidor acordando) mostram o motivo e tentam de novo', async () => {
    const deps = withAddress();
    deps.addresses.list.mockRejectedValueOnce(new DomainError('NETWORK', 'Demorou.'));
    await renderWithProviders(<StoreHomeScreen />, deps);
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByLabelText(/^Pizzaria da Praça,/)).toBeOnTheScreen();
  });

  it('sem endereço convida a adicionar um', async () => {
    await renderWithProviders(<StoreHomeScreen />, fakeDependencies());
    expect(await screen.findByRole('header', { name: 'Onde vamos entregar?' })).toBeOnTheScreen();
  });

  it('favoritar sem internet desfaz o coração e avisa', async () => {
    const deps = withAddress();
    deps.storefront.favorite.mockRejectedValueOnce(new DomainError('NETWORK', 'Sem conexão.'));
    await renderWithProviders(<StoreHomeScreen />, deps);
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Favoritar Pizzaria da Praça' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/Não deu para favoritar/);
    expect(screen.getByRole('button', { name: 'Favoritar Pizzaria da Praça' })).toBeOnTheScreen();
  });
});

describe('busca', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  async function type(text: string) {
    await fireEvent.changeText(screen.getByLabelText('Buscar lojas'), text);
    await act(async () => {
      jest.advanceTimersByTime(350);
    });
  }

  it('busca pelo texto depois da pausa e conta os resultados', async () => {
    const deps = withAddress();
    const { store } = await renderWithProviders(<StoreSearchScreen />, deps);
    await act(async () => {
      await store.dispatch({ type: 'noop' });
    });
    await type('pizza');
    expect(await screen.findByText('1 loja para “pizza”')).toBeOnTheScreen();
    expect(deps.storefront.list).toHaveBeenLastCalledWith('a-casa', { query: 'pizza' }, 0);
  });

  it('nada encontrado sugere limpar os filtros', async () => {
    const deps = withAddress();
    await renderWithProviders(<StoreSearchScreen />, deps);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Aberto agora' }));
    await type('sushi');
    expect(
      await screen.findByRole('header', { name: 'Nada encontrado para “sushi”' }),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Limpar filtros'));
    expect(screen.getByRole('checkbox', { name: 'Aberto agora' })).not.toBeChecked();
  });
});
