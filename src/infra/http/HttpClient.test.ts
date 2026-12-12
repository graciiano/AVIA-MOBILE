import { CLIENT_ERROR_CODES, isDomainError } from '@/domain/errors/DomainError';
import type { Tokens, TokenStore } from '@/domain/ports';

import { HttpClient } from './HttpClient';

function memoryTokens(initial: Tokens | null): TokenStore & { value: () => Tokens | null } {
  let tokens = initial;
  return {
    load: async () => tokens,
    save: async (next) => {
      tokens = next;
    },
    clear: async () => {
      tokens = null;
    },
    value: () => tokens,
  };
}

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const authDto = (n: number) => ({
  accessToken: `access-${n}`,
  refreshToken: `refresh-${n}`,
  tokenType: 'Bearer',
  expiresIn: 900,
  user: {},
  newUser: false,
});

/** API falsa: aceita só o access token válido; conta quantas trocas de refresh houve. */
function fakeApi() {
  let valid = 'access-1';
  let refreshes = 0;
  const fetchFn = jest.fn(async (url: string, init: RequestInit) => {
    const path = url.replace('http://api.test/api/v1', '');
    const headers = init.headers as Record<string, string>;
    if (path === '/auth/refresh') {
      const { refreshToken } = JSON.parse(String(init.body));
      if (refreshToken !== `refresh-${refreshes + 1}`) return json(401, { code: 'INVALID' });
      refreshes += 1;
      valid = `access-${refreshes + 1}`;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json(200, authDto(refreshes + 1));
    }
    if (headers.Authorization !== `Bearer ${valid}`) return json(401);
    return json(200, { path });
  });
  return {
    fetchFn,
    expire: () => {
      valid = 'outro';
    },
    rotate: () => {
      valid = `access-${refreshes + 2}`;
    },
    refreshes: () => refreshes,
  };
}

const makeClient = (api: ReturnType<typeof fakeApi>, tokens: TokenStore, onExpired = jest.fn()) =>
  new HttpClient({
    baseUrl: 'http://api.test',
    tokens,
    deviceId: async () => 'device-1',
    fetch: api.fetchFn as unknown as typeof fetch,
    onSessionExpired: onExpired,
  });

describe('HttpClient', () => {
  it('manda o Bearer e devolve o JSON', async () => {
    const api = fakeApi();
    const client = makeClient(
      api,
      memoryTokens({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );
    await expect(client.get('/me')).resolves.toEqual({ path: '/me' });
  });

  it('dois 401 ao mesmo tempo geram um único refresh', async () => {
    const api = fakeApi();
    api.rotate();
    const tokens = memoryTokens({ accessToken: 'access-1', refreshToken: 'refresh-1' });
    const client = makeClient(api, tokens);

    const results = await Promise.all([
      client.get('/me'),
      client.get('/stores'),
      client.get('/me'),
    ]);

    expect(results).toEqual([{ path: '/me' }, { path: '/stores' }, { path: '/me' }]);
    expect(api.refreshes()).toBe(1);
    expect(tokens.value()).toEqual({ accessToken: 'access-2', refreshToken: 'refresh-2' });
  });

  it('refresh recusado apaga os tokens, avisa que a sessão acabou e erra com UNAUTHENTICATED', async () => {
    const api = fakeApi();
    api.expire();
    const tokens = memoryTokens({ accessToken: 'access-1', refreshToken: 'velho' });
    const onExpired = jest.fn();
    const client = makeClient(api, tokens, onExpired);

    const error = await client.get('/me').catch((e: unknown) => e);

    expect(isDomainError(error, CLIENT_ERROR_CODES.unauthenticated)).toBe(true);
    expect(tokens.value()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('sem rede vira erro NETWORK e mantém os tokens', async () => {
    const tokens = memoryTokens({ accessToken: 'access-1', refreshToken: 'refresh-1' });
    const client = new HttpClient({
      baseUrl: 'http://api.test',
      tokens,
      deviceId: async () => 'device-1',
      fetch: jest.fn(async () => {
        throw new TypeError('Network request failed');
      }) as unknown as typeof fetch,
    });

    const error = await client.get('/me').catch((e: unknown) => e);

    expect(isDomainError(error, CLIENT_ERROR_CODES.network)).toBe(true);
    expect(tokens.value()).not.toBeNull();
  });

  it('lê o problem+json: código, mensagem e Retry-After', async () => {
    const client = new HttpClient({
      baseUrl: 'http://api.test',
      tokens: memoryTokens(null),
      deviceId: async () => 'device-1',
      fetch: jest.fn(
        async () =>
          new Response(JSON.stringify({ code: 'TOO_MANY_ATTEMPTS' }), {
            status: 429,
            headers: { 'Retry-After': '120' },
          }),
      ) as unknown as typeof fetch,
    });

    const error = await client
      .post('/auth/email/code', { email: 'a@b.c' }, { auth: false })
      .catch((e: unknown) => e);

    expect(error).toMatchObject({
      code: 'TOO_MANY_ATTEMPTS',
      retryAfter: 120,
      message: 'Muitas tentativas. Tente de novo em 2 min.',
    });
  });

  it('não escreve token em log', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation(() => undefined),
    );
    const api = fakeApi();
    api.rotate();
    const client = makeClient(
      api,
      memoryTokens({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );
    await client.get('/me');
    api.expire();
    await client.get('/me').catch(() => undefined);

    const logged = spies
      .flatMap((spy) => spy.mock.calls.flat())
      .map(String)
      .join(' ');
    expect(logged).not.toMatch(/access-|refresh-/);
    spies.forEach((spy) => spy.mockRestore());
  });

  it('chamada sem resposta para no tempo limite com erro de rede, sem ficar presa', async () => {
    jest.useFakeTimers();
    const hanging = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) =>
          init.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    );
    const client = new HttpClient({
      baseUrl: 'http://api.test',
      tokens: memoryTokens(null),
      deviceId: async () => 'device-1',
      fetch: hanging as unknown as typeof fetch,
      timeoutMs: 1_000,
    });
    const call = client.get('/stores', { auth: false }).catch((error: unknown) => error);
    await jest.advanceTimersByTimeAsync(1_000);
    const error = await call;
    jest.useRealTimers();
    expect(isDomainError(error) && error.code).toBe(CLIENT_ERROR_CODES.network);
    expect(isDomainError(error) && error.message).toBe(
      'O servidor demorou para responder. Tente de novo.',
    );
  });
});
