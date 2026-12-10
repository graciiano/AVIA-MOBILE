import type { PreferenceStore, SessionRepository, TokenStore } from '@/domain/ports';

/** Portas que os casos de uso usam. A infra entrega as implementações (src/infra/container.ts). */
export type Dependencies = {
  session: SessionRepository;
  tokens: TokenStore;
  preferences: PreferenceStore;
};
