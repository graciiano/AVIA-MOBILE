import type { Presence } from '@/domain/entities/Presence';
import type { GeoPosition, PresenceRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

const BASE = '/couriers/me';

type PresenceDto = {
  online: boolean;
  latitude?: number | null;
  longitude?: number | null;
  lastLocationAt?: string | null;
};

const toPresence = (dto: PresenceDto): Presence => ({
  online: dto.online,
  latitude: dto.latitude ?? null,
  longitude: dto.longitude ?? null,
  lastLocationAt: dto.lastLocationAt ?? null,
});

export class HttpPresenceRepository implements PresenceRepository {
  constructor(private readonly http: HttpClient) {}

  async get(): Promise<Presence> {
    return toPresence(await this.http.get<PresenceDto>(`${BASE}/presence`));
  }

  async goOnline(position: GeoPosition): Promise<Presence> {
    return toPresence(await this.http.post<PresenceDto>(`${BASE}/online`, position));
  }

  async goOffline(): Promise<Presence> {
    return toPresence(await this.http.post<PresenceDto>(`${BASE}/offline`));
  }
}
