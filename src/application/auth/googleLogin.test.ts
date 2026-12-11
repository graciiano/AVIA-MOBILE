import { DomainError } from '@/domain/errors/DomainError';

import { signOut } from '../session/sessionSlice';
import { makeStore } from '../store';
import { aUser, fakeDependencies } from '../testing/fakes';
import { googleLogin } from './googleLogin';

describe('login com Google', () => {
  it('conta existente entra direto', async () => {
    const deps = fakeDependencies({ user: aUser(['CUSTOMER']) });
    const store = makeStore(deps);
    const result = await store.dispatch(googleLogin()).unwrap();
    expect(result).toEqual({ status: 'signedIn', newUser: false });
    expect(deps.auth.loginWithGoogle).toHaveBeenCalledWith({
      idToken: 'google-id-token',
      termsVersion: undefined,
    });
    expect(store.getState().session.status).toBe('authenticated');
  });

  it('desistir no seletor não chama a API', async () => {
    const deps = fakeDependencies();
    deps.google.signIn.mockResolvedValueOnce(null);
    const store = makeStore(deps);
    expect(await store.dispatch(googleLogin()).unwrap()).toEqual({ status: 'cancelled' });
    expect(deps.auth.loginWithGoogle).not.toHaveBeenCalled();
  });

  it('conta nova: 422 e depois entra com o aceite, sem abrir o seletor de novo', async () => {
    const deps = fakeDependencies();
    deps.auth.loginWithGoogle.mockRejectedValueOnce(
      new DomainError('SIGNUP_DATA_REQUIRED', 'Aceite os termos.'),
    );
    const store = makeStore(deps);
    const first = await store.dispatch(googleLogin());
    expect(first.payload).toMatchObject({ code: 'SIGNUP_DATA_REQUIRED' });

    await store.dispatch(googleLogin({ termsVersion: '1.0' })).unwrap();
    expect(deps.google.signIn).toHaveBeenLastCalledWith({ silent: true });
    expect(deps.auth.loginWithGoogle).toHaveBeenLastCalledWith({
      idToken: 'google-id-token',
      termsVersion: '1.0',
    });
  });

  it('sair também desconecta a conta Google do app', async () => {
    const deps = fakeDependencies({ tokens: { accessToken: 'a', refreshToken: 'r' } });
    const store = makeStore(deps);
    await store.dispatch(signOut());
    expect(deps.google.signOut).toHaveBeenCalled();
  });
});
