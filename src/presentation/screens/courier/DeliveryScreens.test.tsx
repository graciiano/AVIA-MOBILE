import { act, fireEvent, screen } from '@testing-library/react-native';
import { Linking, Vibration } from 'react-native';

import { completeWithProof } from '@/application/courier/deliverySlice';
import { restoreSession } from '@/application/session/sessionSlice';
import { aDelivery, anOffer, aUser, fakeDependencies } from '@/application/testing/fakes';
import type { Courier } from '@/domain/entities/Courier';

import { renderWithProviders } from '../../testing/render';
import { CourierOnlineScreen } from './CourierOnlineScreen';

const tokens = { accessToken: 'a', refreshToken: 'r' };
const signedIn = (store: { dispatch: (action: unknown) => unknown }) =>
  store.dispatch(restoreSession()) as Promise<unknown>;

const approved: Courier = {
  id: 'u1',
  status: 'APPROVED',
  statusReason: null,
  cityId: 'c1',
  vehicleType: 'MOTORCYCLE',
  vehiclePlate: 'ABC1D23',
  cnhNumber: '12345678901',
  pixKeyType: 'CPF',
  pixKey: '52998224725',
};

const onlineNow = { online: true, lastLocationAt: null, latitude: -20.1, longitude: -44.9 };

const courierDeps = (over: Parameters<typeof fakeDependencies>[0] = {}) =>
  fakeDependencies({
    tokens,
    user: aUser(['COURIER']),
    lastMode: 'entregador',
    courier: approved,
    locationPermission: 'granted',
    presence: onlineNow,
    ...over,
  });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
  jest.spyOn(Vibration, 'cancel').mockImplementation(() => undefined);
});

afterEach(() => jest.useRealTimers());

describe('oferta de corrida (G7, RN 10 e RN 6.2)', () => {
  it('mostra a oferta aberta com valor e pagamento, vibra e, aceita, vira a corrida', async () => {
    const deps = courierDeps({ offers: [anOffer()] });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    expect(await screen.findByText('Nova corrida')).toBeOnTheScreen();
    expect(screen.getByText('Lanchonete do Zé')).toBeOnTheScreen();
    expect(screen.getByText('R$ 7,50')).toBeOnTheScreen();
    expect(screen.getByText('Dinheiro')).toBeOnTheScreen();
    expect(screen.getByText('Cobrar R$ 32,00 na entrega')).toBeOnTheScreen();
    expect(Vibration.vibrate).toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Aceitar corrida'));

    expect(deps.deliveries.accept).toHaveBeenCalledWith('of1');
    expect(screen.queryByText('Nova corrida')).toBeNull();
    expect(screen.getByText('Vá até a loja')).toBeOnTheScreen();
  });

  it('chega ao vivo enquanto online e some quando a API fecha', async () => {
    const deps = courierDeps();
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);
    await screen.findByText('Você está online');

    await act(async () =>
      deps.realtime.emit('/user/queue/offers', {
        type: 'OFFER',
        offer: { ...anOffer(), fee: '9.00', distanceKm: '1.2' },
      }),
    );
    expect(screen.getByText('R$ 9,00')).toBeOnTheScreen();
    expect(screen.getByText(/1,2 km/)).toBeOnTheScreen();

    await act(async () =>
      deps.realtime.emit('/user/queue/offers', { type: 'OFFER_CLOSED', offerId: 'of1' }),
    );
    expect(screen.queryByText('Nova corrida')).toBeNull();
  });

  it('some sozinha quando os 45 s acabam', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-11T12:00:00Z') });
    const deps = courierDeps({ offers: [anOffer({ expiresAt: '2026-12-11T12:00:03Z' })] });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);
    expect(await screen.findByLabelText('3 segundos para aceitar')).toBeOnTheScreen();

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    expect(screen.queryByText('Nova corrida')).toBeNull();
  });

  it('recusar tira a oferta da tela', async () => {
    const deps = courierDeps({ offers: [anOffer()] });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    await fireEvent.press(await screen.findByText('Recusar'));

    expect(deps.deliveries.reject).toHaveBeenCalledWith('of1');
    expect(screen.queryByText('Nova corrida')).toBeNull();
  });

  it('se outro entregador pegou, avisa e continua online', async () => {
    const deps = courierDeps();
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);
    await screen.findByText('Você está online');
    await act(async () =>
      deps.realtime.emit('/user/queue/offers', { type: 'OFFER', offer: anOffer() }),
    );

    await fireEvent.press(screen.getByText('Aceitar corrida'));

    expect(screen.getByText('Essa corrida não está mais disponível.')).toBeOnTheScreen();
    expect(screen.getByText('Você está online')).toBeOnTheScreen();
  });
});

