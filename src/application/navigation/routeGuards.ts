import { availableModes } from '@/domain/entities/AppMode';

import type { SessionState } from '../session/sessionSlice';

/**
 * Que grupo de telas está liberado agora. A raiz do Expo Router usa isto no `Stack.Protected`:
 * quando o estado muda (login, logout, troca de modo), a tela que deixou de valer some sozinha.
 * No máximo um grupo vale por vez: assim o roteador sempre sabe para onde ir.
 */
export type RouteGuards = {
  loading: boolean;
  unavailable: boolean;
  auth: boolean;
  cliente: boolean;
  entregador: boolean;
  loja: boolean;
  /** Conta só da equipe interna: o app não tem modo para ela. */
  noAccess: boolean;
  /** Seletor de modo: quem tem mais de um modo e ainda não escolheu (ou pediu para trocar). */
  modeSelect: boolean;
  /** Telas empilhadas sobre o modo ativo (ex.: o pedido aberto por uma notificação). */
  inMode: boolean;
  /** Termos novos para aceitar (RN 15): até aceitar, só esta tela. */
  terms: boolean;
};

export function routeGuards({ status, user, mode, termsVersion }: SessionState): RouteGuards {
  const authenticated = status === 'authenticated' && user !== null;
  const terms = authenticated && termsVersion !== null;
  const signedIn = authenticated && !terms;
  const modes = signedIn ? availableModes(user.roles) : [];
  return {
    loading: status === 'loading',
    unavailable: status === 'unavailable',
    auth: status === 'anonymous',
    cliente: signedIn && mode === 'cliente',
    entregador: signedIn && mode === 'entregador',
    loja: signedIn && mode === 'loja',
    noAccess: signedIn && modes.length === 0,
    modeSelect: signedIn && modes.length > 1 && mode === null,
    inMode: signedIn && mode !== null,
    terms,
  };
}
