/** Categorias da loja (enum `StoreCategory` da API). */
export const STORE_CATEGORIES = {
  PIZZERIA: 'Pizza',
  SNACK_BAR: 'Lanches',
  RESTAURANT: 'Restaurantes',
  MARKET: 'Mercado',
  ACAI_ICE_CREAM: 'Açaí e sorvete',
  BAKERY: 'Padaria',
  DRINKS: 'Bebidas',
  PHARMACY: 'Farmácia',
  PET_SHOP: 'Pet shop',
  OTHER: 'Outros',
} as const;

export type StoreCategory = keyof typeof STORE_CATEGORIES;

export const STORE_SORTS = {
  RELEVANCE: 'Relevância',
  DISTANCE: 'Mais perto',
  FEE: 'Menor taxa',
  TIME: 'Mais rápido',
  RATING: 'Melhor nota',
} as const;

export type StoreSort = keyof typeof STORE_SORTS;

/** Loja na vitrine, cotada para o endereço (`StorefrontStoreResponse`). */
export type StoreCard = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  categories: StoreCategory[];
  open: boolean;
  /** Nula enquanto a loja é "Nova" (menos de 10 avaliações, RN 11). */
  rating: number | null;
  ratingCount: number;
  isNew: boolean;
  deliveryFee: number;
  minMinutes: number;
  maxMinutes: number;
  distanceMeters: number;
  minOrderValue: number;
  allowsPickup: boolean;
  favorite: boolean;
};

/** Loja aberta na tela dela: o card mais o que o checkout precisa saber. */
export type StoreDetail = StoreCard & {
  paymentMethods: string[];
  halfPizzaRule: 'MAX' | 'AVERAGE' | null;
};

export type StorePage = { items: StoreCard[]; page: number; size: number; total: number };

/** Filtros da vitrine (RN 5). Campos ausentes não filtram. */
export type StoreFilter = {
  query?: string;
  category?: StoreCategory | null;
  openNow?: boolean;
  favoritesOnly?: boolean;
  freeDelivery?: boolean;
  maxMinutes?: number | null;
  minRating?: number | null;
  sort?: StoreSort;
};

export const PAGE_SIZE = 20;

/** Parâmetros de `GET /customer/stores`; só manda o que filtra de verdade. */
export function storeQuery(addressId: string, filter: StoreFilter, page = 0, size = PAGE_SIZE) {
  const params: Record<string, string> = { addressId, page: String(page), size: String(size) };
  const text = filter.query?.trim();
  if (text) params.q = text;
  if (filter.category) params.category = filter.category;
  if (filter.openNow) params.openNow = 'true';
  if (filter.favoritesOnly) params.favoritesOnly = 'true';
  if (filter.freeDelivery) params.maxFee = '0';
  if (filter.maxMinutes) params.maxMinutes = String(filter.maxMinutes);
  if (filter.minRating) params.minRating = String(filter.minRating);
  if (filter.sort && filter.sort !== 'RELEVANCE') params.sort = filter.sort;
  return params;
}

export const hasActiveFilters = (filter: StoreFilter) =>
  Boolean(
    filter.category ||
    filter.openNow ||
    filter.favoritesOnly ||
    filter.freeDelivery ||
    filter.maxMinutes ||
    filter.minRating ||
    (filter.sort && filter.sort !== 'RELEVANCE'),
  );

/** "R$ 5,00". */
export const formatMoney = (value: number) =>
  `R$ ${value
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

/** "4.9 ★ · 25–35 min · entrega R$ 5,00 · mín. R$ 20,00" (Figma C4). */
export function storeDetailLine(store: StoreCard) {
  const rating = store.isNew || store.rating == null ? 'Novo' : `${store.rating.toFixed(1)} ★`;
  const fee =
    store.deliveryFee === 0 ? 'entrega grátis' : `entrega ${formatMoney(store.deliveryFee)}`;
  const min = store.minOrderValue > 0 ? ` · mín. ${formatMoney(store.minOrderValue)}` : '';
  return `${rating} · ${store.minMinutes}–${store.maxMinutes} min · ${fee}${min}`;
}

/** "4.9 · 25–35 min · R$ 5,00" (ou "Novo" e "Entrega grátis"). */
export function storeSummary(
  store: Pick<StoreCard, 'rating' | 'isNew' | 'minMinutes' | 'maxMinutes' | 'deliveryFee'>,
) {
  const rating = store.isNew || store.rating == null ? 'Novo' : store.rating.toFixed(1);
  const fee = store.deliveryFee === 0 ? 'Entrega grátis' : formatMoney(store.deliveryFee);
  return `${rating} · ${store.minMinutes}–${store.maxMinutes} min · ${fee}`;
}
