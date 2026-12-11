import { addItem, type Cart, type CartStore } from './Cart';
import {
  findProduct,
  selectionProblems,
  selectionSummary,
  toSelection,
  unitPrice,
  type Menu,
} from './Menu';
import type { OrderStatus } from './Order';
import type { OrderDetail } from './Tracking';

/** Depois da entrega (Figma F1 a F3): avaliação (RN 11), ocorrência (RN 14) e histórico (RN 5). */

export type OrderPage = { items: OrderDetail[]; total: number; page: number; size: number };

export const STATUS_LABELS: Record<OrderStatus, string> = {
  CREATED: 'Esperando o pagamento',
  AWAITING_ACCEPTANCE: 'Esperando a loja',
  PREPARING: 'Em preparo',
  READY: 'Pronto',
  AWAITING_PICKUP: 'Pronto para retirar',
  AWAITING_COURIER: 'Procurando entregador',
  COURIER_TO_STORE: 'Entregador indo à loja',
  OUT_FOR_DELIVERY: 'A caminho',
  DELIVERY_ISSUE: 'Problema na entrega',
  DELIVERED: 'Entregue',
  CANCELED: 'Cancelado',
  RETURNED: 'Devolvido',
};

/** "11/12 · 12:04" (hora local do aparelho). */
export const shortDate = (iso: string) => {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} · ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// --- Avaliação (RN 11) ---

/** A API aceita avaliar até 7 dias depois da entrega (`REVIEW_WINDOW_CLOSED`). */
export const REVIEW_WINDOW_MS = 7 * 24 * 3600_000;

export type Review = {
  storeRating: number;
  courierRating: number | null;
  comment: string | null;
  storeReply: string | null;
  createdAt: string;
};

export type ReviewDraft = {
  storeRating: number;
  courierRating: number | null;
  comment: string | null;
};

export const canReview = (order: Pick<OrderDetail, 'status' | 'deliveredAt'>, now: number) =>
  order.status === 'DELIVERED' &&
  !!order.deliveredAt &&
  now - Date.parse(order.deliveredAt) <= REVIEW_WINDOW_MS;

/** Entregador para avaliar: só pedido de entrega (retirada não tem entregador). */
export const ratesCourier = (order: Pick<OrderDetail, 'type'>) => order.type === 'DELIVERY';

export const GOOD_REASONS = ['Chegou quente', 'Bem embalado', 'Sabor ótimo', 'Entrega rápida'];
export const BAD_REASONS = ['Demorou', 'Veio frio', 'Faltou item', 'Embalagem ruim'];

export const reasonsFor = (rating: number) => (rating >= 4 ? GOOD_REASONS : BAD_REASONS);

export const MAX_COMMENT = 1000;

/** Os chips viram o começo do comentário (a API guarda só o texto). */
export function reviewComment(reasons: readonly string[], text: string): string | null {
  const parts = [reasons.join(' · '), text.trim()].filter(Boolean);
  return parts.length ? parts.join('. ').slice(0, MAX_COMMENT) : null;
}

// --- Ocorrência (RN 14) ---

export const INCIDENT_WINDOW_MS = 48 * 3600_000;

export type IncidentType = 'MISSING_ITEM' | 'WRONG_ITEM' | 'NOT_DELIVERED' | 'QUALITY' | 'OTHER';

export const INCIDENT_TYPES: { type: IncidentType; label: string }[] = [
  { type: 'MISSING_ITEM', label: 'Item faltando' },
  { type: 'WRONG_ITEM', label: 'Pedido errado' },
  { type: 'NOT_DELIVERED', label: 'Não chegou' },
  { type: 'QUALITY', label: 'Qualidade ou atraso' },
  { type: 'OTHER', label: 'Outro' },
];

/** A API aceita até 3 fotos por mensagem (`TOO_MANY_ATTACHMENTS`). */
export const MAX_PHOTOS = 3;

/** Foto escolhida no aparelho, ainda não enviada. */
export type LocalPhoto = { uri: string; name: string; type: string };

export type Ticket = {
  id: string;
  orderId: string;
  type: IncidentType;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | string;
  description: string;
  createdAt: string;
};

/** Ocorrência: pedido entregue ou devolvido há até 48 h. O back confere de novo. */
export function canOpenIncident(
  order: Pick<OrderDetail, 'status' | 'deliveredAt' | 'canceledAt' | 'history'>,
  now: number,
): boolean {
  if (order.status !== 'DELIVERED' && order.status !== 'RETURNED') return false;
  const finished =
    order.status === 'DELIVERED'
      ? order.deliveredAt
      : (order.history.find((change) => change.to === 'RETURNED')?.at ?? order.canceledAt);
  return !!finished && now - Date.parse(finished) <= INCIDENT_WINDOW_MS;
}

// --- Pedir de novo (RN 5) ---

export type ReorderOutcome = {
  cart: Cart | null;
  /** Itens que ficaram de fora (esgotados, fora do cardápio ou com opção que sumiu). */
  missing: string[];
  /** Itens que entraram com preço diferente do pedido antigo. */
  repriced: string[];
};

const cents = (value: number) => Math.round(value * 100);

/** Remonta a sacola com o cardápio de hoje: preço atual e só o que ainda dá para pedir. */
export function reorderCart(order: OrderDetail, menu: Menu, store: CartStore): ReorderOutcome {
  let cart: Cart | null = null;
  const missing: string[] = [];
  const repriced: string[] = [];
  for (const item of order.items) {
    const product = findProduct(menu, item.productId);
    const selection = product ? toSelection(product, item.optionIds) : null;
    if (
      !product ||
      !selection ||
      !product.available ||
      selectionProblems(product, selection).length
    ) {
      missing.push(item.name);
      continue;
    }
    const price = unitPrice(product, selection, store.halfPizzaRule);
    if (item.quantity > 0 && cents(price) * item.quantity !== cents(item.total)) {
      repriced.push(product.name);
    }
    cart = addItem(cart, store, {
      productId: product.id,
      name: product.name,
      quantity: item.quantity,
      optionIds: item.optionIds,
      summary: selectionSummary(product, selection),
      notes: item.notes,
      unitPrice: price,
      adultOnly: product.adultOnly,
    });
  }
  return { cart, missing, repriced };
}

/** "Pizza Calabresa e Suco ficaram de fora: esgotaram ou saíram do cardápio." */
export function reorderNotice({ missing, repriced }: Pick<ReorderOutcome, 'missing' | 'repriced'>) {
  const list = (names: string[]) =>
    names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : (names[0] ?? '');
  const parts: string[] = [];
  if (missing.length) {
    parts.push(
      `${list(missing)} ${missing.length > 1 ? 'ficaram' : 'ficou'} de fora: esgotou ou saiu do cardápio.`,
    );
  }
  if (repriced.length) parts.push(`O preço mudou: ${list(repriced)}.`);
  return parts.join(' ') || null;
}
