import type { Membership, StaffOrder } from '@/domain/entities/StaffOrder';
import type { StoreOrderRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

type Money = number | string | null | undefined;
const money = (value: Money) => (value === null || value === undefined ? null : Number(value));

type OrderDto = Omit<
  StaffOrder,
  'items' | 'subtotal' | 'deliveryFee' | 'total' | 'changeFor' | 'deliveryAddress'
> & {
  items: {
    name: string;
    quantity: number;
    total: Money;
    notes?: string | null;
    options?: { groupName: string; name: string; quantity: number }[] | null;
  }[];
  subtotal: Money;
  deliveryFee: Money;
  total: Money;
  changeFor?: Money;
  deliveryAddress?: {
    street: string;
    number?: string | null;
    complement?: string | null;
    district?: string | null;
    reference?: string | null;
  } | null;
};

const toOrder = (dto: OrderDto): StaffOrder => ({
  id: dto.id,
  code: dto.code,
  type: dto.type,
  status: dto.status,
  items: dto.items.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    total: money(item.total) ?? 0,
    notes: item.notes ?? null,
    options: (item.options ?? []).map((option) => ({
      groupName: option.groupName,
      name: option.name,
      quantity: option.quantity,
    })),
  })),
  subtotal: money(dto.subtotal) ?? 0,
  deliveryFee: money(dto.deliveryFee) ?? 0,
  total: money(dto.total) ?? 0,
  paymentMethod: dto.paymentMethod,
  changeFor: money(dto.changeFor),
  notes: dto.notes ?? null,
  customerName: dto.customerName ?? null,
  customerPhone: dto.customerPhone ?? null,
  deliveryAddress: dto.deliveryAddress
    ? {
        street: dto.deliveryAddress.street,
        number: dto.deliveryAddress.number ?? null,
        complement: dto.deliveryAddress.complement ?? null,
        district: dto.deliveryAddress.district ?? null,
        reference: dto.deliveryAddress.reference ?? null,
      }
    : null,
  placedAt: dto.placedAt ?? null,
  acceptedAt: dto.acceptedAt ?? null,
  readyAt: dto.readyAt ?? null,
});

const orders = (storeId: string) => `/store/stores/${storeId}/orders`;

export class HttpStoreOrderRepository implements StoreOrderRepository {
  constructor(private readonly http: HttpClient) {}

  memberships(): Promise<Membership[]> {
    return this.http.get<Membership[]>('/store/memberships');
  }

  async active(storeId: string): Promise<StaffOrder[]> {
    const page = await this.http.get<{ items: OrderDto[] }>(`${orders(storeId)}?size=100`);
    return page.items.map(toOrder);
  }

  async accept(storeId: string, orderId: string): Promise<StaffOrder> {
    return toOrder(await this.http.post<OrderDto>(`${orders(storeId)}/${orderId}/accept`));
  }

  async reject(storeId: string, orderId: string, reason: string): Promise<StaffOrder> {
    return toOrder(
      await this.http.post<OrderDto>(`${orders(storeId)}/${orderId}/reject`, { reason }),
    );
  }

  async ready(storeId: string, orderId: string): Promise<StaffOrder> {
    return toOrder(await this.http.post<OrderDto>(`${orders(storeId)}/${orderId}/ready`));
  }

  async handOver(storeId: string, orderId: string): Promise<StaffOrder> {
    return toOrder(await this.http.post<OrderDto>(`${orders(storeId)}/${orderId}/hand-over`));
  }
}
