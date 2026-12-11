import { DomainError } from '@/domain/errors/DomainError';
import type { Address, AddressDraft, City, GeocodedPlace } from '@/domain/entities/Address';
import type { AppMode } from '@/domain/entities/AppMode';
import type { Cart } from '@/domain/entities/Cart';
import type { Menu, MenuProduct } from '@/domain/entities/Menu';
import type {
  CheckoutPreview,
  CheckoutRequest,
  PixCharge,
  PlacedOrder,
} from '@/domain/entities/Order';
import type { StoreCard, StoreDetail, StoreFilter } from '@/domain/entities/Store';
import type { Role, User } from '@/domain/entities/User';
import type { AuthResult, PushData, PushPermission, Tokens } from '@/domain/ports';

import type { Dependencies } from '../dependencies';

export const aUser = (roles: Role[] = ['CUSTOMER'], over: Partial<User> = {}): User => ({
  id: 'u1',
  name: 'Ana',
  email: 'ana@exemplo.com',
  phone: null,
  avatarUrl: null,
  emailVerified: true,
  phoneVerified: false,
  canPlaceOrders: false,
  roles,
  ...over,
});

/** Dependências em memória, para testar casos de uso e telas sem API nem aparelho. */
export function fakeDependencies(
  options: {
    tokens?: Tokens | null;
    user?: User;
    lastMode?: AppMode | null;
    addresses?: Address[];
    cities?: City[];
    places?: GeocodedPlace[];
    stores?: StoreCard[];
    menu?: Menu;
    savedCart?: Cart | null;
    /** Erro da prévia/checkout por código (ex.: COUPON_NOT_FOUND quando há cupom). */
    checkoutError?: (request: CheckoutRequest) => { code: string; message: string } | null;
    pixExpiresAt?: string;
    pushPermission?: PushPermission;
    allowPush?: boolean;
    initialOpened?: PushData | null;
  } = {},
) {
  let tokens: Tokens | null = options.tokens ?? null;
  let lastMode: AppMode | null = options.lastMode ?? null;
  let pushToken: string | null = null;
  let addresses: Address[] = options.addresses ?? [];
  let nextId = 1;
  let savedCart: Cart | null = options.savedCart ?? null;
  let user: User = options.user ?? aUser();
  let keys = 0;
  const placed = new Map<string, PlacedOrder>();
  const orders = new Map<string, PlacedOrder>();
  const priceOf = (request: CheckoutRequest): CheckoutPreview => {
    const sub = request.items.reduce((sum, item) => sum + item.quantity * 40, 0);
    const deliveryFee = request.type === 'DELIVERY' ? 5 : 0;
    const discount = request.couponCode ? 10 : 0;
    return {
      subtotal: sub,
      discount,
      deliveryFee,
      serviceFee: 0,
      tip: request.tip,
      total: sub - discount + deliveryFee + request.tip,
      estimatedMinMinutes: 25,
      estimatedMaxMinutes: 35,
    };
  };
  const fail = (request: CheckoutRequest) => {
    const error = options.checkoutError?.(request);
    if (error) throw new DomainError(error.code, error.message);
  };
  let permission: PushPermission = options.pushPermission ?? 'undetermined';
  const tokenListeners = new Set<(token: string) => void>();
  const openedListeners = new Set<(data: PushData) => void>();
  const deps = {
    auth: {
      requestEmailCode: jest.fn(async (_email: string) => ({ expiresIn: 600, resendIn: 60 })),
      verifyEmailCode: jest.fn(
        async (_input: { email: string; code: string; signup?: unknown }): Promise<AuthResult> => ({
          tokens: { accessToken: 'novo-a', refreshToken: 'novo-r' },
          user: options.user ?? aUser(),
          newUser: false,
        }),
      ),
      loginWithGoogle: jest.fn(
        async (_input: { idToken: string; termsVersion?: string }): Promise<AuthResult> => ({
          tokens: { accessToken: 'google-a', refreshToken: 'google-r' },
          user: options.user ?? aUser(),
          newUser: false,
        }),
      ),
    },
    google: {
      signIn: jest.fn(
        async (_options?: { silent?: boolean }): Promise<string | null> => 'google-id-token',
      ),
      signOut: jest.fn(async () => undefined),
    },
    session: {
      me: jest.fn(async () => user),
      updatePhone: jest.fn(async (phone: string) => {
        user = { ...user, phone, canPlaceOrders: true };
        return user;
      }),
      logout: jest.fn(async () => undefined),
    },
    tokens: {
      load: jest.fn(async () => tokens),
      save: jest.fn(async (next: Tokens) => {
        tokens = next;
      }),
      clear: jest.fn(async () => {
        tokens = null;
      }),
    },
    preferences: {
      getLastMode: jest.fn(async () => lastMode),
      setLastMode: jest.fn(async (mode: AppMode) => {
        lastMode = mode;
      }),
      getPushToken: jest.fn(async () => pushToken),
      setPushToken: jest.fn(async (next: string | null) => {
        pushToken = next;
      }),
    },
    push: {
      permission: jest.fn(async () => permission),
      requestPermission: jest.fn(async () => {
        permission = options.allowPush === false ? 'denied' : 'granted';
        return permission === 'granted';
      }),
      deviceToken: jest.fn(async () => ({ token: 'fcm-1', platform: 'ANDROID' as const })),
      onTokenChange: jest.fn((listener: (token: string) => void) => {
        tokenListeners.add(listener);
        return () => tokenListeners.delete(listener);
      }),
      onOpened: jest.fn((listener: (data: PushData) => void) => {
        openedListeners.add(listener);
        return () => openedListeners.delete(listener);
      }),
      initialOpened: jest.fn(async () => options.initialOpened ?? null),
    },
    location: {
      permission: jest.fn(async () => 'denied' as const),
      requestPermission: jest.fn(async () => 'denied' as const),
      isTracking: jest.fn(async () => false),
      start: jest.fn(async () => undefined),
      stop: jest.fn(async () => undefined),
    },
    addresses: {
      list: jest.fn(async () => addresses),
      create: jest.fn(async (draft: AddressDraft, makeDefault: boolean) => {
        const created: Address = { ...draft, id: `a${nextId++}`, isDefault: makeDefault };
        addresses = [
          ...addresses.map((a) => (makeDefault ? { ...a, isDefault: false } : a)),
          created,
        ];
        return created;
      }),
      update: jest.fn(async (id: string, draft: AddressDraft) => {
        const current = addresses.find((a) => a.id === id)!;
        const updated = { ...current, ...draft };
        addresses = addresses.map((a) => (a.id === id ? updated : a));
        return updated;
      }),
      makeDefault: jest.fn(async (id: string) => {
        addresses = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
        return addresses.find((a) => a.id === id)!;
      }),
      remove: jest.fn(async (id: string) => {
        const removed = addresses.find((a) => a.id === id);
        addresses = addresses.filter((a) => a.id !== id);
        if (removed?.isDefault && addresses[0]) addresses[0] = { ...addresses[0], isDefault: true };
      }),
    },
    cities: {
      listActive: jest.fn(
        async () => options.cities ?? [{ id: 'c1', name: 'Divinópolis', state: 'MG' }],
      ),
      requestCity: jest.fn(
        async (_input: { name: string; email: string; city: string; state: string }) => undefined,
      ),
    },
    geocoder: {
      search: jest.fn(async (_query: string, _near?: unknown) => options.places ?? [aPlace()]),
      reverse: jest.fn(async (_position: { latitude: number; longitude: number }) => aPlace()),
    },
    position: {
      get: jest.fn(async (): Promise<{ latitude: number; longitude: number } | null> => ({
        latitude: -20.14,
        longitude: -44.88,
      })),
    },
    storefront: {
      list: jest.fn(async (_addressId: string, filter: StoreFilter, page: number) => {
        const text = filter.query?.trim().toLowerCase();
        const all = (options.stores ?? [aStore()]).filter(
          (store) =>
            (!text || store.name.toLowerCase().includes(text)) &&
            (!filter.openNow || store.open) &&
            (!filter.favoritesOnly || store.favorite) &&
            (!filter.category || store.categories.includes(filter.category)),
        );
        const size = 20;
        return { items: all.slice(page * size, page * size + size), page, size, total: all.length };
      }),
      favorite: jest.fn(async (_storeId: string) => undefined),
      unfavorite: jest.fn(async (_storeId: string) => undefined),
      get: jest.fn(async (storeId: string, _addressId: string): Promise<StoreDetail> => ({
        ...((options.stores ?? [aStore()]).find((store) => store.id === storeId) ??
          aStore({ id: storeId })),
        paymentMethods: ['PIX', 'CASH'],
        halfPizzaRule: 'MAX',
      })),
      menu: jest.fn(async (storeId: string): Promise<Menu> => options.menu ?? aMenu(storeId)),
    },
    orders: {
      preview: jest.fn(async (request: CheckoutRequest) => {
        fail(request);
        return priceOf(request);
      }),
      place: jest.fn(async (request: CheckoutRequest, key: string) => {
        fail(request);
        const existing = placed.get(key);
        if (existing) return existing;
        const id = `o${placed.size + 1}`;
        const order: PlacedOrder = {
          id,
          code: `AV-0000${placed.size + 1}`,
          status: request.paymentMethod === 'PIX' ? 'CREATED' : 'AWAITING_ACCEPTANCE',
          storeName: 'Pizzaria da Praça',
          type: request.type,
          total: priceOf(request).total,
          paymentMethod: request.paymentMethod,
          estimatedMinMinutes: 25,
          estimatedMaxMinutes: 35,
        };
        placed.set(key, order);
        orders.set(id, order);
        return order;
      }),
      get: jest.fn(async (orderId: string) => orders.get(orderId)!),
      pix: jest.fn(async (orderId: string): Promise<PixCharge> => ({
        copyPaste: `AVIA-DEV-PIX|${orderId}`,
        expiresAt: options.pixExpiresAt ?? new Date(Date.now() + 15 * 60_000).toISOString(),
      })),
      confirmPayment: jest.fn(async (orderId: string) => {
        const order = { ...orders.get(orderId)!, status: 'AWAITING_ACCEPTANCE' as const };
        orders.set(orderId, order);
        return order;
      }),
    },
    newKey: jest.fn(() => `k${++keys}`),
    cartStorage: {
      load: jest.fn(async (): Promise<Cart | null> => savedCart),
      save: jest.fn(async (cart: Cart | null) => {
        savedCart = cart;
      }),
    },
    devices: {
      register: jest.fn(async (_token: string, _platform: 'ANDROID' | 'IOS') => undefined),
      unregister: jest.fn(async (_token: string) => undefined),
    },
  } satisfies Dependencies;
  return {
    ...deps,
    current: () => ({ tokens, lastMode, pushToken, addresses, savedCart, user, orders }),
    /** Muda o status de um pedido como se a API tivesse mudado (Pix pago, expirado). */
    setOrderStatus: (orderId: string, status: PlacedOrder['status']) => {
      orders.set(orderId, { ...orders.get(orderId)!, status });
    },
    emitToken: (token: string) => tokenListeners.forEach((listener) => listener(token)),
    emitOpened: (data: PushData) => openedListeners.forEach((listener) => listener(data)),
  };
}

