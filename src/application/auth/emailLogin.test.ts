import { makeStore } from '../store';
import { aUser, fakeDependencies } from '../testing/fakes';
import { requestEmailCode, verifyEmailCode } from './emailLogin';

describe('login por e-mail', () => {
  it('limpa espaços do e-mail e devolve os prazos', async () => {
    const deps = fakeDependencies();
    const store = makeStore(deps);
    const result = await store.dispatch(requestEmailCode('  ana@exemplo.com '));
    expect(deps.auth.requestEmailCode).toHaveBeenCalledWith('ana@exemplo.com');
    expect(result.payload).toEqual({ expiresIn: 600, resendIn: 60 });
  });

  it('código certo guarda os tokens e abre a sessão no modo do papel', async () => {
    const deps = fakeDependencies({ user: aUser(['COURIER']) });
    const store = makeStore(deps);
    const result = await store.dispatch(verifyEmailCode({ email: 'a@b.co', code: '123456' }));
    expect(result.payload).toEqual({ newUser: false });
    expect(store.getState().session).toMatchObject({ status: 'authenticated', mode: 'entregador' });
  });
});
