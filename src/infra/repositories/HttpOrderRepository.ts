import type {
  CheckoutPreview,
  CheckoutRequest,
  PixCharge,
  PlacedOrder,
} from '@/domain/entities/Order';
import type { OrderRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

const BASE = '/customer/orders';

/** O `OrderResponse` da API tem muito mais; o app usa isto até o acompanhamento (Telas 5/13). */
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
}
