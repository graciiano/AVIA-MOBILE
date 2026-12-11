import { act, fireEvent, screen } from '@testing-library/react-native';

import { anOrderDetail, fakeDependencies } from '@/application/testing/fakes';
import type { OrderDetail } from '@/domain/entities/Tracking';

import { renderWithProviders } from '../../testing/render';
import { OrderChatScreen } from './OrderChatScreen';
import { OrderTrackingScreen } from './OrderTrackingScreen';

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

const setup = async (detail: OrderDetail = anOrderDetail()) => {
  mockParams = { id: detail.id };
  const deps = fakeDependencies({ details: [detail] });
  await renderWithProviders(<OrderTrackingScreen />, deps);
  await screen.findByRole('header');
  return deps;
};

/** Deixa a recarga disparada pelo WebSocket terminar. */
const flush = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

describe('acompanhamento do pedido', () => {
  beforeEach(() => jest.clearAllMocks());

  it('E1: esperando a loja, com prazo e cancelar livre', async () => {
    await setup();
    expect(screen.getByText('Esperando a loja aceitar')).toBeOnTheScreen();
    expect(screen.getByText(/para aceitar/)).toBeOnTheScreen();
    expect(screen.getByText('Cancelar pedido')).toBeOnTheScreen();
  });

  it('a loja aceita no painel e a tela muda para E2 sem recarregar; o cancelar some', async () => {
    const deps = await setup();
    deps.setDetail(
      anOrderDetail({ status: 'PREPARING', acceptedAt: '2026-12-11T12:02:00Z' }),
    );
    await act(async () =>
      deps.realtime.emit('/user/queue/orders/o1', { type: 'STATUS_CHANGED', to: 'PREPARING' }),
    );
    await flush();
    expect(screen.getByText('Em preparo')).toBeOnTheScreen();
    expect(screen.getByText('Previsão: 25–35 min')).toBeOnTheScreen();
    expect(screen.queryByText('Cancelar pedido')).toBeNull();
    expect(screen.getByText('Pedir cancelamento')).toBeOnTheScreen();
  });

  it('E3: código de entrega e o entregador no mapa', async () => {
    const deps = await setup(anOrderDetail({ status: 'OUT_FOR_DELIVERY' }));
    expect(screen.getByText('A caminho')).toBeOnTheScreen();
    expect(screen.getByText('4821')).toBeOnTheScreen();
    await act(async () =>
      deps.realtime.emit('/user/queue/orders/o1/courier', {
        orderId: 'o1',
        latitude: -19.91,
        longitude: -43.93,
        at: '2026-12-11T12:30:00Z',
      }),
    );
    expect(screen.getByText(/^Entregador às/)).toBeOnTheScreen();
    expect(screen.getByText('Falar com o entregador')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Falar com o entregador'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/conversa/[id]',
      params: { id: 'o1', with: 'courier' },
    });
  });

  it('E5: cancelado com motivo e reembolso', async () => {
    await setup(
      anOrderDetail({
        status: 'CANCELED',
        canceledBy: 'STORE',
        cancelReason: 'Sem entregador na região',
        canceledAt: '2026-12-11T12:05:00Z',
      }),
    );
    expect(screen.getByText('A loja cancelou')).toBeOnTheScreen();
    expect(screen.getByText('Motivo: Sem entregador na região')).toBeOnTheScreen();
    expect(screen.getByText(/volta pelo mesmo meio/)).toBeOnTheScreen();
    expect(screen.queryByText('4821')).toBeNull();
  });

  it('cancelar antes do aceite pede o motivo e cancela', async () => {
    const deps = await setup();
    await fireEvent.press(screen.getByText('Cancelar pedido'));
    await fireEvent.press(screen.getByText('Pedi errado'));
    await act(async () => fireEvent.press(screen.getAllByText('Cancelar pedido').at(-1)!));
    expect(deps.orders.cancel).toHaveBeenCalledWith('o1', 'Pedi errado');
    expect(await screen.findByText('Você cancelou')).toBeOnTheScreen();
  });

  it('voltar do segundo plano recarrega o pedido', async () => {
    const { AppState } = jest.requireActual<typeof import('react-native')>('react-native');
    const listeners: ((state: string) => void)[] = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: string) => void);
      return { remove: jest.fn() };
    });
    const deps = await setup();
    const calls = deps.orders.detail.mock.calls.length;
    await act(async () => listeners.forEach((listener) => listener('active')));
    expect(deps.orders.detail.mock.calls.length).toBe(calls + 1);
    spy.mockRestore();
  });
});

describe('chat do pedido', () => {
  it('manda mensagem e recebe a resposta ao vivo', async () => {
    mockParams = { id: 'o1', with: 'store' };
    const deps = fakeDependencies({ details: [anOrderDetail()] });
    await renderWithProviders(<OrderChatScreen />, deps);
    expect(await screen.findByText(/Seu telefone não aparece/)).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Mensagem'), 'Sem cebola, por favor');
    await act(async () => fireEvent.press(screen.getByText('Enviar')));
    expect(screen.getByText('Sem cebola, por favor')).toBeOnTheScreen();

    await act(async () =>
      deps.realtime.emit('/user/queue/orders/o1/chat', {
        id: 'm-loja',
        channel: 'CUSTOMER_STORE',
        from: 'STORE',
        senderName: 'Carla',
        body: 'Combinado!',
        createdAt: '2026-12-11T12:11:00Z',
      }),
    );
    expect(screen.getByText('Combinado!')).toBeOnTheScreen();
    expect(screen.getByText('Carla')).toBeOnTheScreen();
  });

  it('sem entregador ainda, não deixa escrever', async () => {
    mockParams = { id: 'o1', with: 'courier' };
    const deps = fakeDependencies({
      details: [anOrderDetail()],
      chats: { courier: { open: true, available: false, closesAt: null, messages: [] } },
    });
    await renderWithProviders(<OrderChatScreen />, deps);
    expect(await screen.findByText('Ainda não há o entregador neste pedido.')).toBeOnTheScreen();
    expect(screen.queryByText('Enviar')).toBeNull();
  });
});
