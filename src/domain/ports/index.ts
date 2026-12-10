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

export type EmailCodeSent = { expiresIn: number; resendIn: number };

/** Dados do primeiro acesso (422 SIGNUP_DATA_REQUIRED), enviados com o mesmo código. */
export type SignupData = { name: string; phone: string; termsVersion: string };

export type AuthResult = { tokens: Tokens; user: User; newUser: boolean };

/** Login sem senha (RN 2.0). */
export interface AuthRepository {
  requestEmailCode(email: string): Promise<EmailCodeSent>;
  verifyEmailCode(input: { email: string; code: string; signup?: SignupData }): Promise<AuthResult>;
}
