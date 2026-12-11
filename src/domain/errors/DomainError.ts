/**
 * Erro de regra de negócio, de entrada inválida ou de sessão. `code` é estável e comparável
 * (o mesmo `code` que a API devolve no problem+json, ou um dos `CLIENT_ERROR_CODES`);
 * `message` é para o usuário, em português.
 */
export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    /** Segundos até poder tentar de novo (limite de tentativas, RN 15). */
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

/** Códigos que o próprio app gera (a API não manda `code` nesses casos). */
export const CLIENT_ERROR_CODES = {
  unauthenticated: 'UNAUTHENTICATED',
  forbidden: 'FORBIDDEN',
  notFound: 'NOT_FOUND',
  rateLimited: 'RATE_LIMITED',
  network: 'NETWORK',
  /** Sem Google Sign-In neste app (Expo Go, simulador sem Play Services). */
  googleUnavailable: 'GOOGLE_UNAVAILABLE',
  unexpected: 'UNEXPECTED',
} as const;

export const isDomainError = (error: unknown, code?: string): error is DomainError =>
  error instanceof DomainError && (code === undefined || error.code === code);
