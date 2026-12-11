import { fireEvent, screen } from '@testing-library/react-native';

import { aMembership, aUser, fakeDependencies } from '@/application/testing/fakes';
import type { StockProduct } from '@/domain/entities/StoreOperation';

import { renderWithProviders } from '../../testing/render';
import { StoreQueueScreen } from './StoreQueueScreen';
import { StoreStockScreen } from './StoreStockScreen';

const pizza: StockProduct = {
  id: 'p1',
  categoryId: 'c1',
  name: 'Pizza',
  available: true,
  options: [{ id: 'op1', name: 'Calabresa', groupName: 'Sabor', available: true }],
};
const pao: StockProduct = { ...pizza, id: 'p2', name: 'Pão de Queijo', options: [] };

const staffDeps = (over: Parameters<typeof fakeDependencies>[0] = {}) =>
  fakeDependencies({ user: aUser(['STORE_OWNER']), memberships: [aMembership()], ...over });

beforeEach(() => jest.clearAllMocks());

describe('pausar a loja (H6, RN 4.3)', () => {
  it('pausa com motivo e duração, mostra a faixa e retoma', async () => {
    const deps = staffDeps();
    await renderWithProviders(<StoreQueueScreen />, deps);

    await fireEvent.press(await screen.findByText('Pausar loja'));
    await fireEvent.press(screen.getByLabelText('15 min'));
    await fireEvent.press(screen.getByText('Pausar agora'));

    expect(deps.storeOperation.pause).toHaveBeenCalledWith('s1', 'Muito movimento', 15);
    expect(screen.getByText('Loja pausada')).toBeOnTheScreen();
    expect(screen.getByText(/volta sozinha em 1[56] min · Muito movimento/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Retomar pedidos'));
    expect(deps.storeOperation.resume).toHaveBeenCalledWith('s1');
    expect(screen.queryByText('Loja pausada')).toBeNull();
  });

  it('"Outro" exige o motivo escrito', async () => {
    const deps = staffDeps();
    await renderWithProviders(<StoreQueueScreen />, deps);

    await fireEvent.press(await screen.findByText('Pausar loja'));
    await fireEvent.press(screen.getByLabelText('Outro'));
    expect(screen.getByRole('button', { name: 'Pausar agora' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Qual o motivo?'), 'Queda de energia');
    await fireEvent.press(screen.getByLabelText('Até eu retomar'));
    await fireEvent.press(screen.getByText('Pausar agora'));

    expect(deps.storeOperation.pause).toHaveBeenCalledWith('s1', 'Queda de energia', null);
    expect(screen.getByText(/Pausada até você retomar/)).toBeOnTheScreen();
  });
});

describe('esgotados (H7, RN 2.3)', () => {
  const render = async (over: Parameters<typeof fakeDependencies>[0] = {}) => {
    const deps = staffDeps({ stock: [pizza, pao], ...over });
    await renderWithProviders(<StoreStockScreen />, deps, async (store) =>
      store.dispatch({ type: 'storeOrders/storeChosen', payload: 's1' }),
    );
    await screen.findByText('Pizza');
    return deps;
  };

  it('marca produto e opção como esgotados e busca sem acento', async () => {
    const deps = await render();

    await fireEvent(screen.getByLabelText('Pizza: disponível'), 'valueChange', false);
    expect(deps.storeOperation.setProductAvailability).toHaveBeenCalledWith('s1', 'p1', false);
    expect(screen.getByText('1 produto esgotado.')).toBeOnTheScreen();

    await fireEvent(screen.getByLabelText('Sabor: Calabresa: disponível'), 'valueChange', false);
    expect(deps.storeOperation.setOptionAvailability).toHaveBeenCalledWith('s1', 'op1', false);

    await fireEvent.changeText(screen.getByLabelText('Buscar produto ou opção'), 'pao');
    expect(screen.getByText('Pão de Queijo')).toBeOnTheScreen();
    expect(screen.queryByText('Pizza')).toBeNull();
  });

  it('se a API recusar, a chave volta e o erro aparece', async () => {
    await render({ stockError: { code: 'FORBIDDEN', message: 'Sem permissão.' } });

    await fireEvent(screen.getByLabelText('Pizza: disponível'), 'valueChange', false);

    expect(screen.getByText('Sem permissão.')).toBeOnTheScreen();
    expect(screen.getByText('Nenhum produto esgotado.')).toBeOnTheScreen();
  });
});
