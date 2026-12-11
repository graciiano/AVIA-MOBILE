import { act, screen, userEvent } from '@testing-library/react-native';

import { aUser, fakeDependencies } from '@/application/testing/fakes';
import { DomainError } from '@/domain/errors/DomainError';

import { renderWithProviders } from '../../testing/render';
import { EmailLoginScreen } from './EmailLoginScreen';

jest.useFakeTimers();

const setup = async (deps = fakeDependencies()) => {
  const view = await renderWithProviders(<EmailLoginScreen />, deps);
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  return { ...view, user };
};

async function askCode(user: ReturnType<typeof userEvent.setup>, email = 'ana@exemplo.com') {
  await user.type(screen.getByLabelText('E-mail'), email);
  await user.press(screen.getByRole('button', { name: 'Receber código' }));
}

describe('EmailLoginScreen', () => {
  it('e-mail inválido não chama a API', async () => {
    const { user, deps } = await setup();
    await askCode(user, 'ana@exemplo');
    expect(screen.getByRole('alert')).toHaveTextContent('Digite um e-mail válido.');
    expect(deps.auth.requestEmailCode).not.toHaveBeenCalled();
  });

  it('202: pede o código e entra com 6 dígitos', async () => {
    const { user, deps, store } = await setup();
    await askCode(user);

    expect(await screen.findByRole('header', { name: 'Digite o código' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Reenviar em 60 s' })).toBeDisabled();

    await user.type(screen.getByLabelText('Código de acesso'), '123456');

    expect(deps.auth.verifyEmailCode).toHaveBeenCalledWith({
      email: 'ana@exemplo.com',
      code: '123456',
      signup: undefined,
    });
    expect(store.getState().session.status).toBe('authenticated');
    expect(deps.current().tokens).toEqual({ accessToken: 'novo-a', refreshToken: 'novo-r' });
  });

  it('libera o reenvio depois do resendIn', async () => {
    const { user, deps } = await setup();
    await askCode(user);
    for (let second = 0; second < 61; second += 1) {
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
    }
    await user.press(screen.getByRole('button', { name: 'Reenviar código' }));
    expect(deps.auth.requestEmailCode).toHaveBeenCalledTimes(2);
  });

  it('código errado mostra o erro da API e não abre sessão', async () => {
    const deps = fakeDependencies();
    deps.auth.verifyEmailCode.mockRejectedValueOnce(
      new DomainError('INVALID_CODE', 'Código inválido ou expirado.'),
    );
    const { user, store } = await setup(deps);
    await askCode(user);
    await user.type(await screen.findByLabelText('Código de acesso'), '000000');

    expect(screen.getByRole('alert')).toHaveTextContent('Código inválido ou expirado.');
    expect(store.getState().session.status).not.toBe('authenticated');
  });

  it('429: mostra a espera e bloqueia o botão', async () => {
    const deps = fakeDependencies();
    deps.auth.requestEmailCode.mockRejectedValueOnce(
      new DomainError('RATE_LIMITED', 'Muitas tentativas. Tente de novo em 2 min.', 120),
    );
    const { user } = await setup(deps);
    await askCode(user);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Muitas tentativas. Tente de novo em 2 min.',
    );
    expect(screen.getByRole('button', { name: 'Aguarde 120 s' })).toBeDisabled();
  });

  it('429 do reenvio (< 1 min): o código anterior já está no e-mail, então vai para a digitação', async () => {
    const deps = fakeDependencies();
    deps.auth.requestEmailCode.mockRejectedValueOnce(
      new DomainError('RATE_LIMITED', 'Muitas tentativas. Tente de novo em 45 s.', 45),
    );
    const { user } = await setup(deps);
    await askCode(user);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Já enviamos um código para este e-mail há pouco. Use o último que chegou.',
    );
    expect(screen.queryByLabelText('E-mail')).toBeNull();
  });

  it('422: pede cadastro e reenvia o mesmo código com nome, telefone e termos', async () => {
    const deps = fakeDependencies({ user: aUser(['CUSTOMER']) });
    deps.auth.verifyEmailCode.mockRejectedValueOnce(
      new DomainError('SIGNUP_DATA_REQUIRED', 'Complete o cadastro.'),
    );
    const { user, store } = await setup(deps);
    await askCode(user);
    await user.type(await screen.findByLabelText('Código de acesso'), '654321');

    expect(await screen.findByRole('header', { name: 'Complete seu cadastro' })).toBeOnTheScreen();
    const submit = screen.getByRole('button', { name: 'Criar conta e entrar' });
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText('Nome completo'), 'Ana Souza');
    await user.type(screen.getByLabelText('Celular'), '31999990000');
    expect(screen.getByLabelText('Celular')).toHaveDisplayValue('(31) 99999-0000');
    await user.press(
      screen.getByRole('checkbox', {
        name: 'Li e aceito os termos de uso e a política de privacidade',
      }),
    );
    await user.press(submit);

    expect(deps.auth.verifyEmailCode).toHaveBeenLastCalledWith({
      email: 'ana@exemplo.com',
      code: '654321',
      signup: { name: 'Ana Souza', phone: '5531999990000', termsVersion: '1.0' },
    });
    expect(store.getState().session).toMatchObject({ status: 'authenticated', mode: 'cliente' });
  });

  it('telefone inválido no cadastro é barrado antes da API', async () => {
    const deps = fakeDependencies();
    deps.auth.verifyEmailCode.mockRejectedValueOnce(
      new DomainError('SIGNUP_DATA_REQUIRED', 'Complete o cadastro.'),
    );
    const { user } = await setup(deps);
    await askCode(user);
    await user.type(await screen.findByLabelText('Código de acesso'), '654321');
    await user.type(await screen.findByLabelText('Nome completo'), 'Ana');
    await user.type(screen.getByLabelText('Celular'), '3199');
    await user.press(screen.getByRole('checkbox', { name: /Li e aceito/ }));
    await user.press(screen.getByRole('button', { name: 'Criar conta e entrar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Digite um celular com DDD.');
    expect(deps.auth.verifyEmailCode).toHaveBeenCalledTimes(1);
  });
});
