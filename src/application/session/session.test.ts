import { CLIENT_ERROR_CODES, DomainError } from '@/domain/errors/DomainError';

import { routeGuards } from '../navigation/routeGuards';
import { makeStore } from '../store';
import { aUser, fakeDependencies } from '../testing/fakes';
import {
  chooseMode,
  modeCleared,
  restoreSession,
  sessionExpired,
  signIn,
  signOut,
} from './sessionSlice';

const tokens = { accessToken: 'a1', refreshToken: 'r1' };

describe('sessão', () => {
  it('sem tokens guardados abre o login', async () => {
    const store = makeStore(fakeDependencies());
    await store.dispatch(restoreSession());
    expect(store.getState().session.status).toBe('anonymous');
  });

  it('com tokens guardados mantém o login e vai direto ao único modo', async () => {
    const deps = fakeDependencies({ tokens, user: aUser(['CUSTOMER']) });
    const store = makeStore(deps);
    await store.dispatch(restoreSession());
    expect(store.getState().session).toMatchObject({ status: 'authenticated', mode: 'cliente' });
  });

  it('com dois papéis abre o seletor; depois lembra o último modo', async () => {
    const deps = fakeDependencies({ tokens, user: aUser(['CUSTOMER', 'COURIER']) });
    const store = makeStore(deps);
    await store.dispatch(restoreSession());
    expect(store.getState().session.mode).toBeNull();

    await store.dispatch(chooseMode('entregador'));
    expect(store.getState().session.mode).toBe('entregador');
    expect(deps.current().lastMode).toBe('entregador');

    const reopened = makeStore(deps);
    await reopened.dispatch(restoreSession());
    expect(reopened.getState().session.mode).toBe('entregador');
  });

  it('não aceita um modo que os papéis não liberam', async () => {
    const store = makeStore(fakeDependencies({ tokens, user: aUser(['CUSTOMER', 'COURIER']) }));
    await store.dispatch(restoreSession());
    await store.dispatch(chooseMode('loja'));
    expect(store.getState().session.mode).toBeNull();
  });

  it('sessão recusada pela API apaga os tokens e volta ao login', async () => {
    const deps = fakeDependencies({ tokens });
    deps.session.me.mockRejectedValueOnce(
      new DomainError(CLIENT_ERROR_CODES.unauthenticated, 'Sua sessão expirou.'),
    );
    const store = makeStore(deps);
    await store.dispatch(restoreSession());
    expect(store.getState().session.status).toBe('anonymous');
    expect(deps.current().tokens).toBeNull();
  });

  it('sem internet mantém os tokens e mostra a tela de indisponível', async () => {
    const deps = fakeDependencies({ tokens });
    deps.session.me.mockRejectedValueOnce(
      new DomainError(CLIENT_ERROR_CODES.network, 'Sem conexão.'),
    );
    const store = makeStore(deps);
    await store.dispatch(restoreSession());
    expect(store.getState().session.status).toBe('unavailable');
    expect(deps.current().tokens).toEqual(tokens);
  });

  it('login guarda os tokens e abre a sessão', async () => {
    const deps = fakeDependencies();
    const store = makeStore(deps);
    await store.dispatch(signIn({ tokens, user: aUser(['STORE_OWNER']) }));
    expect(deps.current().tokens).toEqual(tokens);
    expect(store.getState().session).toMatchObject({ status: 'authenticated', mode: 'loja' });
  });

  it('sair apaga tudo, mesmo sem conseguir falar com a API', async () => {
    const deps = fakeDependencies({ tokens });
    deps.session.logout.mockRejectedValueOnce(new Error('offline'));
    const store = makeStore(deps);
    await store.dispatch(restoreSession());
    await store.dispatch(signOut());
    expect(store.getState().session.status).toBe('anonymous');
    expect(deps.current().tokens).toBeNull();
  });

  it('refresh negado encerra a sessão; trocar de modo só com mais de um', async () => {
    const store = makeStore(fakeDependencies({ tokens, user: aUser(['CUSTOMER']) }));
    await store.dispatch(restoreSession());
    store.dispatch(modeCleared());
    expect(store.getState().session.mode).toBe('cliente');
    store.dispatch(sessionExpired());
    expect(store.getState().session.status).toBe('anonymous');
  });
});

describe('guardas de rota', () => {
  const base = { user: null, mode: null, termsVersion: null } as const;

  it('libera um grupo por vez conforme a sessão', () => {
    expect(routeGuards({ ...base, status: 'loading' })).toMatchObject({
      loading: true,
      auth: false,
    });
    expect(routeGuards({ ...base, status: 'anonymous' })).toMatchObject({
      auth: true,
      cliente: false,
    });
    expect(
      routeGuards({
        status: 'authenticated',
        user: aUser(['CUSTOMER']),
        mode: 'cliente',
        termsVersion: null,
      }),
    ).toMatchObject({ auth: false, cliente: true, loja: false, modeSelect: false, inMode: true });
    expect(
      routeGuards({
        status: 'authenticated',
        user: aUser(['CUSTOMER', 'COURIER']),
        mode: null,
        termsVersion: null,
      }),
    ).toMatchObject({ cliente: false, entregador: false, modeSelect: true, inMode: false });
    expect(
      routeGuards({
        status: 'authenticated',
        user: aUser(['INTERNAL_OPS']),
        mode: null,
        termsVersion: null,
      }),
    ).toMatchObject({ noAccess: true, modeSelect: false });
  });

  it('termos novos travam tudo até o aceite (RN 15)', () => {
    expect(
      routeGuards({
        status: 'authenticated',
        user: aUser(['CUSTOMER', 'COURIER']),
        mode: 'cliente',
        termsVersion: '2.0',
      }),
    ).toMatchObject({ terms: true, cliente: false, inMode: false, modeSelect: false });
  });
});
