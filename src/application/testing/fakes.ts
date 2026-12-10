import type { AppMode } from '@/domain/entities/AppMode';
import type { Role, User } from '@/domain/entities/User';
import type { Tokens } from '@/domain/ports';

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
  options: { tokens?: Tokens | null; user?: User; lastMode?: AppMode | null } = {},
) {
  let tokens: Tokens | null = options.tokens ?? null;
  let lastMode: AppMode | null = options.lastMode ?? null;
  const deps = {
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
    },
  } satisfies Dependencies;
  return { ...deps, current: () => ({ tokens, lastMode }) };
}
