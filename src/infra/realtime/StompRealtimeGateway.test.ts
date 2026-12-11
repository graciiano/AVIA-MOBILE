import { createStompGateway, websocketUrl, type StompConfig } from './StompRealtimeGateway';

function fakeClient() {
  let config!: StompConfig;
  const subscriptions: { destination: string; callback: (m: { body: string }) => void }[] = [];
  const client = {
    activate: jest.fn(),
    deactivate: jest.fn(async () => undefined),
    subscribe: jest.fn((destination: string, callback: (m: { body: string }) => void) => {
      const entry = { destination, callback };
      subscriptions.push(entry);
      return { unsubscribe: jest.fn(() => subscriptions.splice(subscriptions.indexOf(entry), 1)) };
    }),
  };
  return {
    client,
    subscriptions,
    create: (c: StompConfig) => {
      config = c;
      return client;
    },
    config: () => config,
  };
}

describe('gateway STOMP', () => {
  it('manda o Bearer no CONNECT e re-assina tudo ao reconectar', async () => {
    const fake = fakeClient();
    const gateway = createStompGateway({
      url: 'ws://api/ws',
      getAuthorization: async () => 'Bearer jwt',
      createClient: fake.create,
    });
    const received: unknown[] = [];
    gateway.subscribe('/user/queue/orders/o1', (payload) => received.push(payload));
    gateway.start();
    expect(gateway.status()).toBe('connecting');

    const headers = { connectHeaders: {} as Record<string, string> };
    await fake.config().beforeConnect(headers);
    expect(headers.connectHeaders).toEqual({ Authorization: 'Bearer jwt' });

    fake.config().onConnect();
    expect(gateway.status()).toBe('connected');
    fake.subscriptions[0]!.callback({ body: '{"type":"STATUS_CHANGED","to":"PREPARING"}' });
    fake.subscriptions[0]!.callback({ body: 'não é json' });
    expect(received).toEqual([{ type: 'STATUS_CHANGED', to: 'PREPARING' }]);

    fake.config().onWebSocketClose();
    expect(gateway.status()).toBe('reconnecting');
    fake.config().onConnect();
    expect(fake.client.subscribe).toHaveBeenCalledTimes(2);
  });

  it('cancelar a assinatura e parar', async () => {
    const fake = fakeClient();
    const gateway = createStompGateway({
      url: 'ws://api/ws',
      getAuthorization: async () => null,
      createClient: fake.create,
    });
    gateway.start();
    fake.config().onConnect();
    const stop = gateway.subscribe('/user/queue/orders/o1', () => undefined);
    expect(fake.subscriptions).toHaveLength(1);
    stop();
    expect(fake.subscriptions).toHaveLength(0);
    await gateway.stop();
    expect(gateway.status()).toBe('idle');
    expect(fake.client.deactivate).toHaveBeenCalled();
  });

  it('monta a URL do WebSocket a partir da API', () => {
    expect(websocketUrl('http://10.0.2.2:8080')).toBe('ws://10.0.2.2:8080/ws');
    expect(websocketUrl('https://api.avia.app')).toBe('wss://api.avia.app/ws');
  });
});
