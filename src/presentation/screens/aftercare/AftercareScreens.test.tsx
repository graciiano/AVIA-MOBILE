import { act, fireEvent, screen } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import { anOrderDetail, fakeDependencies } from '@/application/testing/fakes';
import type { OrderDetail } from '@/domain/entities/Tracking';

import { renderWithProviders } from '../../testing/render';
import { OrderTrackingScreen } from '../tracking/OrderTrackingScreen';
import { IncidentScreen } from './IncidentScreen';
import { OrdersScreen } from './OrdersScreen';
import { ReviewScreen } from './ReviewScreen';

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn() };
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///camera.jpg', fileName: 'camera.jpg', mimeType: 'image/jpeg' }],
  })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

/** Entregue há pouco: dentro dos prazos de avaliar (7 dias) e de ocorrência (48 h). */
const justDelivered = (over: Partial<OrderDetail> = {}) =>
  anOrderDetail({
    status: 'DELIVERED',
    deliveredAt: new Date(Date.now() - 3600_000).toISOString(),
    ...over,
  });

beforeEach(() => jest.clearAllMocks());

describe('avaliação (F1)', () => {
  it('estrelas separadas, motivos e envio; depois mostra a avaliação feita', async () => {
    mockParams = { id: 'o1' };
    const deps = fakeDependencies({ details: [justDelivered()] });
    await renderWithProviders(<ReviewScreen />, deps);
    expect(await screen.findByText('Como foi o pedido?')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: '5 estrelas para loja' }));
    await fireEvent.press(screen.getByText('Chegou quente'));
    await fireEvent.press(screen.getByRole('radio', { name: '4 estrelas para entregador' }));
    await act(async () => fireEvent.press(screen.getByText('Enviar avaliação')));

    expect(deps.reviews.create).toHaveBeenCalledWith('o1', {
      storeRating: 5,
      courierRating: 4,
      comment: 'Chegou quente',
    });
    expect(await screen.findByText('Você já avaliou este pedido')).toBeOnTheScreen();
  });

  it('pedido já avaliado não deixa avaliar de novo', async () => {
    mockParams = { id: 'o1' };
    const deps = fakeDependencies({
      details: [justDelivered()],
      reviews: {
        o1: {
          storeRating: 3,
          courierRating: null,
          comment: 'Demorou',
          storeReply: 'Desculpe!',
          createdAt: '2026-12-11T13:00:00Z',
        },
      },
    });
    await renderWithProviders(<ReviewScreen />, deps);
    expect(await screen.findByText('Você já avaliou este pedido')).toBeOnTheScreen();
    expect(screen.getByText('Desculpe!')).toBeOnTheScreen();
    expect(screen.queryByText('Enviar avaliação')).toBeNull();
  });
});

describe('ocorrência (F2)', () => {
  it('tipo, descrição e foto da câmera', async () => {
    mockParams = { id: 'o1' };
    const deps = fakeDependencies({ details: [justDelivered()] });
    await renderWithProviders(<IncidentScreen />, deps);
    expect(await screen.findByText('O que aconteceu?')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Item faltando'));
    await fireEvent.changeText(screen.getByLabelText('Conte o que houve'), 'Faltou o refrigerante');
    await act(async () => fireEvent.press(screen.getByText('Tirar foto')));
    expect(ImagePicker.launchCameraAsync).toHaveBeenCalled();
    expect(screen.getByLabelText('Remover foto 1')).toBeOnTheScreen();

    await act(async () => fireEvent.press(screen.getByText('Enviar ocorrência')));
    expect(deps.support.open).toHaveBeenCalledWith('o1', 'MISSING_ITEM', 'Faltou o refrigerante', [
      { uri: 'file:///camera.jpg', name: 'camera.jpg', type: 'image/jpeg' },
    ]);
    expect(await screen.findByText('Ocorrência enviada')).toBeOnTheScreen();
  });

  it('depois de 48 h não deixa abrir', async () => {
    mockParams = { id: 'o1' };
    const deps = fakeDependencies({
      details: [anOrderDetail({ status: 'DELIVERED', deliveredAt: '2026-01-01T12:00:00Z' })],
    });
    await renderWithProviders(<IncidentScreen />, deps);
    expect(await screen.findByText(/até 48 h depois da entrega/)).toBeOnTheScreen();
    expect(screen.queryByText('Enviar ocorrência')).toBeNull();
  });
});

describe('meus pedidos (F3)', () => {
  it('lista com status, abre o pedido e pede de novo avisando o que ficou de fora', async () => {
    const order = justDelivered({
      items: [
        {
          productId: 'p-cala',
          name: 'Pizza Calabresa G',
          quantity: 1,
          total: 44.9,
          notes: null,
          optionIds: [],
        },
        {
          productId: 'p-suco',
          name: 'Suco de laranja',
          quantity: 1,
          total: 9,
          notes: null,
          optionIds: [],
        },
      ],
    });
    const deps = fakeDependencies({
      details: [order, anOrderDetail({ id: 'o2', status: 'PREPARING' })],
    });
    await renderWithProviders(<OrdersScreen />, deps);
    expect(await screen.findByText(/^Entregue ·/)).toBeOnTheScreen();
    expect(screen.getByText(/^Em preparo ·/)).toBeOnTheScreen();
    // Pedido andando não tem "Pedir de novo".
    expect(screen.getAllByText('Pedir de novo')).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: /Pizzaria da Praça, Entregue/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/pedido/[id]',
      params: { id: 'o1' },
    });

    await act(async () => fireEvent.press(screen.getByText('Pedir de novo')));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: '/sacola',
      params: { notice: 'Suco de laranja ficou de fora: esgotou ou saiu do cardápio.' },
    });
    expect(deps.current().savedCart!.items.map((item) => item.productId)).toEqual(['p-cala']);
  });
});

describe('pedido entregue no acompanhamento', () => {
  it('atalhos para avaliar, abrir ocorrência e pedir de novo', async () => {
    mockParams = { id: 'o1' };
    const deps = fakeDependencies({ details: [justDelivered()] });
    await renderWithProviders(<OrderTrackingScreen />, deps);
    expect(await screen.findByText('Avaliar pedido')).toBeOnTheScreen();
    expect(screen.getByText('Abrir ocorrência')).toBeOnTheScreen();
    expect(screen.getByText('Pedir de novo')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Avaliar pedido'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/avaliar/[id]',
      params: { id: 'o1' },
    });
  });
});
