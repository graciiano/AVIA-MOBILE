import {
  findProduct,
  selectionProblems,
  toSelection,
  unitPrice,
  type HalfPizzaRule,
  type Menu,
} from './Menu';

/** Item da sacola: só o que o checkout manda, mais o que a tela mostra. */
export type CartItem = {
  key: string;
  productId: string;
  name: string;
  quantity: number;
  optionIds: string[];
  summary: string;
  notes: string | null;
  unitPrice: number;
  adultOnly: boolean;
  /** Esgotou ou saiu do cardápio desde que entrou na sacola. */
  unavailable?: boolean;
};

/** Sacola de uma loja só (RN 5), guardada no aparelho sem dado sensível. */
export type Cart = {
  storeId: string;
  storeName: string;
  halfPizzaRule: HalfPizzaRule | null;
  /** Pedido mínimo da loja (RN 7); sacolas salvas antes dele não têm o campo. */
  minOrderValue?: number;
  items: CartItem[];
};

export type CartStore = Pick<Cart, 'storeId' | 'storeName' | 'halfPizzaRule' | 'minOrderValue'>;

export const MAX_QUANTITY = 50;

const sameChoice = (a: CartItem, b: Omit<CartItem, 'key'>) =>
  a.productId === b.productId &&
  (a.notes ?? '') === (b.notes ?? '') &&
  [...a.optionIds].sort().join() === [...b.optionIds].sort().join();

/** Junta com um item igual (mesmo produto, escolhas e observação) ou entra como novo. */
export function addItem(cart: Cart | null, store: CartStore, item: Omit<CartItem, 'key'>): Cart {
  if (cart && cart.storeId !== store.storeId) throw new Error('Sacola de outra loja');
  // Os dados da loja vêm sempre do último toque: o mínimo pode ter mudado.
  const base: Cart = { ...cart, ...store, items: cart?.items ?? [] };
  const same = base.items.find((existing) => sameChoice(existing, item));
  const items = same
    ? base.items.map((existing) =>
        existing === same
          ? { ...existing, quantity: Math.min(MAX_QUANTITY, existing.quantity + item.quantity) }
          : existing,
      )
    : [
        ...base.items,
        { ...item, key: `${item.productId}:${Date.now().toString(36)}:${base.items.length}` },
      ];
  return { ...base, items };
}

/** Quantidade nova; zero tira o item, e a sacola sem itens deixa de existir. */
export function setQuantity(cart: Cart, key: string, quantity: number): Cart | null {
  const items =
    quantity <= 0
      ? cart.items.filter((item) => item.key !== key)
      : cart.items.map((item) =>
          item.key === key ? { ...item, quantity: Math.min(MAX_QUANTITY, quantity) } : item,
        );
  return items.length ? { ...cart, items } : null;
}

export const itemCount = (cart: Cart | null) =>
  cart ? cart.items.reduce((sum, item) => sum + item.quantity, 0) : 0;

/** Quanto falta para o pedido mínimo da loja (zero se já passou ou se a loja não tem mínimo). */
export function missingForMinimum(cart: Cart | null) {
  const minimum = cart?.minOrderValue ?? 0;
  return Math.max(0, Math.round((minimum - subtotal(cart)) * 100) / 100);
}

/** Subtotal só dos itens disponíveis (taxas, cupom e gorjeta vêm no checkout). */
export const subtotal = (cart: Cart | null) =>
  cart
    ? cart.items
        .filter((item) => !item.unavailable)
        .reduce((sum, item) => sum + Math.round(item.unitPrice * 100) * item.quantity, 0) / 100
    : 0;

/** Confere a sacola com o cardápio atual: preço novo e itens que esgotaram. */
export function repriceCart(cart: Cart, menu: Menu): Cart {
  return {
    ...cart,
    items: cart.items.map((item) => {
      const product = findProduct(menu, item.productId);
      if (!product) return { ...item, unavailable: true };
      const selection = toSelection(product, item.optionIds);
      const broken = !product.available || selectionProblems(product, selection).length > 0;
      return {
        ...item,
        name: product.name,
        unitPrice: broken ? item.unitPrice : unitPrice(product, selection, cart.halfPizzaRule),
        unavailable: broken,
      };
    }),
  };
}
