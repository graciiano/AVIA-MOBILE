import type { Menu } from '@/domain/entities/Menu';
import {
  storeQuery,
  type StoreDetail,
  type StoreFilter,
  type StorePage,
} from '@/domain/entities/Store';
import type { StorefrontRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

export class HttpStorefrontRepository implements StorefrontRepository {
  constructor(private readonly http: HttpClient) {}

  list(addressId: string, filter: StoreFilter, page: number): Promise<StorePage> {
    const query = new URLSearchParams(storeQuery(addressId, filter, page));
    return this.http.get<StorePage>(`/customer/stores?${query}`);
  }

  async favorite(storeId: string): Promise<void> {
    await this.http.put(`/customer/stores/${storeId}/favorite`);
  }

  async unfavorite(storeId: string): Promise<void> {
    await this.http.request('DELETE', `/customer/stores/${storeId}/favorite`);
  }

  get(storeId: string, addressId: string): Promise<StoreDetail> {
    return this.http.get<StoreDetail>(
      `/customer/stores/${storeId}?addressId=${encodeURIComponent(addressId)}`,
    );
  }

  menu(storeId: string): Promise<Menu> {
    return this.http.get<Menu>(`/customer/stores/${storeId}/menu`);
  }
}
