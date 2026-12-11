import { acceptSecondsLeft, formatCountdown, needsAlert, ordersInTab } from './StaffOrder';
import type { StaffOrder } from './StaffOrder';

const order = (status: StaffOrder['status'], id = status): StaffOrder =>
  ({ id, status, items: [], placedAt: null }) as unknown as StaffOrder;

describe('fila da loja (RN 6.2, RN 13)', () => {
  it('conta 5 minutos para aceitar a partir do pedido feito', () => {
    const placedAt = '2026-12-11T12:00:00Z';
    const now = new Date('2026-12-11T12:01:30Z').getTime();
    expect(acceptSecondsLeft({ placedAt }, now)).toBe(210);
    expect(formatCountdown(210)).toBe('3:30');
    expect(acceptSecondsLeft({ placedAt }, now + 10 * 60_000)).toBe(0);
  });

  it('separa os pedidos nas abas e só alerta com pedido esperando aceite', () => {
    const orders = [
      order('AWAITING_ACCEPTANCE'),
      order('PREPARING'),
      order('AWAITING_COURIER'),
      order('COURIER_TO_STORE'),
      order('OUT_FOR_DELIVERY'),
    ];
    expect(ordersInTab(orders, 'ready').map((o) => o.id)).toEqual([
      'AWAITING_COURIER',
      'COURIER_TO_STORE',
    ]);
    expect(needsAlert(orders)).toBe(true);
    expect(needsAlert(orders.slice(1))).toBe(false);
  });
});
