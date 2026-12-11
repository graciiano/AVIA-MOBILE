import type {
  CheckoutPreview,
  CheckoutRequest,
  PixCharge,
  PlacedOrder,
} from '@/domain/entities/Order';
import type { OrderPage } from '@/domain/entities/Aftercare';
import type { OrderDetail } from '@/domain/entities/Tracking';
import type { OrderRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

const BASE = '/customer/orders';

/** Resumo do pedido para o checkout e o Pix. */
const toOrder = (dto: PlacedOrder): PlacedOrder => ({
  id: dto.id,
  code: dto.code,
  status: dto.status,
  storeName: dto.storeName,
  type: dto.type,
  total: dto.total,
  paymentMethod: dto.paymentMethod,
  estimatedMinMinutes: dto.estimatedMinMinutes,
  estimatedMaxMinutes: dto.estimatedMaxMinutes,
});

export class HttpOrderRepository implements OrderRepository {
  constructor(private readonly http: HttpClient) {}

  preview(request: CheckoutRequest): Promise<CheckoutPreview> {
    return this.http.post<CheckoutPreview>(`${BASE}/preview`, request);
  }

  async place(request: CheckoutRequest, idempotencyKey: string): Promise<PlacedOrder> {
    return toOrder(
      await this.http.post<PlacedOrder>(BASE, request, {
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    );
  }

  async get(orderId: string): Promise<PlacedOrder> {
    return toOrder(await this.http.get<PlacedOrder>(`${BASE}/${orderId}`));
  }

  pix(orderId: string): Promise<PixCharge> {
    return this.http.get<PixCharge>(`${BASE}/${orderId}/pix`);
  }

  async confirmPayment(orderId: string): Promise<PlacedOrder> {
    return toOrder(await this.http.post<PlacedOrder>(`${BASE}/${orderId}/confirm-payment`));
  }

  async detail(orderId: string): Promise<OrderDetail> {
    return toDetail(await this.http.get<OrderDetailDto>(`${BASE}/${orderId}`));
  }

  async cancel(orderId: string, reason: string): Promise<OrderDetail> {
    return toDetail(await this.http.post<OrderDetailDto>(`${BASE}/${orderId}/cancel`, { reason }));
  }

  async list(page: number, size: number): Promise<OrderPage> {
    const dto = await this.http.get<{
      items: OrderDetailDto[];
      total: number;
      page: number;
      size: number;
    }>(`${BASE}?page=${page}&size=${size}`);
    return { items: dto.items.map(toDetail), total: dto.total, page: dto.page, size: dto.size };
  }
}

type ItemDto = Omit<OrderDetail['items'][number], 'optionIds'> & {
  options?: { optionId: string; quantity: number }[] | null;
};

type OrderDetailDto = Omit<OrderDetail, 'history' | 'deliveryAddress' | 'items'> & {
  items: ItemDto[] | null;
  deliveryAddress: (OrderDetail['deliveryAddress'] & Record<string, unknown>) | null;
  history: (OrderDetail['history'][number] & Record<string, unknown>)[] | null;
};

/** Só o que o app mostra: o `OrderResponse` também traz telefone e dados que a tela não usa. */
const toDetail = (dto: OrderDetailDto): OrderDetail => ({
  id: dto.id,
  code: dto.code,
  status: dto.status,
  storeId: dto.storeId,
  storeName: dto.storeName,
  type: dto.type,
  deliveryAddress: dto.deliveryAddress
    ? {
        label: dto.deliveryAddress.label,
        street: dto.deliveryAddress.street,
        number: dto.deliveryAddress.number,
        district: dto.deliveryAddress.district,
        latitude: dto.deliveryAddress.latitude,
        longitude: dto.deliveryAddress.longitude,
      }
    : null,
  items: (dto.items ?? []).map((item) => ({
    productId: item.productId,
    name: item.name,
    quantity: item.quantity,
    total: item.total,
    notes: item.notes,
    optionIds: (item.options ?? []).flatMap((option) =>
      Array.from({ length: option.quantity }, () => option.optionId),
    ),
  })),
  subtotal: dto.subtotal,
  discount: dto.discount,
  deliveryFee: dto.deliveryFee,
  serviceFee: dto.serviceFee,
  tip: dto.tip,
  total: dto.total,
  paymentMethod: dto.paymentMethod,
  changeFor: dto.changeFor,
  estimatedMinMinutes: dto.estimatedMinMinutes,
  estimatedMaxMinutes: dto.estimatedMaxMinutes,
  deliveryCode: dto.deliveryCode,
  createdAt: dto.createdAt,
  placedAt: dto.placedAt,
  acceptedAt: dto.acceptedAt,
  readyAt: dto.readyAt,
  deliveredAt: dto.deliveredAt,
  canceledAt: dto.canceledAt,
  canceledBy: dto.canceledBy,
  cancelReason: dto.cancelReason,
  cancellationRequest: dto.cancellationRequest
    ? {
        status: dto.cancellationRequest.status,
        reason: dto.cancellationRequest.reason,
        decisionNote: dto.cancellationRequest.decisionNote,
      }
    : null,
  history: (dto.history ?? []).map((change) => ({
    from: change.from,
    to: change.to,
    at: change.at,
  })),
});
