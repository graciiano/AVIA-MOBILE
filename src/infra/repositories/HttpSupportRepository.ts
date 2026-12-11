import type { IncidentType, LocalPhoto, Ticket } from '@/domain/entities/Aftercare';
import type { SupportRepository } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

const BASE = '/customer/support/tickets';

type TicketDto = Ticket & Record<string, unknown>;

const toTicket = (dto: TicketDto): Ticket => ({
  id: dto.id,
  orderId: dto.orderId,
  type: dto.type,
  status: dto.status,
  description: dto.description,
  createdAt: dto.createdAt,
});

export class HttpSupportRepository implements SupportRepository {
  constructor(private readonly http: HttpClient) {}

  /** Multipart: `orderId`, `type`, `description` e `files` (fotos do aparelho). */
  async open(
    orderId: string,
    type: IncidentType,
    description: string,
    photos: LocalPhoto[],
  ): Promise<Ticket> {
    const form = new FormData();
    form.append('orderId', orderId);
    form.append('type', type);
    form.append('description', description);
    for (const photo of photos) {
      // React Native lê o arquivo pela uri na hora de enviar.
      form.append('files', photo as unknown as Blob);
    }
    return toTicket(await this.http.post<TicketDto>(BASE, form));
  }

  async mine(): Promise<Ticket[]> {
    return (await this.http.get<TicketDto[]>(BASE)).map(toTicket);
  }
}
