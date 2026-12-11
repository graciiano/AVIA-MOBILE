import type { City } from '@/domain/entities/Address';
import type { CityRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

export class HttpCityRepository implements CityRepository {
  constructor(private readonly http: HttpClient) {}

  listActive(): Promise<City[]> {
    return this.http.get<City[]>('/public/cities', { auth: false });
  }

  async requestCity(input: { name: string; email: string; city: string; state: string }) {
    await this.http.post(
      '/public/leads',
      {
        type: 'CITY_REQUEST',
        name: input.name,
        email: input.email,
        cityName: input.city,
        state: input.state,
        source: 'app',
      },
      { auth: false },
    );
  }
}
