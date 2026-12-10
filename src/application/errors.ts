import { CLIENT_ERROR_CODES, isDomainError } from '@/domain/errors/DomainError';

/** Erro serializável que os thunks devolvem para a tela. */
export type ErrorState = { code: string; message: string; retryAfter?: number };

export const toErrorState = (error: unknown): ErrorState =>
  isDomainError(error)
    ? { code: error.code, message: error.message, retryAfter: error.retryAfter }
    : { code: CLIENT_ERROR_CODES.unexpected, message: 'Algo deu errado. Tente de novo.' };
