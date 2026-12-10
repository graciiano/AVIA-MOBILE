import { screen, userEvent } from '@testing-library/react-native';

import { restoreSession } from '@/application/session/sessionSlice';
import { aUser, fakeDependencies } from '@/application/testing/fakes';
import { Input } from '@/presentation/components';

import { renderWithProviders } from '../testing/render';
import { ModeHomeScreen } from './ModeHomeScreen';
import { ModeSelectorScreen } from './ModeSelectorScreen';

const twoRoles = () =>
  fakeDependencies({
    tokens: { accessToken: 'a', refreshToken: 'r' },
    user: aUser(['CUSTOMER', 'COURIER']),
  });

describe('ModeSelectorScreen', () => {
  it('lista só os modos liberados e lembra o escolhido', async () => {
    const deps = twoRoles();
    const { store } = await renderWithProviders(<ModeSelectorScreen />, deps);
    await store.dispatch(restoreSession());

    expect(await screen.findByRole('button', { name: 'Entrar como cliente' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Entrar como loja' })).not.toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Entrar como entregador' }));

    expect(store.getState().session.mode).toBe('entregador');
    expect(deps.current().lastMode).toBe('entregador');
  });
});

describe('ModeHomeScreen', () => {
  it('com dois modos oferece trocar; sair limpa a sessão', async () => {
    const deps = twoRoles();
    const { store } = await renderWithProviders(<ModeHomeScreen mode="cliente" />, deps);
    await store.dispatch(restoreSession());
    const user = userEvent.setup();

    await user.press(await screen.findByRole('button', { name: 'Trocar modo' }));
    expect(store.getState().session.mode).toBeNull();

    await user.press(screen.getByRole('button', { name: 'Sair' }));
    expect(store.getState().session.status).toBe('anonymous');
    expect(deps.session.logout).toHaveBeenCalled();
    expect(deps.current().tokens).toBeNull();
  });
});

describe('Input', () => {
  it('anuncia o erro do campo', async () => {
    await renderWithProviders(<Input label="E-mail" error="E-mail inválido" />);
    expect(screen.getByLabelText('E-mail')).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent('E-mail inválido');
  });
});
