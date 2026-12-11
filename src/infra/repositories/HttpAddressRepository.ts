import type { Address, AddressDraft } from '@/domain/entities/Address';
import type { AddressRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

const BASE = '/customer/addresses';

export class HttpAddressRepository implements AddressRepository {
  constructor(private readonly http: HttpClient) {}

  list(): Promise<Address[]> {
    return this.http.get<Address[]>(BASE);
  }

  create(draft: AddressDraft, makeDefault: boolean): Promise<Address> {
    return this.http.post<Address>(BASE, { ...draft, makeDefault });
  }

  update(id: string, draft: AddressDraft): Promise<Address> {
    return this.http.put<Address>(`${BASE}/${id}`, draft);
  }

  makeDefault(id: string): Promise<Address> {
    return this.http.put<Address>(`${BASE}/${id}/default`);
  }

  async remove(id: string): Promise<void> {
    await this.http.request('DELETE', `${BASE}/${id}`);
  }
}
