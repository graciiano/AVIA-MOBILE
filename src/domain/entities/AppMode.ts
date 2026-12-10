import type { Role } from './User';

/**
 * Modos do app (RN 1 e RN 2). Um único app; a navegação muda conforme o modo escolhido.
 * Equipe interna (INTERNAL_*) não tem modo no app: usa o painel web.
 */
export const APP_MODES = ['cliente', 'entregador', 'loja'] as const;

export type AppMode = (typeof APP_MODES)[number];

export const isAppMode = (value: unknown): value is AppMode =>
  typeof value === 'string' && (APP_MODES as readonly string[]).includes(value);

/** Modos que os papéis da conta liberam, na ordem em que aparecem no seletor. */
export function availableModes(roles: readonly Role[]): AppMode[] {
  const modes: AppMode[] = [];
  if (roles.includes('CUSTOMER')) modes.push('cliente');
  if (roles.includes('COURIER')) modes.push('entregador');
  if (roles.includes('STORE_OWNER') || roles.includes('ATTENDANT')) modes.push('loja');
  return modes;
}

/**
 * Modo em que o app abre: o único disponível, ou o último usado se ainda for permitido.
 * `null` quando o usuário precisa escolher no seletor.
 */
export function resolveMode(roles: readonly Role[], lastUsed: AppMode | null): AppMode | null {
  const modes = availableModes(roles);
  if (modes.length === 1) return modes[0];
  if (lastUsed && modes.includes(lastUsed)) return lastUsed;
  return null;
}
