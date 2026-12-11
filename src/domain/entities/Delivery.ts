/** Oferta e corrida do entregador (`/couriers/me/offers` e `/deliveries`, RN 10, RN 6.5). */
import { PAYMENT_LABELS, type PaymentMethod } from './Order';

/** Oferta de corrida (G7): 45 s para aceitar (RN 6.2). */
export type Offer = {
  offerId: string;
  deliveryId: string;
  orderCode: string;
  storeName: string;
  storeLatitude: number;
  storeLongitude: number;
  district: string;
  distanceKm: number;
  /** O que o entregador recebe. */
  fee: number;
  onlinePayment: boolean;
  paymentMethod: PaymentMethod | string;
  /** Quanto cobrar do cliente na entrega (`null` quando já foi pago no app). */
  collectOnDelivery: number | null;
  expiresAt: string;
};

export type DeliveryStatus =
  'SEARCHING' | 'ASSIGNED' | 'AT_STORE' | 'PICKED_UP' | 'DELIVERED' | 'FAILED' | 'CANCELED';

export type DeliveryItem = { quantity: number; name: string };

/** Entrega em andamento (`GET /deliveries/current`). */
export type CurrentDelivery = {
  id: string;
  orderId: string;
  orderCode: string;
  status: DeliveryStatus;
  storeName: string;
  storeLatitude: number;
  storeLongitude: number;
  district: string;
  latitude: number;
  longitude: number;
  street: string | null;
  number: string | null;
  complement: string | null;
  reference: string | null;
  fee: number;
  collectOnDelivery: number | null;
  changeFor: number | null;
  paymentMethod: PaymentMethod | string;
  /** Pedido com item +18: conferir o documento na entrega (RN 4.4). */
  documentCheck: boolean;
  issueReason: string | null;
  codeAttemptsLeft: number;
  items: DeliveryItem[];
  /** Só o primeiro nome e o telefone mascarado (RN 15). */
  customerName: string | null;
  customerPhone: string | null;
};

export const OFFER_SECONDS = 45;

export const offerSecondsLeft = (offer: Pick<Offer, 'expiresAt'>, now: number) =>
  Math.max(0, Math.ceil((new Date(offer.expiresAt).getTime() - now) / 1000));

export const paymentLabel = (method: string) => PAYMENT_LABELS[method as PaymentMethod] ?? method;

/** Troco a levar: quanto o cliente vai entregar menos o valor do pedido. */
export const changeDue = (delivery: Pick<CurrentDelivery, 'collectOnDelivery' | 'changeFor'>) =>
  delivery.collectOnDelivery !== null && delivery.changeFor !== null
    ? Math.max(0, Math.round((delivery.changeFor - delivery.collectOnDelivery) * 100) / 100)
    : null;

/** Etapa da corrida na tela: ir à loja (G8), entregar (G9/G10) ou problema (G11). */
export type DeliveryStep = 'toStore' | 'atStore' | 'toCustomer' | 'issue';

export function deliveryStep(delivery: CurrentDelivery): DeliveryStep {
  if (delivery.status === 'ASSIGNED') return 'toStore';
  if (delivery.status === 'AT_STORE') return 'atStore';
  return delivery.issueReason ? 'issue' : 'toCustomer';
}

export const customerAddress = (delivery: CurrentDelivery) =>
  [
    [delivery.street, delivery.number].filter(Boolean).join(', '),
    delivery.complement,
    delivery.district,
  ]
    .filter(Boolean)
    .join(' · ');

/** Abre a rota no app de mapas do aparelho (Google Maps ou o navegador). */
export const directionsUrl = (latitude: number, longitude: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

export const ISSUE_REASONS = [
  'Cliente ausente',
  'Endereço não encontrado',
  'Cliente recusou o pedido',
] as const;

/** Código do cliente: 4 dígitos (RN 6.5). */
export const isDeliveryCode = (code: string) => /^\d{4}$/.test(code);
