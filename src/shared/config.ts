/**
 * Configuração pública do app (variáveis `EXPO_PUBLIC_*`, visíveis no app: nada secreto).
 * O endereço da API fica em `src/infra/config.ts`.
 */
export const config = {
  /** Mesma versão do `TERMS_VERSION` da API, mandada no aceite do primeiro acesso (RN 15). */
  termsVersion: process.env.EXPO_PUBLIC_TERMS_VERSION ?? '1.0',
  /** Página dos termos de uso e da política de privacidade. Vazio: o texto aparece sem link. */
  termsUrl: process.env.EXPO_PUBLIC_TERMS_URL ?? '',
} as const;
