import { CLIENT_ERROR_CODES, DomainError } from '@/domain/errors/DomainError';

import type { ProblemDto } from './dto';

/** Erro HTTP já lido do problem+json. Fica na infra; a tela recebe `DomainError`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    readonly detail: string | undefined,
    readonly retryAfter: number | undefined,
  ) {
    super(detail ?? `HTTP ${status}`);
    this.name = 'ApiError';
  }

  static fromProblem(status: number, body: unknown, retryAfterHeader?: string | null): ApiError {
    const problem = (body && typeof body === 'object' ? body : {}) as ProblemDto;
    const header = retryAfterHeader ? Number(retryAfterHeader) : undefined;
    const retryAfter = problem.retryAfter ?? (Number.isFinite(header) ? header : undefined);
    return new ApiError(status, problem.code, problem.detail, retryAfter);
  }
}

const FALLBACK: Record<number, string> = {
  400: 'Confira os dados e tente de novo.',
  401: 'Sua sessão expirou. Entre de novo.',
  403: 'Você não tem acesso a isso.',
  404: 'Não encontramos o que você procurou.',
  409: 'Alguém alterou isso antes de você. Atualize e tente de novo.',
  422: 'Não foi possível concluir. Confira os dados.',
};

/** "Tente de novo em 2 min" / "em 30 s". */
export function waitMessage(seconds: number): string {
  if (seconds >= 60) return `Muitas tentativas. Tente de novo em ${Math.ceil(seconds / 60)} min.`;
  return `Muitas tentativas. Tente de novo em ${Math.max(1, Math.round(seconds))} s.`;
}

/** Converte qualquer erro de chamada em `DomainError`, com mensagem em português. */
export function toDomainError(error: unknown): DomainError {
  if (error instanceof DomainError) return error;
  if (!(error instanceof ApiError)) {
    return new DomainError(
      CLIENT_ERROR_CODES.network,
      'Sem conexão com o servidor. Confira a internet e tente de novo.',
    );
  }
  if (error.status === 429) {
    const message = error.retryAfter
      ? waitMessage(error.retryAfter)
      : 'Muitas tentativas. Aguarde um pouco.';
    return new DomainError(error.code ?? CLIENT_ERROR_CODES.rateLimited, message, error.retryAfter);
  }
  const code =
    error.code ??
    (error.status === 401
      ? CLIENT_ERROR_CODES.unauthenticated
      : error.status === 403
        ? CLIENT_ERROR_CODES.forbidden
        : error.status === 404
          ? CLIENT_ERROR_CODES.notFound
          : CLIENT_ERROR_CODES.unexpected);
  const message =
    error.detail ??
    FALLBACK[error.status] ??
    'Algo deu errado do nosso lado. Tente de novo em instantes.';
  return new DomainError(code, message);
}
