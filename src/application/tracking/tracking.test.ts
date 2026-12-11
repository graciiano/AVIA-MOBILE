import { makeStore } from '@/application/store';
import { anOrderDetail, fakeDependencies } from '@/application/testing/fakes';
import {
  acceptanceSecondsLeft,
  cancelAction,
  hasCourier,
  showsCourier,
  stageTitle,
  timeline,
  trackingStage,
} from '@/domain/entities/Tracking';

import {
  cancelOrder,
  chatKey,
  loadChat,
  loadOrderDetail,
  sendMessage,
  watchOrder,
} from './trackingSlice';

describe('acompanhamento (domínio)', () => {
  it('estágio de cada status (E1 a E5)', () => {
    expect(trackingStage({ status: 'AWAITING_ACCEPTANCE' })).toBe('waiting');
    expect(trackingStage({ status: 'PREPARING' })).toBe('preparing');
    expect(trackingStage({ status: 'COURIER_TO_STORE' })).toBe('preparing');
    expect(trackingStage({ status: 'OUT_FOR_DELIVERY' })).toBe('onTheWay');
    expect(trackingStage({ status: 'DELIVERED' })).toBe('delivered');
    expect(trackingStage({ status: 'RETURNED' })).toBe('canceled');
    expect(stageTitle({ status: 'AWAITING_PICKUP', type: 'PICKUP' })).toBe('Pronto para retirar');
    expect(stageTitle({ status: 'DELIVERED', type: 'PICKUP' })).toBe('Pedido retirado');
  });

  it('cancelar só antes do aceite; depois, pedir à loja (RN 6.4)', () => {
    expect(cancelAction(anOrderDetail())).toBe('cancel');
    expect(cancelAction(anOrderDetail({ status: 'PREPARING' }))).toBe('request');
    expect(
      cancelAction(
        anOrderDetail({
          status: 'PREPARING',
          cancellationRequest: { status: 'PENDING', reason: 'demora', decisionNote: null },
        }),
      ),
    ).toBe('pending');
    expect(cancelAction(anOrderDetail({ status: 'OUT_FOR_DELIVERY' }))).toBeNull();
  });

  it('entregador no mapa só a caminho do cliente (RN 10)', () => {
    expect(showsCourier({ status: 'OUT_FOR_DELIVERY', type: 'DELIVERY' })).toBe(true);
    expect(showsCourier({ status: 'COURIER_TO_STORE', type: 'DELIVERY' })).toBe(false);
    expect(hasCourier({ status: 'COURIER_TO_STORE', type: 'DELIVERY' })).toBe(true);
    expect(hasCourier({ status: 'PREPARING', type: 'DELIVERY' })).toBe(false);
  });

  it('linha do tempo e prazo do aceite', () => {
    const order = anOrderDetail({
      status: 'OUT_FOR_DELIVERY',
      acceptedAt: '2026-12-11T12:02:00Z',
      readyAt: '2026-12-11T12:20:00Z',
      history: [{ from: 'COURIER_TO_STORE', to: 'OUT_FOR_DELIVERY', at: '2026-12-11T12:25:00Z' }],
    });
    expect(timeline(order).map((step) => [step.label, step.done])).toEqual([
      ['Pedido enviado', true],
      ['Loja aceitou', true],
      ['Pronto', true],
      ['Saiu para entrega', true],
      ['Entregue', false],
    ]);
    expect(timeline(anOrderDetail({ type: 'PICKUP' })).map((s) => s.label)).toEqual([
      'Pedido enviado',
      'Loja aceitou',
      'Pronto para retirar',
      'Retirado',
    ]);
    const placed = Date.parse('2026-12-11T12:01:00Z');
    expect(acceptanceSecondsLeft(anOrderDetail(), placed + 60_000)).toBe(240);
    expect(acceptanceSecondsLeft(anOrderDetail(), placed + 600_000)).toBe(0);
  });
});

describe('acompanhamento (casos de uso)', () => {
  function setup(detail = anOrderDetail()) {
    const deps = fakeDependencies({ details: [detail] });
    return { deps, store: makeStore(deps) };
  }

  it('mudança de status pelo WebSocket recarrega o pedido', async () => {
    const { deps, store } = setup();
    await store.dispatch(loadOrderDetail('o1'));
    const stop = store.dispatch(watchOrder('o1'));
    expect(deps.realtime.start).toHaveBeenCalled();

    deps.setDetail(anOrderDetail({ status: 'PREPARING', acceptedAt: '2026-12-11T12:02:00Z' }));
    deps.realtime.emit('/user/queue/orders/o1', { type: 'STATUS_CHANGED', to: 'PREPARING' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store.getState().tracking.orders.o1!.status).toBe('PREPARING');

    deps.realtime.emit('/user/queue/orders/o1/courier', {
      orderId: 'o1',
      latitude: -19.9,
      longitude: -43.9,
      at: '2026-12-11T12:30:00Z',
    });
    expect(store.getState().tracking.courier.o1).toEqual({
      latitude: -19.9,
      longitude: -43.9,
      at: '2026-12-11T12:30:00Z',
    });

    stop();
    expect(deps.realtime.listening('/user/queue/orders/o1')).toBe(false);
  });

  it('falha ao recarregar mantém o pedido que já estava na tela', async () => {
    const { deps, store } = setup();
    await store.dispatch(loadOrderDetail('o1'));
    deps.orders.detail.mockRejectedValueOnce(new Error('sem rede'));
    await store.dispatch(loadOrderDetail('o1'));
    expect(store.getState().tracking.status.o1).toBe('ready');
    expect(store.getState().tracking.orders.o1).toBeDefined();
  });

  it('cancela antes do aceite; depois vira pedido à loja', async () => {
    const { store } = setup();
    await store.dispatch(cancelOrder({ orderId: 'o1', reason: 'Pedi errado' }));
    expect(store.getState().tracking.orders.o1).toMatchObject({
      status: 'CANCELED',
      cancelReason: 'Pedi errado',
    });

    const later = setup(anOrderDetail({ status: 'PREPARING' }));
    await later.store.dispatch(cancelOrder({ orderId: 'o1', reason: 'Demorando' }));
    expect(later.store.getState().tracking.orders.o1).toMatchObject({
      status: 'PREPARING',
      cancellationRequest: { status: 'PENDING' },
    });
  });

  it('chat: histórico, envio e mensagem ao vivo sem duplicar', async () => {
    const { deps, store } = setup();
    store.dispatch(watchOrder('o1'));
    await store.dispatch(loadChat({ orderId: 'o1', peer: 'store' }));
    await store.dispatch(sendMessage({ orderId: 'o1', peer: 'store', body: '  Sem cebola  ' }));
    expect(deps.chat.send).toHaveBeenCalledWith('o1', 'store', 'Sem cebola');

    const sent = store.getState().tracking.chats[chatKey('o1', 'store')]!.thread!.messages[0]!;
    deps.realtime.emit('/user/queue/orders/o1/chat', sent);
    deps.realtime.emit('/user/queue/orders/o1/chat', {
      ...sent,
      id: 'm9',
      from: 'STORE',
      body: 'Combinado!',
    });
    expect(
      store.getState().tracking.chats[chatKey('o1', 'store')]!.thread!.messages.map((m) => m.body),
    ).toEqual(['Sem cebola', 'Combinado!']);
  });
});
