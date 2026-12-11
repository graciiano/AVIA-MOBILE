/**
 * Formato JSON da API (records de br.com.avia.*.web). Só a infra conhece esses tipos;
 * os repositórios convertem em entidades do domínio.
 *
 * Espelho manual por enquanto: `npm run api:types` gera `schema.generated.ts` do `/v3/api-docs`
 * com a API rodando, e estes tipos passam a ser aliases dele.
 */
import type { Role } from '@/domain/entities/User';

export type MeDto = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  canPlaceOrders: boolean;
  roles: Role[];
  hasPassword?: boolean;
  googleLinked?: boolean | null;
};

/** Resposta de login e de refresh. */
export type AuthDto = {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  /** Segundos de vida do access token. */
  expiresIn: number;
  user: MeDto;
  newUser: boolean;
};

/** application/problem+json (Spring ProblemDetail + propriedades da AVIA). */
export type ProblemDto = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  retryAfter?: number;
};
