/** Ganhos e extrato do entregador (`GET /couriers/me/statement`, RN 8 e RN 17). */

export type LedgerEntryType =
  'DELIVERY_FEE' | 'TIP' | 'CASH_COLLECTED' | 'PAYOUT' | 'ADJUSTMENT' | 'REVERSAL' | (string & {});

export type LedgerEntry = {
  id: string;
  type: LedgerEntryType;
  /** Positivo: crédito para o entregador; negativo: débito. */
  amount: number;
  description: string;
  orderId: string | null;
  createdAt: string;
};

export type Statement = {
  /** Positivo: a AVIA deve ao entregador; negativo: ele deve repassar à AVIA (dinheiro recebido). */
  balance: number;
  entries: LedgerEntry[];
  total: number;
};

export type EarningsPeriod = 'today' | 'week' | 'month';

export const PERIOD_LABELS: Record<EarningsPeriod, string> = {
  today: 'Hoje',
  week: 'Semana',
  month: 'Mês',
};

export const ENTRY_LABELS: Record<string, string> = {
  DELIVERY_FEE: 'Corrida',
  TIP: 'Gorjeta',
  CASH_COLLECTED: 'Dinheiro recebido',
  PAYOUT: 'Repasse',
  ADJUSTMENT: 'Ajuste',
  REVERSAL: 'Estorno',
};

export const entryLabel = (type: string) => ENTRY_LABELS[type] ?? 'Lançamento';

/** Início do período no fuso do aparelho; a semana começa na segunda. */
export function periodStart(period: EarningsPeriod, now: number): number {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  if (period === 'week') date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  if (period === 'month') date.setDate(1);
  return date.getTime();
}

export const inPeriod = (entries: LedgerEntry[], period: EarningsPeriod, now: number) => {
  const start = periodStart(period, now);
  return entries.filter((entry) => new Date(entry.createdAt).getTime() >= start);
};

/** O que entra como ganho: corridas, gorjetas (100% do entregador, RN 8), ajustes e estornos. */
const EARNING_TYPES = new Set(['DELIVERY_FEE', 'TIP', 'ADJUSTMENT', 'REVERSAL']);

export type EarningsSummary = {
  earned: number;
  tips: number;
  rides: number;
  /** Dinheiro recebido dos clientes no período (fica com o entregador e entra no saldo a acertar). */
  cashCollected: number;
};

const cents = (value: number) => Math.round(value * 100) / 100;

export function summarize(entries: LedgerEntry[]): EarningsSummary {
  let earned = 0;
  let tips = 0;
  let rides = 0;
  let cashCollected = 0;
  for (const entry of entries) {
    if (EARNING_TYPES.has(entry.type)) earned += entry.amount;
    if (entry.type === 'TIP') tips += entry.amount;
    if (entry.type === 'DELIVERY_FEE') rides += 1;
    if (entry.type === 'CASH_COLLECTED') cashCollected -= entry.amount;
  }
  return { earned: cents(earned), tips: cents(tips), rides, cashCollected: cents(cashCollected) };
}
