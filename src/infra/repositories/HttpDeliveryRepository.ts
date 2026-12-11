import type { LocalPhoto } from '@/domain/entities/Aftercare';
import type { CurrentDelivery, Offer } from '@/domain/entities/Delivery';
import type { DeliveryRepository, GeoPosition } from '@/domain/ports';

import type { HttpClient } from '../http/HttpClient';

const OFFERS = '/couriers/me/offers';
const DELIVERIES = '/couriers/me/deliveries';

type Money = number | string | null | undefined;

const money = (value: Money) => (value === null || value === undefined ? null : Number(value));

type OfferDto = Omit<Offer, 'distanceKm' | 'fee' | 'collectOnDelivery'> & {
  distanceKm: Money;
  fee: Money;
  collectOnDelivery?: Money;
};

type DeliveryDto = Omit<
  CurrentDelivery,
  | 'fee'
  | 'collectOnDelivery'
  | 'changeFor'
  | 'items'
  | 'street'
  | 'number'
  | 'complement'
  | 'reference'
  | 'customerName'
  | 'customerPhone'
  | 'issueReason'
> & {
  fee: Money;
  collectOnDelivery?: Money;
  changeFor?: Money;
  items?: CurrentDelivery['items'] | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  reference?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  issueReason?: string | null;
};

export const toOffer = (dto: OfferDto): Offer => ({
  ...dto,
  distanceKm: money(dto.distanceKm) ?? 0,
  fee: money(dto.fee) ?? 0,
  collectOnDelivery: money(dto.collectOnDelivery),
});

const toDelivery = (dto: DeliveryDto): CurrentDelivery => ({
  ...dto,
  fee: money(dto.fee) ?? 0,
  collectOnDelivery: money(dto.collectOnDelivery),
  changeFor: money(dto.changeFor),
  items: dto.items ?? [],
  street: dto.street ?? null,
  number: dto.number ?? null,
  complement: dto.complement ?? null,
  reference: dto.reference ?? null,
  customerName: dto.customerName ?? null,
  customerPhone: dto.customerPhone ?? null,
  issueReason: dto.issueReason ?? null,
});

export class HttpDeliveryRepository implements DeliveryRepository {
  constructor(private readonly http: HttpClient) {}

  async offers(): Promise<Offer[]> {
    return (await this.http.get<OfferDto[]>(OFFERS)).map(toOffer);
  }

  async accept(offerId: string): Promise<void> {
    await this.http.post(`${OFFERS}/${offerId}/accept`);
  }

  async reject(offerId: string): Promise<void> {
    await this.http.post(`${OFFERS}/${offerId}/reject`);
  }

  async current(): Promise<CurrentDelivery | null> {
    const dto = await this.http.get<DeliveryDto | undefined>(`${DELIVERIES}/current`);
    return dto ? toDelivery(dto) : null;
  }

  async arrive(deliveryId: string): Promise<CurrentDelivery> {
    return toDelivery(await this.http.post<DeliveryDto>(`${DELIVERIES}/${deliveryId}/arrived`));
  }

  async pickUp(deliveryId: string): Promise<CurrentDelivery> {
    return toDelivery(await this.http.post<DeliveryDto>(`${DELIVERIES}/${deliveryId}/picked-up`));
  }

  async complete(
    deliveryId: string,
    code: string,
    documentChecked: boolean,
  ): Promise<CurrentDelivery> {
    return toDelivery(
      await this.http.post<DeliveryDto>(`${DELIVERIES}/${deliveryId}/complete`, {
        code,
        documentChecked,
      }),
    );
  }

  async completeWithProof(
    deliveryId: string,
    photo: LocalPhoto,
    position: GeoPosition,
    documentChecked: boolean,
  ): Promise<CurrentDelivery> {
    const form = new FormData();
    // React Native lê o arquivo pela uri na hora de enviar.
    form.append('photo', photo as unknown as Blob);
    form.append('latitude', String(position.latitude));
    form.append('longitude', String(position.longitude));
    form.append('documentChecked', String(documentChecked));
    return toDelivery(
      await this.http.post<DeliveryDto>(`${DELIVERIES}/${deliveryId}/complete-with-proof`, form),
    );
  }

  async reportIssue(deliveryId: string, reason: string): Promise<CurrentDelivery> {
    return toDelivery(
      await this.http.post<DeliveryDto>(`${DELIVERIES}/${deliveryId}/issue`, { reason }),
    );
  }

  async returnToStore(deliveryId: string, reason: string): Promise<void> {
    await this.http.post(`${DELIVERIES}/${deliveryId}/return`, { reason });
  }
}
