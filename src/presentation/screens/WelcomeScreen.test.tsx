import { fireEvent, screen } from '@testing-library/react-native';

import { fakeDependencies } from '@/application/testing/fakes';
import { DomainError } from '@/domain/errors/DomainError';

import { renderWithProviders } from '../testing/render';
import { WelcomeScreen } from './WelcomeScreen';

describe('WelcomeScreen', () => {
  it('mostra o nome do app como título', async () => {
    await renderWithProviders(<WelcomeScreen />);

    expect(screen.getByRole('header', { name: 'AVIA' })).toBeOnTheScreen();
  });

  it('Google com conta existente abre a sessão', async () => {
    const { store } = await renderWithProviders(<WelcomeScreen />);
    await fireEvent.press(screen.getByText('Continuar com Google'));
    expect(store.getState().session.status).toBe('authenticated');
  });

  it('conta Google nova pede o aceite dos termos antes de criar', async () => {
    const deps = fakeDependencies();
    deps.auth.loginWithGoogle.mockRejectedValueOnce(
      new DomainError('SIGNUP_DATA_REQUIRED', 'Aceite os termos.'),
    );
    const { store } = await renderWithProviders(<WelcomeScreen />, deps);
    await fireEvent.press(screen.getByText('Continuar com Google'));

    const create = await screen.findByText('Criar conta com Google');
    expect(screen.getByRole('button', { name: 'Criar conta com Google' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(create);

    expect(deps.auth.loginWithGoogle).toHaveBeenLastCalledWith({
      idToken: 'google-id-token',
      termsVersion: '1.0',
    });
    expect(store.getState().session.status).toBe('authenticated');
  });

  it('sem Google no app (Expo Go) explica e mantém o e-mail', async () => {
    const deps = fakeDependencies();
    deps.google.signIn.mockRejectedValueOnce(
      new DomainError('GOOGLE_UNAVAILABLE', 'Entrar com Google só funciona no app instalado.'),
    );
    await renderWithProviders(<WelcomeScreen />, deps);
    await fireEvent.press(screen.getByText('Continuar com Google'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Entrar com Google só funciona no app instalado.',
    );
    expect(screen.getByText('Entrar com e-mail')).toBeOnTheScreen();
  });
});