export const aPlace = (over: Partial<GeocodedPlace> = {}): GeocodedPlace => ({
  street: 'Rua das Flores',
  number: '120',
  district: 'Centro',
  zipCode: '35500-000',
  city: 'Divinópolis',
  state: 'MG',
  latitude: -20.14,
  longitude: -44.88,
  description: 'Rua das Flores, 120 — Centro, Divinópolis',
  ...over,
});

export const anAddress = (over: Partial<Address> = {}): Address => ({
  id: 'a-casa',
  cityId: 'c1',
  label: 'Casa',
  street: 'Rua das Flores',
  number: '120',
  complement: null,
  district: 'Centro',
  zipCode: null,
  reference: null,
  latitude: -20.14,
  longitude: -44.88,
  isDefault: true,
  ...over,
});

export const aStore = (over: Partial<StoreCard> = {}): StoreCard => ({
  id: 's-praca',
  slug: 'pizzaria-da-praca',
  name: 'Pizzaria da Praça',
  description: 'Pizza no forno a lenha',
  categories: ['PIZZERIA'],
  open: true,
  rating: 4.9,
  ratingCount: 120,
  isNew: false,
  deliveryFee: 5,
  minMinutes: 25,
  maxMinutes: 35,
  distanceMeters: 1200,
  minOrderValue: 20,
  allowsPickup: true,
  favorite: false,
  ...over,
});

