import type { AppMode } from '../entities/AppMode';
import type { PushData } from '../ports';

const str = (data: PushData, key: string) =>
  typeof data[key] === 'string' && data[key] ? (data[key] as string) : null;

/**
 * Para onde ir ao tocar numa notificação (RN 13). O back manda `orderId` nos pushes de pedido
 * e de chat, `type: OFFER` na oferta de corrida e `type: NEW_ORDER` no pedido novo da loja. Sem dado conhecido, abre o início do modo.
 */
export function routeForNotification(data: PushData, mode: AppMode | null): string | null {
  if (str(data, 'type') === 'OFFER') return '/entregador';
  if (str(data, 'type') === 'NEW_ORDER') return '/loja';
  const orderId = str(data, 'orderId');
  if (orderId) return `/pedido/${encodeURIComponent(orderId)}`;
  return mode ? `/${mode}` : null;
}
