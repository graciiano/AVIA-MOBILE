import { fireEvent, screen } from '@testing-library/react-native';

import { aUser, fakeDependencies } from '@/application/testing/fakes';
import type { LedgerEntry } from '@/domain/entities/Earnings';

import { renderWithProviders } from '../../testing/render';
import { CourierEarningsScreen } from './CourierEarningsScreen';

const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).toISOString();

const entry = (id: string, type: string, amount: number, createdAt: string): LedgerEntry => ({
  id,
  type,
  amount,
  description: 'Pedido AV-1001',
  orderId: 'o1',
  createdAt,
});

// Mais recentes primeiro, como a API devolve.
const entries = [
  entry('e1', 'TIP', 3, at(11)),
  entry('e2', 'DELIVERY_FEE', 7.5, at(11)),
  entry('e3', 'CASH_COLLECTED', -32, at(11)),
  entry('e4', 'DELIVERY_FEE', 6, at(8)),
  entry('e5', 'DELIVERY_FEE', 5, at(2)),
  entry('e6', 'DELIVERY_FEE', 9, new Date(2026, 10, 28, 10).toISOString()),
];

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date(2026, 11, 11, 15), advanceTimers: true });
});

afterEach(() => jest.useRealTimers());

describe('ganhos e extrato (G12, RN 8)', () => {
  it('mostra os totais por período, os lançamentos e o saldo a acertar', async () => {
    const deps = fakeDependencies({
      user: aUser(['COURIER']),
      statement: { balance: -5, entries },
    });
    await renderWithProviders(<CourierEarningsScreen />, deps);

    expect(await screen.findByLabelText('Ganhos: R$ 10,50')).toBeOnTheScreen();
    expect(screen.getByText('1 corrida')).toBeOnTheScreen();
    expect(screen.getByText('Gorjetas R$ 3,00')).toBeOnTheScreen();
    expect(screen.getByText('Recebido em dinheiro: R$ 32,00')).toBeOnTheScreen();
    expect(screen.getByText('Gorjeta')).toBeOnTheScreen();
    expect(screen.getByText('− R$ 32,00')).toBeOnTheScreen();
    expect(screen.getByText('A repassar à AVIA')).toBeOnTheScreen();
    expect(screen.getByText('R$ 5,00')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Semana'));
    expect(screen.getByLabelText('Ganhos: R$ 16,50')).toBeOnTheScreen();
    expect(screen.getByText('2 corridas')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Mês'));
    expect(screen.getByLabelText('Ganhos: R$ 21,50')).toBeOnTheScreen();
    expect(screen.getByText('3 corridas')).toBeOnTheScreen();
  });

  it('busca mais páginas até sair do período e para no mês anterior', async () => {
    const many = Array.from({ length: 150 }, (_, index) =>
      entry(`f${index}`, 'DELIVERY_FEE', 1, at(10)),
    );
    const deps = fakeDependencies({
      user: aUser(['COURIER']),
      statement: { balance: 150, entries: [...many, ...entries.slice(5)] },
    });
    await renderWithProviders(<CourierEarningsScreen />, deps);

    await fireEvent.press(await screen.findByText('Mês'));

    expect(deps.earnings.statement).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Ganhos: R$ 150,00')).toBeOnTheScreen();
    expect(screen.getByText('A receber')).toBeOnTheScreen();
  });

  it('sem lançamentos no período, avisa', async () => {
    const deps = fakeDependencies({
      user: aUser(['COURIER']),
      statement: { balance: 0, entries: [] },
    });
    await renderWithProviders(<CourierEarningsScreen />, deps);

    expect(await screen.findByText('Nada neste período.')).toBeOnTheScreen();
  });
});
