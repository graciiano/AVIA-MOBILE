/** Pedidos vistos pela loja (dono e atendentes): `/store/stores/{id}/orders` (RN 2.3, RN 6.2, RN 13). */
import type { OrderStatus, OrderType, PaymentMethod } from './Order';

/** Loja que o usuário opera (`GET /store/memberships`). */
export type Membership = {
  storeId: string;
  tradeName: string;
  status: string;
  role: 'OWNER' | 'ATTENDANT' | (string & {});
  permissions: string[];
};

export type StaffOrderItem = {
  name: string;
  quantity: number;
  total: number;
  notes: string | null;
  options: { groupName: string; name: string; quantity: number }[];
};

export type StaffOrder = {
  id: string;
  code: string;
  type: OrderType;
  status: OrderStatus;
  items: StaffOrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: PaymentMethod | (string & {});
  changeFor: number | null;
  notes: string | null;
  /** Primeiro nome e telefone mascarado (RN 15); o contato é pelo chat. */
  customerName: string | null;
  customerPhone: string | null;
  deliveryAddress: {
    street: string;
    number: string | null;
    complement: string | null;
    district: string | null;
    reference: string | null;
  } | null;
  placedAt: string | null;
  acceptedAt: string | null;
  readyAt: string | null;
};

/** Abas da fila (H1). */
export type QueueTab = 'new' | 'preparing' | 'ready' | 'delivering';

export const QUEUE_TABS: { id: QueueTab; label: string; statuses: OrderStatus[] }[] = [
  { id: 'new', label: 'Novos', statuses: ['AWAITING_ACCEPTANCE'] },
  { id: 'preparing', label: 'Em preparo', statuses: ['PREPARING'] },
  {
    id: 'ready',
    label: 'Prontos',
    statuses: ['READY', 'AWAITING_PICKUP', 'AWAITING_COURIER', 'COURIER_TO_STORE'],
  },
  { id: 'delivering', label: 'Em entrega', statuses: ['OUT_FOR_DELIVERY', 'DELIVERY_ISSUE'] },
];

export const ordersInTab = (orders: StaffOrder[], tab: QueueTab) => {
  const statuses = QUEUE_TABS.find((candidate) => candidate.id === tab)?.statuses ?? [];
  return orders.filter((order) => statuses.includes(order.status));
};

/** RN 13: o alerta toca enquanto houver pedido esperando aceite. */
export const needsAlert = (orders: StaffOrder[]) =>
  orders.some((order) => order.status === 'AWAITING_ACCEPTANCE');

/** RN 6.2: a loja tem 5 minutos para aceitar; depois a API cancela. */
export const ACCEPT_MINUTES = 5;

export function acceptSecondsLeft(order: Pick<StaffOrder, 'placedAt'>, now: number) {
  if (!order.placedAt) return ACCEPT_MINUTES * 60;
  const deadline = new Date(order.placedAt).getTime() + ACCEPT_MINUTES * 60_000;
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export const formatCountdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Motivos sugeridos para recusar (RN 6.4); "Outro" pede texto. */
export const REJECT_REASONS = [
  'Produto em falta',
  'Loja muito cheia',
  'Fora da área de entrega',
  'Vamos fechar agora',
] as const;

export const STAFF_STATUS_LABELS: Partial<Record<OrderStatus, string>> = {
  AWAITING_ACCEPTANCE: 'Esperando aceite',
  PREPARING: 'Em preparo',
  READY: 'Pronto',
  AWAITING_PICKUP: 'Pronto · cliente vem buscar',
  AWAITING_COURIER: 'Pronto · procurando entregador',
  COURIER_TO_STORE: 'Entregador a caminho da loja',
  OUT_FOR_DELIVERY: 'Saiu para entrega',
  DELIVERY_ISSUE: 'Problema na entrega',
};

export const itemsSummary = (order: Pick<StaffOrder, 'items'>) =>
  order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ');
