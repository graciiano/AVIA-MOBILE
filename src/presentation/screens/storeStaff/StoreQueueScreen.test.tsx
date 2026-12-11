import { act, fireEvent, screen } from '@testing-library/react-native';

import { aMembership, aStaffOrder, aUser, fakeDependencies } from '@/application/testing/fakes';

import { renderWithProviders } from '../../testing/render';
import { StoreQueueScreen } from './StoreQueueScreen';

const staffDeps = (over: Parameters<typeof fakeDependencies>[0] = {}) =>
  fakeDependencies({
    user: aUser(['STORE_OWNER']),
    memberships: [aMembership()],
    ...over,
  });

const update = (over: Record<string, unknown>) => ({
  type: 'STATUS_CHANGED',
  orderId: 'o1',
  code: 'AV-1001',
  from: null,
  to: 'AWAITING_ACCEPTANCE',
  reason: null,
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe('fila da loja (H1/H2, RN 13 e RN 6.2)', () => {
  it('pedido novo toca o alerta com contador; aceitar para o alerta e leva ao preparo', async () => {
    const deps = staffDeps({ storeOrders: [aStaffOrder()] });
    await renderWithProviders(<StoreQueueScreen />, deps);

    expect(await screen.findByLabelText('Novos (1)')).toBeOnTheScreen();
    expect(screen.getByText('Lanchonete do Zé')).toBeOnTheScreen();
    expect(screen.getByText('🔔 Pedido novo esperando aceite')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Aceite em [34]:\d\d$/)).toBeOnTheScreen();
    expect(screen.getByText('2× X-Burguer')).toBeOnTheScreen();
    expect(deps.alert.start).toHaveBeenCalled();
    expect(deps.alertPlaying()).toBe(true);

    await fireEvent.press(screen.getByText('Aceitar'));

    expect(deps.storeOrders.accept).toHaveBeenCalledWith('s1', 'o1');
    expect(screen.getByLabelText('Em preparo (1)')).toBeOnTheScreen();
    expect(screen.queryByText('🔔 Pedido novo esperando aceite')).toBeNull();
    expect(deps.alertPlaying()).toBe(false);
  });

  it('com mais de uma loja, pergunta qual antes da fila', async () => {
    const deps = staffDeps({
      memberships: [aMembership(), aMembership({ storeId: 's2', tradeName: 'Pizzaria Bella' })],
    });
    await renderWithProviders(<StoreQueueScreen />, deps);

    expect(await screen.findByText('Qual loja?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Pizzaria Bella'));

    expect(deps.storeOrders.active).toHaveBeenCalledWith('s2');
    expect(screen.getByText('Trocar loja')).toBeOnTheScreen();
  });

  it('pedido que chega ao vivo aparece e liga o alerta', async () => {
    const deps = staffDeps();
    await renderWithProviders(<StoreQueueScreen />, deps);
    expect(await screen.findByText('Nenhum pedido aqui.')).toBeOnTheScreen();
    expect(deps.alertPlaying()).toBe(false);

    deps.setStoreOrders([aStaffOrder()]);
    await act(async () => deps.realtime.emit('/topic/store/s1/orders', update({})));

    expect(screen.getByLabelText('Novos (1)')).toBeOnTheScreen();
    expect(deps.alertPlaying()).toBe(true);
  });

  it('sem aceite em 5 min a API cancela: o card some com aviso e o alerta para', async () => {
    const deps = staffDeps({ storeOrders: [aStaffOrder()] });
    await renderWithProviders(<StoreQueueScreen />, deps);
    await screen.findByLabelText('Novos (1)');

    deps.setStoreOrders([]);
    await act(async () =>
      deps.realtime.emit(
        '/topic/store/s1/orders',
        update({ from: 'AWAITING_ACCEPTANCE', to: 'CANCELED', reason: 'Sem aceite da loja' }),
      ),
    );

    expect(screen.getByText('Pedido AV-1001 cancelado: Sem aceite da loja.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Novos (0)')).toBeOnTheScreen();
    expect(deps.alertPlaying()).toBe(false);
  });

  it('se a API recusar o aceite, o pedido volta para Novos e o erro aparece', async () => {
    const deps = staffDeps({
      storeOrders: [aStaffOrder()],
      storeOrderError: { code: 'INVALID_STATUS', message: 'O pedido já foi cancelado.' },
    });
    await renderWithProviders(<StoreQueueScreen />, deps);

    await fireEvent.press(await screen.findByText('Aceitar'));

    expect(screen.getByText('O pedido já foi cancelado.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Novos (1)')).toBeOnTheScreen();
    expect(deps.alertPlaying()).toBe(true);
  });
});

describe('detalhe do pedido (H3 a H5, RN 6.4 e RN 15)', () => {
  it('mostra itens com complementos e observação, cliente mascarado e troco', async () => {
    const deps = staffDeps({ storeOrders: [aStaffOrder()] });
    await renderWithProviders(<StoreQueueScreen />, deps);

    await fireEvent.press(await screen.findByLabelText('Pedido AV-1001, ver detalhes'));

    expect(screen.getByText('Adicionais: Bacon')).toBeOnTheScreen();
    expect(screen.getByText('Obs.: Sem cebola')).toBeOnTheScreen();
    expect(screen.getByText('Observação: Tocar o interfone')).toBeOnTheScreen();
    expect(screen.getByText(/Telefone \(31\) •••••-1234/)).toBeOnTheScreen();
    expect(screen.getByText('Troco para R$ 100,00 (levar R$ 43,00)')).toBeOnTheScreen();
  });

  it('recusar exige motivo; com motivo, o pedido sai da fila', async () => {
    const deps = staffDeps({ storeOrders: [aStaffOrder()] });
    await renderWithProviders(<StoreQueueScreen />, deps);
    await fireEvent.press(await screen.findByLabelText('Pedido AV-1001, ver detalhes'));

    await fireEvent.press(screen.getByText('Recusar'));
    expect(screen.getByRole('button', { name: 'Confirmar recusa' })).toBeDisabled();
    await fireEvent.press(screen.getByText('Outro'));
    expect(screen.getByRole('button', { name: 'Confirmar recusa' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Motivo'), 'Forno quebrou');
    await fireEvent.press(screen.getByText('Confirmar recusa'));

    expect(deps.storeOrders.reject).toHaveBeenCalledWith('s1', 'o1', 'Forno quebrou');
    expect(screen.getByLabelText('Novos (0)')).toBeOnTheScreen();
    expect(screen.queryByText(/cancelado/)).toBeNull();
    expect(deps.alertPlaying()).toBe(false);
  });

  it('retirada: pronto e depois cliente retirou', async () => {
    const deps = staffDeps({
      storeOrders: [aStaffOrder({ status: 'PREPARING', type: 'PICKUP', deliveryAddress: null })],
    });
    await renderWithProviders(<StoreQueueScreen />, deps);
    await fireEvent.press(await screen.findByLabelText('Em preparo (1)'));
    await fireEvent.press(screen.getByLabelText('Pedido AV-1001, ver detalhes'));

    await fireEvent.press(screen.getByText('Pedido pronto'));
    expect(deps.storeOrders.ready).toHaveBeenCalledWith('s1', 'o1');
    expect(screen.getByText(/Pronto · cliente vem buscar/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Cliente retirou'));
    expect(deps.storeOrders.handOver).toHaveBeenCalledWith('s1', 'o1');
    expect(screen.getByLabelText('Prontos (0)')).toBeOnTheScreen();
  });
});
