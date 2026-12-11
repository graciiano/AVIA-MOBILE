import type { LocalPhoto } from '@/domain/entities/Aftercare';
import {
  draftToRequest,
  type Courier,
  type CourierDocument,
  type CourierDraft,
  type DocumentType,
} from '@/domain/entities/Courier';
import { CLIENT_ERROR_CODES, isDomainError } from '@/domain/errors/DomainError';
import type { CourierRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

const BASE = '/couriers/me';

type CourierDto = Courier & Record<string, unknown>;
type DocumentDto = CourierDocument & Record<string, unknown>;

const toCourier = (dto: CourierDto): Courier => ({
  id: dto.id,
  status: dto.status,
  statusReason: dto.statusReason ?? null,
  cityId: dto.cityId,
  vehicleType: dto.vehicleType,
  vehiclePlate: dto.vehiclePlate ?? null,
  cnhNumber: dto.cnhNumber ?? null,
  pixKeyType: dto.pixKeyType,
  pixKey: dto.pixKey,
});

const toDocument = (dto: DocumentDto): CourierDocument => ({
  id: dto.id,
  type: dto.type,
  status: dto.status,
});

const notFound = (error: unknown) =>
  isDomainError(error) &&
  (error.code === CLIENT_ERROR_CODES.notFound || error.code.endsWith('NOT_FOUND'));

export class HttpCourierRepository implements CourierRepository {
  constructor(private readonly http: HttpClient) {}

  async mine(): Promise<Courier | null> {
    try {
      return toCourier(await this.http.get<CourierDto>(BASE));
    } catch (error) {
      if (notFound(error)) return null;
      throw error;
    }
  }

  async register(draft: CourierDraft): Promise<Courier> {
    return toCourier(await this.http.post<CourierDto>(BASE, draftToRequest(draft)));
  }

  async update(draft: CourierDraft): Promise<Courier> {
    return toCourier(await this.http.put<CourierDto>(BASE, draftToRequest(draft)));
  }

  async documents(): Promise<CourierDocument[]> {
    return (await this.http.get<DocumentDto[]>(`${BASE}/documents`)).map(toDocument);
  }

  async uploadDocument(type: DocumentType, photo: LocalPhoto): Promise<CourierDocument> {
    const form = new FormData();
    form.append('type', type);
    // React Native lê o arquivo pela uri na hora de enviar.
    form.append('file', photo as unknown as Blob);
    return toDocument(await this.http.post<DocumentDto>(`${BASE}/documents`, form));
  }

  async deleteDocument(id: string): Promise<void> {
    await this.http.delete(`${BASE}/documents/${id}`);
  }

  async submit(): Promise<Courier> {
    return toCourier(await this.http.post<CourierDto>(`${BASE}/submit`));
  }
}
