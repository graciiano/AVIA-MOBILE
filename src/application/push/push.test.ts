import { signOut } from '../session/sessionSlice';
import { makeStore } from '../store';
import { fakeDependencies } from '../testing/fakes';
import { enablePush, listenPush } from './pushSlice';

const tokens = { accessToken: 'a1', refreshToken: 'r1' };

describe('push', () => {
  it('sem pedir: com permissão já dada registra o token uma vez só', async () => {
    const deps = fakeDependencies({ tokens, pushPermission: 'granted' });
    const store = makeStore(deps);
    await store.dispatch(enablePush({ ask: false }));
    await store.dispatch(enablePush({ ask: false }));
    expect(deps.devices.register).toHaveBeenCalledTimes(1);
    expect(deps.devices.register).toHaveBeenCalledWith('fcm-1', 'ANDROID');
    expect(store.getState().push.permission).toBe('granted');
  });

  it('sem pedir e sem permissão: não abre o pedido do sistema nem registra', async () => {
    const deps = fakeDependencies({ tokens });
    const store = makeStore(deps);
    await store.dispatch(enablePush({ ask: false }));
    expect(deps.push.requestPermission).not.toHaveBeenCalled();
    expect(deps.devices.register).not.toHaveBeenCalled();
    expect(store.getState().push.permission).toBe('undetermined');
  });

  it('recusar no pedido do sistema deixa o app seguir sem push', async () => {
    const deps = fakeDependencies({ tokens, allowPush: false });
    const store = makeStore(deps);
    await store.dispatch(enablePush({ ask: true }));
    expect(store.getState().push.permission).toBe('denied');
    expect(deps.devices.register).not.toHaveBeenCalled();
  });

  it('aceitar registra; falha da API não quebra', async () => {
    const deps = fakeDependencies({ tokens });
    deps.devices.register.mockRejectedValueOnce(new Error('rede'));
    const store = makeStore(deps);
    await store.dispatch(enablePush({ ask: true }));
    expect(store.getState().push.permission).toBe('granted');
    expect(deps.current().pushToken).toBeNull();
  });

  it('logout tira o token da API antes de encerrar a sessão', async () => {
    const deps = fakeDependencies({ tokens, pushPermission: 'granted' });
    const store = makeStore(deps);
    await store.dispatch(enablePush({ ask: false }));
    await store.dispatch(signOut());
    expect(deps.devices.unregister).toHaveBeenCalledWith('fcm-1');
    expect(deps.devices.unregister.mock.invocationCallOrder[0]).toBeLessThan(
      deps.session.logout.mock.invocationCallOrder[0],
    );
    expect(deps.current().pushToken).toBeNull();
  });

  it('notificação que abriu o app e toque depois chegam ao ouvinte; troca de token registra', async () => {
    const deps = fakeDependencies({ tokens, initialOpened: { orderId: 'o-1' } });
    const store = makeStore(deps);
    const opened: unknown[] = [];
    const stop = await store.dispatch(listenPush((data) => opened.push(data))).unwrap();
    deps.emitOpened({ orderId: 'o-2' });
    deps.emitToken('fcm-2');
    await new Promise((resolve) => setImmediate(resolve));
    expect(opened).toEqual([{ orderId: 'o-1' }, { orderId: 'o-2' }]);
    expect(deps.devices.register).toHaveBeenCalledWith('fcm-2', 'ANDROID');
    stop();
  });
});
