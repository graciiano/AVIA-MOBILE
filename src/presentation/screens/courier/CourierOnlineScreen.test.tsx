import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { restoreSession, signOut } from '@/application/session/sessionSlice';
import { aUser, fakeDependencies } from '@/application/testing/fakes';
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

const courierDeps = (over: Parameters<typeof fakeDependencies>[0] = {}) =>
  fakeDependencies({
    tokens,
    user: aUser(['COURIER']),
    lastMode: 'entregador',
    courier: approved,
    ...over,
  });

beforeEach(() => jest.clearAllMocks());

describe('ficar online (G5/G6, RN 2.4 e RN 10)', () => {
  it('com permissão "sempre", fica online com a posição e liga o envio em segundo plano', async () => {
    const deps = courierDeps({ locationPermission: 'granted' });
    const { store } = await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    await fireEvent.press(await screen.findByText('Ficar online'));

    expect(deps.presence.goOnline).toHaveBeenCalledWith({ latitude: -20.14, longitude: -44.88 });
    expect(deps.location.start).toHaveBeenCalled();
    expect(screen.getByText('Você está online')).toBeOnTheScreen();
    expect(screen.getByText('Online hoje')).toBeOnTheScreen();
    expect(store.getState().presence.clock?.since).not.toBeNull();

    await fireEvent.press(screen.getByText('Ficar offline'));

    expect(deps.presence.goOffline).toHaveBeenCalled();
    expect(deps.location.stop).toHaveBeenCalled();
    expect(screen.getByText('Você está offline')).toBeOnTheScreen();
    expect(store.getState().presence.clock?.since).toBeNull();
  });

  it('sem "Permitir sempre", continua offline e explica, com atalho para os Ajustes', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const deps = courierDeps({ locationPermission: 'foregroundOnly' });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    await fireEvent.press(await screen.findByText('Ficar online'));

    expect(deps.location.requestPermission).toHaveBeenCalled();
    expect(deps.presence.goOnline).not.toHaveBeenCalled();
    expect(deps.location.start).not.toHaveBeenCalled();
    expect(screen.getByText(/precisa estar em "Permitir sempre"/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Abrir ajustes'));
    expect(openSettings).toHaveBeenCalled();
  });

  it('pede a permissão e, concedida, fica online', async () => {
    const deps = courierDeps({ locationPermission: 'denied', locationGrant: 'granted' });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    await fireEvent.press(await screen.findByText('Ficar online'));

    expect(screen.getByText('Você está online')).toBeOnTheScreen();
  });

  it('com o GPS desligado, avisa e não fica online', async () => {
    const deps = courierDeps({ locationPermission: 'granted', gpsOff: true });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    await fireEvent.press(await screen.findByText('Ficar online'));

    expect(screen.getByText(/Ligue a localização/)).toBeOnTheScreen();
    expect(deps.presence.goOnline).not.toHaveBeenCalled();
  });

  it('ao abrir depois de a API tirar do online, para a localização e avisa', async () => {
    const deps = courierDeps({ locationPermission: 'granted' });
    deps.setTracking(true);
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    expect(await screen.findByText('Você ficou offline')).toBeOnTheScreen();
    expect(deps.location.stop).toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Entendi'));
    expect(screen.queryByText('Você ficou offline')).toBeNull();
  });

  it('ainda online na API ao abrir: religa a localização', async () => {
    const deps = courierDeps({
      locationPermission: 'granted',
      presence: { online: true, lastLocationAt: null, latitude: -20.1, longitude: -44.9 },
    });
    await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);

    expect(await screen.findByText('Você está online')).toBeOnTheScreen();
    expect(deps.location.start).toHaveBeenCalled();
  });

  it('sair estando online tira das ofertas e para a localização', async () => {
    const deps = courierDeps({ locationPermission: 'granted' });
    const { store } = await renderWithProviders(<CourierOnlineScreen />, deps, signedIn);
    await fireEvent.press(await screen.findByText('Ficar online'));

    await store.dispatch(signOut());

    expect(deps.presence.goOffline).toHaveBeenCalled();
    expect(deps.location.stop).toHaveBeenCalled();
  });
});
