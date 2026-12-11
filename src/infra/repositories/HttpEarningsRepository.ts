import type { LedgerEntry, Statement } from '@/domain/entities/Earnings';
import type { EarningsRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

type EntryDto = Omit<LedgerEntry, 'amount' | 'orderId'> & {
  amount: number | string;
  orderId?: string | null;
};

type StatementDto = { balance: number | string; items: EntryDto[]; total: number };

export class HttpEarningsRepository implements EarningsRepository {
  constructor(private readonly http: HttpClient) {}

  async statement(page: number, size: number): Promise<Statement> {
    const dto = await this.http.get<StatementDto>(
      `/couriers/me/statement?page=${page}&size=${size}`,
    );
    return {
      balance: Number(dto.balance),
      total: dto.total,
      entries: dto.items.map((item) => ({
        id: item.id,
        type: item.type,
        amount: Number(item.amount),
        description: item.description,
        orderId: item.orderId ?? null,
        createdAt: item.createdAt,
      })),
    };
  }
}
