import type { AppMode } from '@/domain/entities/AppMode';
import type { Role, User } from '@/domain/entities/User';
import type { AuthResult, PushData, PushPermission, Tokens } from '@/domain/ports';

import type { Dependencies } from '../dependencies';

export const aUser = (roles: Role[] = ['CUSTOMER'], over: Partial<User> = {}): User => ({
  id: 'u1',
  name: 'Ana',
  email: 'ana@exemplo.com',
  phone: null,
  avatarUrl: null,
  emailVerified: true,
  phoneVerified: false,
  canPlaceOrders: false,
  roles,
  ...over,
});

/** Dependências em memória, para testar casos de uso e telas sem API nem aparelho. */
export function fakeDependencies(
  options: {
    tokens?: Tokens | null;
    user?: User;
    lastMode?: AppMode | null;
    pushPermission?: PushPermission;
    allowPush?: boolean;
    initialOpened?: PushData | null;
  } = {},
) {
  let tokens: Tokens | null = options.tokens ?? null;
  let lastMode: AppMode | null = options.lastMode ?? null;
  let pushToken: string | null = null;
  let permission: PushPermission = options.pushPermission ?? 'undetermined';
  const tokenListeners = new Set<(token: string) => void>();
  const openedListeners = new Set<(data: PushData) => void>();
  const deps = {
    auth: {
      requestEmailCode: jest.fn(async (_email: string) => ({ expiresIn: 600, resendIn: 60 })),
      verifyEmailCode: jest.fn(
        async (_input: { email: string; code: string; signup?: unknown }): Promise<AuthResult> => ({
          tokens: { accessToken: 'novo-a', refreshToken: 'novo-r' },
          user: options.user ?? aUser(),
          newUser: false,
        }),
      ),
      loginWithGoogle: jest.fn(
        async (_input: { idToken: string; termsVersion?: string }): Promise<AuthResult> => ({
          tokens: { accessToken: 'google-a', refreshToken: 'google-r' },
          user: options.user ?? aUser(),
          newUser: false,
        }),
      ),
    },
    google: {
      signIn: jest.fn(
        async (_options?: { silent?: boolean }): Promise<string | null> => 'google-id-token',
      ),
      signOut: jest.fn(async () => undefined),
    },
    session: {
      me: jest.fn(async () => options.user ?? aUser()),
      logout: jest.fn(async () => undefined),
    },
    tokens: {
      load: jest.fn(async () => tokens),
      save: jest.fn(async (next: Tokens) => {
        tokens = next;
      }),
      clear: jest.fn(async () => {
        tokens = null;
      }),
    },
    preferences: {
      getLastMode: jest.fn(async () => lastMode),
      setLastMode: jest.fn(async (mode: AppMode) => {
        lastMode = mode;
      }),
      getPushToken: jest.fn(async () => pushToken),
      setPushToken: jest.fn(async (next: string | null) => {
        pushToken = next;
      }),
    },
    push: {
      permission: jest.fn(async () => permission),
      requestPermission: jest.fn(async () => {
        permission = options.allowPush === false ? 'denied' : 'granted';
        return permission === 'granted';
      }),
      deviceToken: jest.fn(async () => ({ token: 'fcm-1', platform: 'ANDROID' as const })),
      onTokenChange: jest.fn((listener: (token: string) => void) => {
        tokenListeners.add(listener);
        return () => tokenListeners.delete(listener);
      }),
      onOpened: jest.fn((listener: (data: PushData) => void) => {
        openedListeners.add(listener);
        return () => openedListeners.delete(listener);
      }),
      initialOpened: jest.fn(async () => options.initialOpened ?? null),
    },
    location: {
      permission: jest.fn(async () => 'denied' as const),
      requestPermission: jest.fn(async () => 'denied' as const),
      isTracking: jest.fn(async () => false),
      start: jest.fn(async () => undefined),
      stop: jest.fn(async () => undefined),
    },
    devices: {
      register: jest.fn(async (_token: string, _platform: 'ANDROID' | 'IOS') => undefined),
      unregister: jest.fn(async (_token: string) => undefined),
    },
  } satisfies Dependencies;
  return {
    ...deps,
    current: () => ({ tokens, lastMode, pushToken }),
    emitToken: (token: string) => tokenListeners.forEach((listener) => listener(token)),
    emitOpened: (data: PushData) => openedListeners.forEach((listener) => listener(data)),
  };
}
