import { subtotal, type Cart } from './Cart';

/** Formas de pagamento (espelho de br.com.avia.order.domain.PaymentMethod, RN 7.1). */
export const PAYMENT_METHODS = [
  'PIX',
  'CARD',
  'CASH',
  'CARD_ON_DELIVERY',
  'PIX_ON_DELIVERY',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  PIX: 'Pix no app',
  CARD: 'Cartão no app',
  CASH: 'Dinheiro',
  CARD_ON_DELIVERY: 'Cartão na entrega',
  PIX_ON_DELIVERY: 'Pix na entrega',
};

/**
 * Cartão no app depende do componente seguro do provedor de pagamentos, que ainda não foi
 * escolhido ([DEC]). Fica desligado até lá.
 */
export const CARD_IN_APP_ENABLED = false;

/** Formas que a loja aceita e o app já sabe cobrar, na ordem da tela. */
export const paymentOptions = (accepted: readonly string[]): PaymentMethod[] =>
  PAYMENT_METHODS.filter(
    (method) => accepted.includes(method) && (method !== 'CARD' || CARD_IN_APP_ENABLED),
  );

export type OrderType = 'DELIVERY' | 'PICKUP';

/** Gorjeta sugerida em reais (0 = sem gorjeta). */
export const TIP_OPTIONS = [0, 2, 5, 10] as const;
export const MAX_TIP = 200;

/** O que o cliente escolhe no checkout. */
export type CheckoutDraft = {
  type: OrderType;
  addressId: string | null;
  paymentMethod: PaymentMethod | null;
  /** Troco para (só dinheiro). */
  changeFor: number | null;
  tip: number;
  /** Cupom aplicado (o que foi validado pela prévia), não o texto que está sendo digitado. */
  couponCode: string | null;
  adultConfirmed: boolean;
  notes: string;
};

export const emptyDraft = (addressId: string | null): CheckoutDraft => ({
  type: 'DELIVERY',
  addressId,
  paymentMethod: null,
  changeFor: null,
  tip: 0,
  couponCode: null,
  adultConfirmed: false,
  notes: '',
});

/** Corpo de `POST /customer/orders` (e da prévia): só ids e quantidades, nunca preços. */
export type CheckoutRequest = {
  storeId: string;
  type: OrderType;
  addressId: string | null;
  paymentMethod: PaymentMethod;
  changeFor: number | null;
  tip: number;
  notes: string | null;
  adultConfirmed: boolean;
  couponCode: string | null;
  items: { productId: string; quantity: number; optionIds: string[]; notes: string | null }[];
};

export const checkoutRequest = (
  cart: Cart,
  draft: CheckoutDraft & { paymentMethod: PaymentMethod },
): CheckoutRequest => ({
  storeId: cart.storeId,
  type: draft.type,
  addressId: draft.type === 'DELIVERY' ? draft.addressId : null,
  paymentMethod: draft.paymentMethod,
  changeFor: draft.paymentMethod === 'CASH' ? draft.changeFor : null,
  tip: draft.tip,
  notes: draft.notes.trim() || null,
  adultConfirmed: draft.adultConfirmed,
  couponCode: draft.couponCode?.trim().toUpperCase() || null,
  items: cart.items
    .filter((item) => !item.unavailable)
    .map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      optionIds: item.optionIds,
      notes: item.notes,
    })),
});

/** Valores calculados pelo servidor (RN 7.2): a tela mostra estes, não calcula os seus. */
export type CheckoutPreview = {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  serviceFee: number;
  tip: number;
  total: number;
  estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null;
};

/** Resumo enquanto a prévia não chega: só o que o app sabe (subtotal e gorjeta). */
export const roughPreview = (cart: Cart, tip: number): CheckoutPreview => {
  const items = subtotal(cart);
  return {
    subtotal: items,
    discount: 0,
    deliveryFee: 0,
    serviceFee: 0,
    tip,
    total: items + tip,
    estimatedMinMinutes: null,
    estimatedMaxMinutes: null,
  };
};

export const needsAdultConfirmation = (cart: Cart) =>
  cart.items.some((item) => item.adultOnly && !item.unavailable);

/** Troco (RN 7.1): só em dinheiro e para um valor maior que o total. */
export const changeProblem = (changeFor: number | null, total: number): string | null => {
  if (changeFor == null) return null;
  if (!Number.isFinite(changeFor) || changeFor <= total) {
    return 'O troco precisa ser para um valor maior que o total.';
  }
  return null;
};

/** "50" ou "50,00" → 50. Vazio → null; texto inválido → NaN. */
export const parseMoney = (text: string): number | null => {
  const clean = text.replace(/[R$\s.]/g, '').replace(',', '.');
  if (!clean) return null;
  return /^\d+(\.\d{1,2})?$/.test(clean) ? Number(clean) : Number.NaN;
};

/** Erros da prévia que dizem respeito ao cupom (aparecem embaixo do campo). */
export const isCouponError = (code: string) => code.startsWith('COUPON_');

export type OrderStatus =
  | 'CREATED'
  | 'AWAITING_ACCEPTANCE'
  | 'PREPARING'
  | 'READY'
  | 'AWAITING_COURIER'
  | 'COURIER_TO_STORE'
  | 'AWAITING_PICKUP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERY_ISSUE'
  | 'DELIVERED'
  | 'RETURNED'
  | 'CANCELED';

/** O que o app usa do pedido logo depois de fechar (o acompanhamento é das Telas 5/13). */
export type PlacedOrder = {
  id: string;
  code: string;
  status: OrderStatus;
  storeName: string | null;
  type: OrderType;
  total: number;
  paymentMethod: PaymentMethod;
  estimatedMinMinutes: number | null;
  estimatedMaxMinutes: number | null;
};

/** Pedido com Pix no app esperando o pagamento. */
export const awaitsPix = (order: PlacedOrder) =>
  order.paymentMethod === 'PIX' && order.status === 'CREATED';

/** Pix copia e cola e o vencimento (RN 6.2: 15 min). */
export type PixCharge = { copyPaste: string; expiresAt: string };

export const secondsLeft = (expiresAt: string, now: number) =>
  Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000));

/** 754 → "12:34". */
export const formatCountdown = (seconds: number) => {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  return `${String(minutes).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
};
