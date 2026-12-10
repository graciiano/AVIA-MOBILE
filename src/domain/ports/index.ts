import type { AppMode } from '../entities/AppMode';
import type { User } from '../entities/User';

/** Par de tokens da API. Só a infra e o armazenamento seguro tocam nisso (RN 15). */
export type Tokens = { accessToken: string; refreshToken: string };

/** Guarda os tokens no armazenamento seguro do sistema (Keychain/Keystore). */
export interface TokenStore {
  load(): Promise<Tokens | null>;
  save(tokens: Tokens): Promise<void>;
  clear(): Promise<void>;
}

/** Preferências do aparelho que não são segredo, mas sobrevivem ao fechar o app. */
export interface PreferenceStore {
  getLastMode(): Promise<AppMode | null>;
  setLastMode(mode: AppMode): Promise<void>;
}

/** Conta logada. */
export interface SessionRepository {
  me(): Promise<User>;
  /** Encerra a sessão deste aparelho na API. Idempotente. */
  logout(): Promise<void>;
}
