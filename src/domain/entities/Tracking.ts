import type { OrderStatus, OrderType, PaymentMethod } from './Order';

/** Pedido completo do cliente (`OrderResponse` da API), para o acompanhamento (RN 6). */
export type OrderDetail = {
  id: string;
  code: string;
  status: OrderStatus;
  storeId: string;
  storeName: string | null;
  type: OrderType;
  deliveryAddress: {
    label: string | null;
    street: string;
    number: string | null;
    district: string | null;
    latitude: number;
    longitude: number;
  } | null;
  items: {
    productId: string;
    name: string;
    quantity: number;
    total: number;
    notes: string | null;
    /** Ids das opções repetidos pela quantidade (formato do checkout), para pedir de novo. */
    optionIds: string[];
  }[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  serviceFee: number;
  tip: number;
  total: number;
  paymentMethod: PaymentMethod;
  changeFor: number | null;
  estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null;
  /** Código de 4 dígitos para receber (RN 6.5); só em entrega e só para o dono do pedido. */
  deliveryCode: string | null;
  createdAt: string;
  placedAt: string | null;
  acceptedAt: string | null;
  readyAt: string | null;
  deliveredAt: string | null;
  canceledAt: string | null;
  canceledBy: 'CUSTOMER' | 'STORE' | 'COURIER' | 'SUPPORT' | 'SYSTEM' | null;
  cancelReason: string | null;
  cancellationRequest: {
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reason: string;
    decisionNote: string | null;
  } | null;
  history: { from: OrderStatus | null; to: OrderStatus; at: string }[];
};

/** Posição do entregador (`/user/queue/orders/{id}/courier`, RN 10). */
export type CourierPosition = { latitude: number; longitude: number; at: string };

/** Resumo que chega pelo WebSocket; o app busca o pedido completo pela API. */
export type OrderUpdate = { type: 'STATUS_CHANGED'; orderId: string; to: OrderStatus | null };

/** Telas E1 a E5 do Figma. */
export type TrackingStage =
  'payment' | 'waiting' | 'preparing' | 'onTheWay' | 'delivered' | 'canceled';

export function trackingStage(order: Pick<OrderDetail, 'status'>): TrackingStage {
  switch (order.status) {
    case 'CREATED':
      return 'payment';
    case 'AWAITING_ACCEPTANCE':
      return 'waiting';
    case 'OUT_FOR_DELIVERY':
    case 'DELIVERY_ISSUE':
      return 'onTheWay';
    case 'DELIVERED':
      return 'delivered';
    case 'CANCELED':
    case 'RETURNED':
      return 'canceled';
    default:
      return 'preparing';
  }
}

export const STAGE_TITLES: Record<TrackingStage, string> = {
  payment: 'Esperando o pagamento',
  waiting: 'Esperando a loja aceitar',
  preparing: 'Em preparo',
  onTheWay: 'A caminho',
  delivered: 'Pedido entregue',
  canceled: 'Pedido cancelado',
};

/** Título do estágio, com os casos de retirada e de problema na entrega. */
export function stageTitle(order: Pick<OrderDetail, 'status' | 'type'>): string {
  if (order.status === 'AWAITING_PICKUP') return 'Pronto para retirar';
  if (order.status === 'DELIVERY_ISSUE') return 'Problema na entrega';
  if (order.status === 'RETURNED') return 'Pedido devolvido';
  if (order.status === 'DELIVERED' && order.type === 'PICKUP') return 'Pedido retirado';
  return STAGE_TITLES[trackingStage(order)];
}

export type TimelineStep = { label: string; at: string | null; done: boolean };

const reachedAt = (order: OrderDetail, status: OrderStatus) =>
  order.history.find((change) => change.to === status)?.at ?? null;

/** Linha do tempo com horários (E1 a E4). */
export function timeline(order: OrderDetail): TimelineStep[] {
  const pickup = order.type === 'PICKUP';
  const steps: TimelineStep[] = [
    { label: 'Pedido enviado', at: order.placedAt, done: !!order.placedAt },
    { label: 'Loja aceitou', at: order.acceptedAt, done: !!order.acceptedAt },
    {
      label: pickup ? 'Pronto para retirar' : 'Pronto',
      at: order.readyAt,
      done: !!order.readyAt,
    },
  ];
  if (!pickup) {
    const out = reachedAt(order, 'OUT_FOR_DELIVERY');
    steps.push({ label: 'Saiu para entrega', at: out, done: !!out });
  }
  steps.push({
    label: pickup ? 'Retirado' : 'Entregue',
    at: order.deliveredAt,
    done: !!order.deliveredAt,
  });
  return steps;
}

/**
 * O que o botão de cancelar faz (RN 6.4): antes do aceite cancela na hora; em preparo
 * vira um pedido à loja; depois de sair para entrega, só pelo suporte.
 */
export type CancelAction = 'cancel' | 'request' | 'pending' | null;

const REQUESTABLE: readonly OrderStatus[] = [
  'PREPARING',
  'READY',
  'AWAITING_PICKUP',
  'AWAITING_COURIER',
  'COURIER_TO_STORE',
];

export function cancelAction(order: OrderDetail): CancelAction {
  if (order.status === 'CREATED' || order.status === 'AWAITING_ACCEPTANCE') return 'cancel';
  if (!REQUESTABLE.includes(order.status)) return null;
  return order.cancellationRequest?.status === 'PENDING' ? 'pending' : 'request';
}

/** Prazo da loja para aceitar (RN 6.2: 5 min, `avia.order.acceptance-timeout` na API). */
export const ACCEPTANCE_TIMEOUT_MS = 5 * 60_000;

export const acceptanceSecondsLeft = (order: Pick<OrderDetail, 'placedAt'>, now: number) =>
  order.placedAt
    ? Math.max(0, Math.ceil((Date.parse(order.placedAt) + ACCEPTANCE_TIMEOUT_MS - now) / 1000))
    : null;

/** A posição do entregador só aparece a caminho do cliente (RN 10). */
export const showsCourier = (order: Pick<OrderDetail, 'status' | 'type'>) =>
  order.type === 'DELIVERY' && order.status === 'OUT_FOR_DELIVERY';

/** Pedido ainda andando (chat e tempo real ligados). */
export const isActive = (order: Pick<OrderDetail, 'status'>) =>
  !['DELIVERED', 'CANCELED', 'RETURNED'].includes(order.status);

/** Chat com o entregador só existe quando há entregador no pedido. */
export const hasCourier = (order: Pick<OrderDetail, 'status' | 'type'>) =>
  order.type === 'DELIVERY' &&
  ['COURIER_TO_STORE', 'OUT_FOR_DELIVERY', 'DELIVERY_ISSUE'].includes(order.status);

/** Pagamento online já cobrado volta ao cliente quando o pedido é cancelado. */
export const refundNote = (order: OrderDetail): string | null =>
  (order.paymentMethod === 'PIX' || order.paymentMethod === 'CARD') && order.placedAt
    ? 'O valor pago volta pelo mesmo meio de pagamento.'
    : null;

/** "2026-12-11T15:04:00Z" → "12:04" (hora local do aparelho). */
export const clockTime = (iso: string) => {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

/** Chat do pedido (RN 13): com a loja ou com o entregador. */
export type ChatPeer = 'store' | 'courier';

export type ChatMessage = {
  id: string;
  channel: 'CUSTOMER_STORE' | 'CUSTOMER_COURIER';
  from: 'CUSTOMER' | 'STORE' | 'COURIER';
  senderName: string | null;
  body: string;
  createdAt: string;
};

export type ChatThread = {
  open: boolean;
  available: boolean;
  closesAt: string | null;
  messages: ChatMessage[];
};

export const peerChannel = (peer: ChatPeer): ChatMessage['channel'] =>
  peer === 'store' ? 'CUSTOMER_STORE' : 'CUSTOMER_COURIER';

export const MAX_MESSAGE_LENGTH = 1000;