export const aProduct = (over: Partial<MenuProduct> = {}): MenuProduct => ({
  id: 'p-marg',
  name: 'Pizza Margherita M',
  description: 'Molho de tomate, muçarela e manjericão.',
  photoUrl: null,
  price: 52.9,
  promoPrice: null,
  currentPrice: 52.9,
  available: true,
  adultOnly: false,
  tags: [],
  prepMinutes: 30,
  optionGroups: [
    {
      id: 'massa',
      name: 'Escolha a massa',
      minSelect: 1,
      maxSelect: 1,
      flavor: false,
      options: [
        { id: 'trad', name: 'Tradicional', extraPrice: 0, available: true },
        { id: 'fina', name: 'Fina', extraPrice: 0, available: true },
        { id: 'integral', name: 'Integral', extraPrice: 4, available: true },
      ],
    },
    {
      id: 'adicionais',
      name: 'Adicionais',
      minSelect: 0,
      maxSelect: 2,
      flavor: false,
      options: [
        { id: 'borda', name: 'Borda de catupiry', extraPrice: 8, available: true },
        { id: 'bacon', name: 'Bacon extra', extraPrice: 6, available: true },
        { id: 'azeitona', name: 'Azeitona', extraPrice: 2, available: false },
      ],
    },
  ],
  ...over,
});

export const aMenu = (storeId = 's-praca'): Menu => ({
  storeId,
  categories: [
    {
      id: 'cat-pizzas',
      name: 'Pizzas',
      products: [
        aProduct(),
        aProduct({
          id: 'p-cala',
          name: 'Pizza Calabresa G',
          price: 54.9,
          promoPrice: 44.9,
          currentPrice: 44.9,
          optionGroups: [],
        }),
      ],
    },
    {
      id: 'cat-bebidas',
      name: 'Bebidas',
      products: [
        aProduct({
          id: 'p-cerveja',
          name: 'Cerveja Original 600 ml',
          price: 14,
          currentPrice: 14,
          adultOnly: true,
          optionGroups: [],
        }),
        aProduct({
          id: 'p-suco',
          name: 'Suco de laranja',
          price: 9,
          currentPrice: 9,
          available: false,
          optionGroups: [],
        }),
      ],
    },
  ],
});
