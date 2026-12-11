import { inPeriod, periodStart, summarize, type LedgerEntry } from './Earnings';

const entry = (type: string, amount: number, createdAt: string): LedgerEntry => ({
  id: `${type}-${createdAt}`,
  type,
  amount,
  description: 'Pedido AV-1',
  orderId: 'o1',
  createdAt,
});

describe('ganhos do entregador (RN 8)', () => {
  // Quinta-feira, 11/12/2026, 15h no fuso do aparelho.
  const now = new Date(2026, 11, 11, 15).getTime();

  it('começa o dia à meia-noite, a semana na segunda e o mês no dia 1', () => {
    expect(new Date(periodStart('today', now))).toEqual(new Date(2026, 11, 11));
    expect(new Date(periodStart('week', now))).toEqual(new Date(2026, 11, 7));
    expect(new Date(periodStart('month', now))).toEqual(new Date(2026, 11, 1));
  });

  it('soma corridas, gorjetas e ajustes; o dinheiro recebido fica à parte', () => {
    const entries = [
      entry('DELIVERY_FEE', 7.5, new Date(2026, 11, 11, 10).toISOString()),
      entry('TIP', 3, new Date(2026, 11, 11, 10).toISOString()),
      entry('CASH_COLLECTED', -32, new Date(2026, 11, 11, 10).toISOString()),
      entry('ADJUSTMENT', -1.1, new Date(2026, 11, 9, 10).toISOString()),
      entry('PAYOUT', -50, new Date(2026, 11, 8, 10).toISOString()),
    ];

    expect(summarize(inPeriod(entries, 'today', now))).toEqual({
      earned: 10.5,
      tips: 3,
      rides: 1,
      cashCollected: 32,
    });
    expect(summarize(inPeriod(entries, 'week', now)).earned).toBe(9.4);
  });
});
