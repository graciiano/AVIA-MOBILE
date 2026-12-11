import { fireEvent, screen } from '@testing-library/react-native';

import { enablePush } from '@/application/push/pushSlice';
import { fakeDependencies } from '@/application/testing/fakes';
import { renderWithProviders } from '@/presentation/testing/render';

import { PushPrimerCard } from './PushPrimerCard';

const tokens = { accessToken: 'a', refreshToken: 'r' };

describe('PushPrimerCard', () => {
  it('explica antes e só então abre o pedido do sistema', async () => {
    const deps = fakeDependencies({ tokens });
    const { store } = await renderWithProviders(<PushPrimerCard />, deps);
    await store.dispatch(enablePush({ ask: false }));
    expect(deps.push.requestPermission).not.toHaveBeenCalled();

    await fireEvent.press(await screen.findByText('Ativar'));
    expect(deps.push.requestPermission).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Ativar').catch(() => null)).toBeNull();
    expect(deps.devices.register).toHaveBeenCalledWith('fcm-1', 'ANDROID');
  });

  it('"Agora não" esconde sem pedir nada', async () => {
    const deps = fakeDependencies({ tokens });
    const { store } = await renderWithProviders(<PushPrimerCard />, deps);
    await store.dispatch(enablePush({ ask: false }));
    await fireEvent.press(await screen.findByText('Agora não'));
    expect(screen.queryByText('Ativar')).toBeNull();
    expect(deps.push.requestPermission).not.toHaveBeenCalled();
  });

  it('com a permissão já decidida não aparece', async () => {
    const deps = fakeDependencies({ tokens, pushPermission: 'granted' });
    const { store } = await renderWithProviders(<PushPrimerCard />, deps);
    await store.dispatch(enablePush({ ask: false }));
    expect(screen.queryByText('Ativar')).toBeNull();
  });
});