describe('corrida (G8 a G11, RN 6.5)', () => {
  it('loja → retirada conferida → cliente → código: entrega concluída', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const deps = courierDeps({ delivery: aDelivery() });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    expect(await screen.findByText('Vá até a loja')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Abrir rota até a loja'));
    expect(openUrl).toHaveBeenCalledWith(expect.stringContaining('destination=-20.14,-44.88'));
    await fireEvent.press(screen.getByText('Cheguei na loja'));

    expect(screen.getByText('Retire o pedido')).toBeOnTheScreen();
    expect(screen.getByText('1× X-Burguer')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retirei o pedido' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Conferi os itens com a loja' }));
    await fireEvent.press(screen.getByText('Retirei o pedido'));

    expect(screen.getByText('Leve ao cliente')).toBeOnTheScreen();
    expect(screen.getByText('Ana')).toBeOnTheScreen();
    expect(screen.getByText('Rua A, 1 · Apto 2 · Bairro Novo')).toBeOnTheScreen();
    expect(screen.getByText('Referência: Portão azul')).toBeOnTheScreen();
    expect(screen.getByText(/Telefone \(31\) •••••-1234/)).toBeOnTheScreen();
    expect(screen.getByText('Levar troco de R$ 18,00 (para R$ 50,00)')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Código do cliente'), '1234');
    await fireEvent.press(screen.getByText('Confirmar entrega'));

    expect(deps.deliveries.complete).toHaveBeenCalledWith('d1', '1234', false);
    expect(screen.getByText('Entrega concluída')).toBeOnTheScreen();
    expect(screen.getByText(/R\$ 7,50 entram nos seus ganhos/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Continuar'));
    expect(screen.queryByText('Entrega concluída')).toBeNull();
  });

  it('três códigos errados liberam a entrega com foto', async () => {
    const deps = courierDeps({ delivery: aDelivery({ status: 'PICKED_UP' }) });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);
    await screen.findByText('Leve ao cliente');

    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(screen.queryByText('Entregar com foto e localização')).toBeNull();
      await fireEvent.changeText(screen.getByLabelText('Código do cliente'), '9999');
      await fireEvent.press(screen.getByText('Confirmar entrega'));
      expect(screen.getByText('Código incorreto.')).toBeOnTheScreen();
    }

    expect(screen.getByText('Entregar com foto e localização')).toBeOnTheScreen();
  });

  it('a prova por foto vai com a posição, apaga a foto do cache e fica em revisão', async () => {
    const deps = courierDeps({ delivery: aDelivery({ status: 'PICKED_UP' }) });
    const { store } = await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);
    await screen.findByText('Leve ao cliente');
    const photo = { uri: 'file:///cache/prova.jpg', name: 'proof.jpg', type: 'image/jpeg' };

    await act(async () => {
      await store.dispatch(completeWithProof({ photo, documentChecked: false }));
    });

    expect(deps.deliveries.completeWithProof).toHaveBeenCalledWith(
      'd1',
      photo,
      expect.objectContaining({ latitude: expect.any(Number) }),
      false,
    );
    expect(deps.photos.discard).toHaveBeenCalledWith(photo.uri);
    expect(screen.getByText(/a equipe da AVIA confere a entrega/)).toBeOnTheScreen();
  });

  it('pedido com item +18 só confirma depois de conferir o documento (RN 4.4)', async () => {
    const deps = courierDeps({ delivery: aDelivery({ status: 'PICKED_UP', documentCheck: true }) });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);
    await fireEvent.changeText(await screen.findByLabelText('Código do cliente'), '1234');

    expect(screen.getByRole('button', { name: 'Confirmar entrega' })).toBeDisabled();
    await fireEvent.press(
      screen.getByRole('checkbox', {
        name: 'Conferi um documento com foto: quem recebe tem 18 anos ou mais',
      }),
    );
    await fireEvent.press(screen.getByText('Confirmar entrega'));

    expect(deps.deliveries.complete).toHaveBeenCalledWith('d1', '1234', true);
  });

  it('cliente ausente: registra o problema e devolve na loja', async () => {
    const deps = courierDeps({ delivery: aDelivery({ status: 'PICKED_UP' }) });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    await fireEvent.press(await screen.findByText('Problema na entrega'));
    await fireEvent.press(screen.getByText('Cliente ausente'));

    expect(deps.deliveries.reportIssue).toHaveBeenCalledWith('d1', 'Cliente ausente');
    expect(screen.getByRole('header', { name: 'Problema na entrega' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Devolver à loja'));

    expect(deps.deliveries.returnToStore).toHaveBeenCalledWith('d1', 'Cliente ausente');
    expect(screen.getByText('Pedido devolvido à loja')).toBeOnTheScreen();
  });
});
