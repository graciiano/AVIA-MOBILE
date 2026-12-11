import { routeForNotification } from './notificationRoute';

describe('routeForNotification', () => {
  it('pedido e chat abrem o pedido', () => {
    expect(routeForNotification({ orderId: 'o-1' }, 'cliente')).toBe('/pedido/o-1');
    expect(routeForNotification({ type: 'CHAT', orderId: 'o 2' }, 'loja')).toBe('/pedido/o%202');
  });

  it('oferta de corrida abre o início do entregador', () => {
    expect(routeForNotification({ type: 'OFFER', offerId: 'x' }, 'cliente')).toBe('/entregador');
  });

  it('pedido novo da loja abre a fila, mesmo trazendo orderId', () => {
    expect(
      routeForNotification({ type: 'NEW_ORDER', storeId: 's1', orderId: 'o1' }, 'cliente'),
    ).toBe('/loja');
  });

  it('sem dado conhecido abre o início do modo, ou nada sem modo', () => {
    expect(routeForNotification({}, 'loja')).toBe('/loja');
    expect(routeForNotification({ orderId: 42 }, null)).toBeNull();
  });
});
