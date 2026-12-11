import type { OperationStatus, StockProduct } from '@/domain/entities/StoreOperation';
import type { StoreOperationRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

type ProductDto = {
  id: string;
  categoryId: string;
  name: string;
  available: boolean;
  optionGroups?: {
    name: string;
    options: { id: string; name: string; available: boolean }[];
  }[];
};

const store = (storeId: string) => `/store/stores/${storeId}`;

const toProduct = (dto: ProductDto): StockProduct => ({
  id: dto.id,
  categoryId: dto.categoryId,
  name: dto.name,
  available: dto.available,
  options: (dto.optionGroups ?? []).flatMap((group) =>
    group.options.map((option) => ({
      id: option.id,
      name: option.name,
      groupName: group.name,
      available: option.available,
    })),
  ),
});

export class HttpStoreOperationRepository implements StoreOperationRepository {
  constructor(private readonly http: HttpClient) {}

  status(storeId: string): Promise<OperationStatus> {
    return this.http.get<OperationStatus>(`${store(storeId)}/operation`);
  }

  pause(storeId: string, reason: string, minutes: number | null): Promise<OperationStatus> {
    return this.http.post<OperationStatus>(`${store(storeId)}/pause`, { reason, minutes });
  }

  resume(storeId: string): Promise<OperationStatus> {
    return this.http.post<OperationStatus>(`${store(storeId)}/resume`);
  }

  async products(storeId: string): Promise<StockProduct[]> {
    return (await this.http.get<ProductDto[]>(`${store(storeId)}/menu/products`)).map(toProduct);
  }

  async setProductAvailability(storeId: string, productId: string, available: boolean) {
    await this.http.put(`${store(storeId)}/menu/products/${productId}/availability`, {
      available,
    });
  }

  async setOptionAvailability(storeId: string, optionId: string, available: boolean) {
    await this.http.put(`${store(storeId)}/menu/options/${optionId}/availability`, {
      available,
    });
  }
}
