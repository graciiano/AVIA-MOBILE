import type {
  AuthRepository,
  PreferenceStore,
  SessionRepository,
  TokenStore,
} from '@/domain/ports';

/** Portas que os casos de uso usam. A infra entrega as implementações (src/infra/container.ts). */
export type Dependencies = {
  auth: AuthRepository;
  session: SessionRepository;
  tokens: TokenStore;
  preferences: PreferenceStore;
};
