import { DomainError } from '@/domain/errors/DomainError';
import type { CurrentDelivery, Offer } from '@/domain/entities/Delivery';
import type { LedgerEntry, Statement } from '@/domain/entities/Earnings';
import type { Membership, StaffOrder } from '@/domain/entities/StaffOrder';
import type { OperationStatus, StockProduct } from '@/domain/entities/StoreOperation';
import type { Address, AddressDraft, City, GeocodedPlace } from '@/domain/entities/Address';
import type { AppMode } from '@/domain/entities/AppMode';
import type {
  IncidentType,
  LocalPhoto,
  Review,
  ReviewDraft,
  Ticket,
} from '@/domain/entities/Aftercare';
import type { Cart } from '@/domain/entities/Cart';
import type { OnlineClock, Presence } from '@/domain/entities/Presence';
import type {
  Courier,
  CourierDocument,
  CourierDraft,
  CourierStatus,
  DocumentType,
} from '@/domain/entities/Courier';
import { draftToRequest, missingDocuments } from '@/domain/entities/Courier';
import type { Menu, MenuProduct } from '@/domain/entities/Menu';
import type {
  CheckoutPreview,
  CheckoutRequest,
  PixCharge,
  PlacedOrder,
} from '@/domain/entities/Order';
import type { StoreCard, StoreDetail, StoreFilter } from '@/domain/entities/Store';
import type { ChatMessage, ChatPeer, ChatThread, OrderDetail } from '@/domain/entities/Tracking';
import type { Role, User } from '@/domain/entities/User';
import type {
  AuthResult,
  ConnectionStatus,
  LocationPermission,
  PushData,
  PushPermission,
  Tokens,
} from '@/domain/ports';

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

/** Pedido completo de exemplo (acompanhamento, Telas 5/13). */
export const anOrderDetail = (over: Partial<OrderDetail> = {}): OrderDetail => ({
  id: 'o1',
  code: 'AV-00001',
  status: 'AWAITING_ACCEPTANCE',
  storeId: 's-praca',
  storeName: 'Pizzaria da Praça',
  type: 'DELIVERY',
  deliveryAddress: {
    label: 'Casa',
    street: 'Rua das Flores',
    number: '120',
    district: 'Centro',
    latitude: -19.92,
    longitude: -43.94,
  },
  items: [
    {
      productId: 'p-marg',
      name: 'Pizza Margherita M',
      quantity: 1,
      total: 68.9,
      notes: null,
      optionIds: [],
    },
  ],
  subtotal: 68.9,
  discount: 0,
  deliveryFee: 5,
  serviceFee: 0,
  tip: 0,
  total: 73.9,
  paymentMethod: 'PIX',
  changeFor: null,
  estimatedMinMinutes: 25,
  estimatedMaxMinutes: 35,
  deliveryCode: '4821',
  createdAt: '2026-12-11T12:00:00Z',
  placedAt: '2026-12-11T12:01:00Z',
  acceptedAt: null,
  readyAt: null,
  deliveredAt: null,
  canceledAt: null,
  canceledBy: null,
  cancelReason: null,
  cancellationRequest: null,
  history: [{ from: 'CREATED', to: 'AWAITING_ACCEPTANCE', at: '2026-12-11T12:01:00Z' }],
  ...over,
});

/** Tempo real em memória: `emit` entrega como se viesse do WebSocket. */
function fakeRealtime() {
  const handlers = new Map<string, Set<(payload: unknown) => void>>();
  let status: ConnectionStatus = 'idle';
  return {
    start: jest.fn(() => {
      status = 'connected';
    }),
    stop: jest.fn(async () => {
      status = 'idle';
    }),
    subscribe: jest.fn(<T>(destination: string, handler: (payload: T) => void) => {
      const set = handlers.get(destination) ?? new Set();
      set.add(handler as (payload: unknown) => void);
      handlers.set(destination, set);
      return () => {
        set.delete(handler as (payload: unknown) => void);
      };
    }),
    status: () => status,
    onStatus: () => () => undefined,
    emit: (destination: string, payload: unknown) =>
      handlers.get(destination)?.forEach((handler) => handler(payload)),
    listening: (destination: string) => (handlers.get(destination)?.size ?? 0) > 0,
  };
}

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
    details?: OrderDetail[];
    chats?: Partial<Record<ChatPeer, ChatThread>>;
    reviews?: Record<string, Review>;
    supportError?: { code: string; message: string };
    pushPermission?: PushPermission;
    allowPush?: boolean;
    initialOpened?: PushData | null;
    /** Versão dos termos que a conta ainda não aceitou (RN 15). */
    termsPending?: string;
    /** Cadastro de entregador já existente (`undefined`/`null`: ainda não se cadastrou). */
    courier?: Courier | null;
    courierDocuments?: CourierDocument[];
    presence?: Presence;
    locationPermission?: LocationPermission;
    /** O que o pedido de permissão devolve (padrão: o mesmo que `locationPermission`). */
    locationGrant?: LocationPermission;
    gpsOff?: boolean;
    online?: boolean;
    /** Ofertas abertas para o entregador. */
    offers?: Offer[];
    /** Corrida em andamento. */
    delivery?: CurrentDelivery | null;
    /** Código certo da entrega (padrão 1234). */
    deliveryCode?: string;
    /** Lojas que o usuário opera e os pedidos ativos de cada uma. */
    memberships?: Membership[];
    storeOrders?: StaffOrder[];
    /** Erro da próxima ação na fila (ex.: o pedido já foi cancelado). */
    storeOrderError?: { code: string; message: string };
    /** Situação da loja e cardápio para pausar e marcar esgotados. */
    operation?: OperationStatus;
    stock?: StockProduct[];
    /** Erro das chaves de disponibilidade. */
    stockError?: { code: string; message: string };
    /** Extrato do entregador (mais recentes primeiro). */
    statement?: { balance: number; entries: LedgerEntry[] };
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
  const details = new Map<string, OrderDetail>(
    (options.details ?? []).map((detail) => [detail.id, detail]),
  );
  const chats: Partial<Record<ChatPeer, ChatThread>> = options.chats ?? {};
  let messageId = 0;
  const reviews = new Map<string, Review>(Object.entries(options.reviews ?? {}));
  const tickets: Ticket[] = [];
  const realtime = fakeRealtime();
  let termsPending = options.termsPending ?? null;
  let online = options.online ?? true;
  const connectivityListeners = new Set<(online: boolean) => void>();
  let courier: Courier | null = options.courier ?? null;
  let presence: Presence = options.presence ?? {
    online: false,
    lastLocationAt: null,
    latitude: null,
    longitude: null,
  };
  let locationPermission: LocationPermission = options.locationPermission ?? 'denied';
  let tracking = false;
  let onlineClock: OnlineClock | null = null;
  let offers: Offer[] = [...(options.offers ?? [])];
  let delivery: CurrentDelivery | null = options.delivery ?? null;
  const deliveryCode = options.deliveryCode ?? '1234';
  const ongoing = () => {
    if (!delivery) throw new DomainError('NOT_FOUND', 'Entrega não encontrada.');
    return delivery;
  };
  const delivered = (): CurrentDelivery => {
    const done = { ...ongoing(), status: 'DELIVERED' as const };
    delivery = null;
    return done;
  };
  let staffOrders: StaffOrder[] = [...(options.storeOrders ?? [])];
  let alertPlaying = false;
  let operation: OperationStatus = options.operation ?? {
    open: true,
    paused: false,
    pauseReason: null,
    pausedUntil: null,
  };
  const moveOrder = (orderId: string, status: StaffOrder['status']): StaffOrder => {
    if (options.storeOrderError) {
      throw new DomainError(options.storeOrderError.code, options.storeOrderError.message);
    }
    const order = staffOrders.find((candidate) => candidate.id === orderId);
    if (!order) throw new DomainError('NOT_FOUND', 'Pedido não encontrado.');
    const moved = { ...order, status };
    staffOrders = ['DELIVERED', 'CANCELED'].includes(status)
      ? staffOrders.filter((candidate) => candidate.id !== orderId)
      : staffOrders.map((candidate) => (candidate.id === orderId ? moved : candidate));
    return moved;
  };
  let courierDocuments: CourierDocument[] = [...(options.courierDocuments ?? [])];
  const editableCourier = () => {
    if (!courier) throw new DomainError('NOT_FOUND', 'Você ainda não tem cadastro de entregador.');
    if (courier.status !== 'PENDING' && courier.status !== 'REJECTED') {
      throw new DomainError('COURIER_NOT_EDITABLE', 'Com o cadastro em análise, nada pode mudar.');
    }
    return courier;
  };
  const fromDraft = (draft: CourierDraft, base: Courier | null): Courier => {
    const request = draftToRequest(draft);
    return {
      id: user.id,
      status: base?.status ?? 'PENDING',
      statusReason: base?.statusReason ?? null,
      cityId: request.cityId,
      vehicleType: request.vehicleType,
      vehiclePlate: request.vehiclePlate,
      cnhNumber: request.cnhNumber,
      pixKeyType: request.pixKeyType,
      pixKey: request.pixKey,
    };
  };
  const detailOf = (orderId: string) => {
    const detail = details.get(orderId);
    if (!detail) throw new DomainError('NOT_FOUND', 'Pedido não encontrado.');
    return detail;
  };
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
      termsStatus: jest.fn(async () => ({
        currentVersion: termsPending ?? '1.0',
        upToDate: termsPending === null,
      })),
      acceptTerms: jest.fn(async (version: string) => {
        if (termsPending !== null && version !== termsPending) {
          throw new DomainError('TERMS_VERSION_OUTDATED', 'Há uma versão mais nova dos termos.');
        }
        termsPending = null;
        return { currentVersion: version, upToDate: true };
      }),
      linkGoogle: jest.fn(async (_idToken: string) => {
        user = { ...user, googleLinked: true };
      }),
      unlinkGoogle: jest.fn(async () => {
        if (user.email === null && !user.hasPassword) {
          throw new DomainError('LAST_LOGIN_METHOD', 'É a única forma de entrar na sua conta.');
        }
        user = { ...user, googleLinked: false };
      }),
      exportData: jest.fn(async () => JSON.stringify({ name: user.name }, null, 2)),
      deleteAccount: jest.fn(async () => {
        if (user.roles.some((role) => role !== 'CUSTOMER')) {
          throw new DomainError(
            'ACCOUNT_HAS_OTHER_ROLES',
            'Contas com outros perfis são excluídas pelo suporte.',
          );
        }
      }),
    },
    couriers: {
      mine: jest.fn(async () => courier),
      register: jest.fn(async (draft: CourierDraft) => {
        if (courier) {
          throw new DomainError(
            'COURIER_ALREADY_REGISTERED',
            'Você já tem cadastro de entregador.',
          );
        }
        courier = fromDraft(draft, null);
        user = { ...user, roles: [...user.roles, 'COURIER'] };
        return courier;
      }),
      update: jest.fn(async (draft: CourierDraft) => {
        courier = fromDraft(draft, editableCourier());
        return courier;
      }),
      documents: jest.fn(async () => courierDocuments),
      uploadDocument: jest.fn(async (type: DocumentType, _photo: { uri: string }) => {
        editableCourier();
        const document: CourierDocument = {
          id: `doc-${courierDocuments.length + 1}`,
          type,
          status: 'PENDING',
        };
        courierDocuments = [...courierDocuments, document];
        return document;
      }),
      deleteDocument: jest.fn(async (id: string) => {
        editableCourier();
        courierDocuments = courierDocuments.filter((document) => document.id !== id);
      }),
      submit: jest.fn(async () => {
        const current = editableCourier();
        const missing = missingDocuments(current.vehicleType, courierDocuments);
        if (missing.length) throw new DomainError('COURIER_INCOMPLETE', 'Falta enviar documentos.');
        courier = { ...current, status: 'IN_REVIEW', statusReason: null };
        return courier;
      }),
    },
    photos: { discard: jest.fn(async (_uri: string) => undefined) },
    connectivity: {
      subscribe: jest.fn((listener: (online: boolean) => void) => {
        connectivityListeners.add(listener);
        listener(online);
        return () => {
          connectivityListeners.delete(listener);
        };
      }),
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
      getOnlineClock: jest.fn(async () => onlineClock),
      setOnlineClock: jest.fn(async (clock: OnlineClock) => {
        onlineClock = clock;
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
      permission: jest.fn(async (): Promise<LocationPermission> => locationPermission),
      requestPermission: jest.fn(async (): Promise<LocationPermission> => {
        locationPermission = options.locationGrant ?? locationPermission;
        return locationPermission;
      }),
      isTracking: jest.fn(async () => tracking),
      servicesEnabled: jest.fn(async () => !options.gpsOff),
      start: jest.fn(async () => {
        tracking = true;
      }),
      stop: jest.fn(async () => {
        tracking = false;
      }),
    },
    presence: {
      get: jest.fn(async () => presence),
      goOnline: jest.fn(async (position: { latitude: number; longitude: number }) => {
        if (courier && courier.status !== 'APPROVED') {
          throw new DomainError('COURIER_NOT_APPROVED', 'Seu cadastro ainda não foi aprovado.');
        }
        presence = {
          online: true,
          lastLocationAt: new Date().toISOString(),
          latitude: position.latitude,
          longitude: position.longitude,
        };
        return presence;
      }),
      goOffline: jest.fn(async () => {
        presence = { ...presence, online: false };
        return presence;
      }),
    },
    storeOrders: {
      memberships: jest.fn(async () => options.memberships ?? []),
      active: jest.fn(async (_storeId: string) => staffOrders),
      accept: jest.fn(async (_storeId: string, orderId: string) => moveOrder(orderId, 'PREPARING')),
      reject: jest.fn(async (_storeId: string, orderId: string, _reason: string) =>
        moveOrder(orderId, 'CANCELED'),
      ),
      ready: jest.fn(async (_storeId: string, orderId: string) => {
        const order = staffOrders.find((candidate) => candidate.id === orderId);
        return moveOrder(
          orderId,
          order?.type === 'PICKUP' ? 'AWAITING_PICKUP' : 'AWAITING_COURIER',
        );
      }),
      handOver: jest.fn(async (_storeId: string, orderId: string) =>
        moveOrder(orderId, 'DELIVERED'),
      ),
    },
    storeOperation: {
      status: jest.fn(async (_storeId: string) => operation),
      pause: jest.fn(async (_storeId: string, reason: string, minutes: number | null) => {
        operation = {
          open: false,
          paused: true,
          pauseReason: reason,
          pausedUntil:
            minutes === null ? null : new Date(Date.now() + minutes * 60_000).toISOString(),
        };
        return operation;
      }),
      resume: jest.fn(async (_storeId: string) => {
        operation = { open: true, paused: false, pauseReason: null, pausedUntil: null };
        return operation;
      }),
      products: jest.fn(async (_storeId: string) => options.stock ?? []),
      setProductAvailability: jest.fn(
        async (_storeId: string, _productId: string, _available: boolean) => {
          if (options.stockError) {
            throw new DomainError(options.stockError.code, options.stockError.message);
          }
        },
      ),
      setOptionAvailability: jest.fn(
        async (_storeId: string, _optionId: string, _available: boolean) => {
          if (options.stockError) {
            throw new DomainError(options.stockError.code, options.stockError.message);
          }
        },
      ),
    },
    alert: {
      start: jest.fn(async () => {
        alertPlaying = true;
      }),
      stop: jest.fn(async () => {
        alertPlaying = false;
      }),
    },
    earnings: {
      statement: jest.fn(async (page: number, size: number): Promise<Statement> => {
        const entries = options.statement?.entries ?? [];
        return {
          balance: options.statement?.balance ?? 0,
          entries: entries.slice(page * size, (page + 1) * size),
          total: entries.length,
        };
      }),
    },
    deliveries: {
      offers: jest.fn(async () => offers),
      accept: jest.fn(async (offerId: string) => {
        const offer = offers.find((candidate) => candidate.offerId === offerId);
        if (!offer) {
          throw new DomainError('OFFER_NOT_AVAILABLE', 'A oferta não está mais disponível.');
        }
        offers = offers.filter((candidate) => candidate !== offer);
        delivery = aDelivery({
          id: offer.deliveryId,
          orderCode: offer.orderCode,
          storeName: offer.storeName,
          fee: offer.fee,
          collectOnDelivery: offer.collectOnDelivery,
          paymentMethod: offer.paymentMethod,
        });
      }),
      reject: jest.fn(async (offerId: string) => {
        offers = offers.filter((candidate) => candidate.offerId !== offerId);
      }),
      current: jest.fn(async () => delivery),
      arrive: jest.fn(async (_id: string) => {
        delivery = { ...ongoing(), status: 'AT_STORE' };
        return delivery;
      }),
      pickUp: jest.fn(async (_id: string) => {
        delivery = { ...ongoing(), status: 'PICKED_UP' };
        return delivery;
      }),
      complete: jest.fn(async (_id: string, code: string, documentChecked: boolean) => {
        const current = ongoing();
        if (current.documentCheck && !documentChecked) {
          throw new DomainError('DOCUMENT_CHECK_REQUIRED', 'Confira o documento de quem recebe.');
        }
        if (current.codeAttemptsLeft === 0) {
          throw new DomainError('DELIVERY_CODE_LOCKED', 'Finalize com foto e localização.');
        }
        if (code !== deliveryCode) {
          delivery = { ...current, codeAttemptsLeft: current.codeAttemptsLeft - 1 };
          throw new DomainError('INVALID_DELIVERY_CODE', 'Código incorreto.');
        }
        return delivered();
      }),
      completeWithProof: jest.fn(
        async (
          _id: string,
          _photo: { uri: string },
          _position: { latitude: number; longitude: number },
          _documentChecked: boolean,
        ) => delivered(),
      ),
      reportIssue: jest.fn(async (_id: string, reason: string) => {
        delivery = { ...ongoing(), issueReason: reason };
        return delivery;
      }),
      returnToStore: jest.fn(async (_id: string, _reason: string) => {
        ongoing();
        delivery = null;
      }),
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
      detail: jest.fn(async (orderId: string) => detailOf(orderId)),
      list: jest.fn(async (page: number, size: number) => {
        const all = [...details.values()];
        return { items: all.slice(page * size, page * size + size), total: all.length, page, size };
      }),
      cancel: jest.fn(async (orderId: string, reason: string) => {
        const detail = detailOf(orderId);
        const next: OrderDetail =
          detail.status === 'CREATED' || detail.status === 'AWAITING_ACCEPTANCE'
            ? {
                ...detail,
                status: 'CANCELED',
                canceledBy: 'CUSTOMER',
                cancelReason: reason,
                canceledAt: '2026-12-11T12:03:00Z',
              }
            : {
                ...detail,
                cancellationRequest: { status: 'PENDING', reason, decisionNote: null },
              };
        details.set(orderId, next);
        return next;
      }),
    },
    newKey: jest.fn(() => `k${++keys}`),
    realtime,
    reviews: {
      mine: jest.fn(async (orderId: string) => reviews.get(orderId) ?? null),
      create: jest.fn(async (orderId: string, draft: ReviewDraft): Promise<Review> => {
        if (reviews.has(orderId)) {
          throw new DomainError('REVIEW_ALREADY_EXISTS', 'Você já avaliou este pedido.');
        }
        const review: Review = { ...draft, storeReply: null, createdAt: '2026-12-11T13:00:00Z' };
        reviews.set(orderId, review);
        return review;
      }),
    },
    support: {
      open: jest.fn(
        async (
          orderId: string,
          type: IncidentType,
          description: string,
          _photos: LocalPhoto[],
        ): Promise<Ticket> => {
          if (options.supportError) {
            throw new DomainError(options.supportError.code, options.supportError.message);
          }
          const ticket: Ticket = {
            id: `t${tickets.length + 1}`,
            orderId,
            type,
            status: 'OPEN',
            description,
            createdAt: '2026-12-11T13:00:00Z',
          };
          tickets.push(ticket);
          return ticket;
        },
      ),
      mine: jest.fn(async () => tickets),
    },
    chat: {
      history: jest.fn(
        async (_orderId: string, peer: ChatPeer): Promise<ChatThread> =>
          chats[peer] ?? { open: true, available: true, closesAt: null, messages: [] },
      ),
      send: jest.fn(
        async (_orderId: string, peer: ChatPeer, body: string): Promise<ChatMessage> => ({
          id: `m${++messageId}`,
          channel: peer === 'store' ? 'CUSTOMER_STORE' : 'CUSTOMER_COURIER',
          from: 'CUSTOMER',
          senderName: 'Ana',
          body,
          createdAt: '2026-12-11T12:10:00Z',
        }),
      ),
    },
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
    current: () => ({ tokens, lastMode, pushToken, addresses, savedCart, user, orders, details }),
    /** Troca o pedido completo como se a API tivesse mudado (loja aceitou, saiu para entrega). */
    setDetail: (detail: OrderDetail) => details.set(detail.id, detail),
    /** Muda o status de um pedido como se a API tivesse mudado (Pix pago, expirado). */
    setOrderStatus: (orderId: string, status: PlacedOrder['status']) => {
      orders.set(orderId, { ...orders.get(orderId)!, status });
    },
    /** Pedido novo ou mudança feita por outro aparelho (o tempo real avisa à parte). */
    setStoreOrders: (orders: StaffOrder[]) => {
      staffOrders = orders;
    },
    alertPlaying: () => alertPlaying,
    /** Uma oferta nova chegou na API (o tempo real avisa à parte). */
    addOffer: (offer: Offer) => {
      offers = [...offers, offer];
    },
    /** A API marcou offline por falta de posição (app fechado). */
    dropPresence: () => {
      presence = { ...presence, online: false };
    },
    /** Simula a tarefa de localização já rodando de uma sessão anterior. */
    setTracking: (next: boolean) => {
      tracking = next;
    },
    /** Operações aprova, reprova ou suspende o cadastro (backoffice web). */
    setCourierStatus: (status: CourierStatus, reason: string | null = null) => {
      if (courier) courier = { ...courier, status, statusReason: reason };
    },
    /** Liga ou desliga a internet como o NetInfo avisaria. */
    setOnline: (next: boolean) => {
      online = next;
      connectivityListeners.forEach((listener) => listener(next));
    },
    emitToken: (token: string) => tokenListeners.forEach((listener) => listener(token)),
    emitOpened: (data: PushData) => openedListeners.forEach((listener) => listener(data)),
  };
}

export const anOffer = (over: Partial<Offer> = {}): Offer => ({
  offerId: 'of1',
  deliveryId: 'd1',
  orderCode: 'AV-1001',
  storeName: 'Lanchonete do Zé',
  storeLatitude: -20.14,
  storeLongitude: -44.88,
  district: 'Centro',
  distanceKm: 2.4,
  fee: 7.5,
  onlinePayment: false,
  paymentMethod: 'CASH',
  collectOnDelivery: 32,
  expiresAt: new Date(Date.now() + 45_000).toISOString(),
  ...over,
});

export const aDelivery = (over: Partial<CurrentDelivery> = {}): CurrentDelivery => ({
  id: 'd1',
  orderId: 'o1',
  orderCode: 'AV-1001',
  status: 'ASSIGNED',
  storeName: 'Lanchonete do Zé',
  storeLatitude: -20.14,
  storeLongitude: -44.88,
  district: 'Bairro Novo',
  latitude: -20.15,
  longitude: -44.89,
  street: 'Rua A',
  number: '1',
  complement: 'Apto 2',
  reference: 'Portão azul',
  fee: 7.5,
  collectOnDelivery: 32,
  changeFor: 50,
  paymentMethod: 'CASH',
  documentCheck: false,
  issueReason: null,
  codeAttemptsLeft: 5,
  items: [{ quantity: 1, name: 'X-Burguer' }],
  customerName: 'Ana',
  customerPhone: '(31) •••••-1234',
  ...over,
});

export const aMembership = (over: Partial<Membership> = {}): Membership => ({
  storeId: 's1',
  tradeName: 'Lanchonete do Zé',
  status: 'APPROVED',
  role: 'OWNER',
  permissions: [],
  ...over,
});

export const aStaffOrder = (over: Partial<StaffOrder> = {}): StaffOrder => ({
  id: 'o1',
  code: 'AV-1001',
  type: 'DELIVERY',
  status: 'AWAITING_ACCEPTANCE',
  items: [
    {
      name: 'X-Burguer',
      quantity: 2,
      total: 50,
      notes: 'Sem cebola',
      options: [{ groupName: 'Adicionais', name: 'Bacon', quantity: 1 }],
    },
  ],
  subtotal: 50,
  deliveryFee: 7,
  total: 57,
  paymentMethod: 'CASH',
  changeFor: 100,
  notes: 'Tocar o interfone',
  customerName: 'Ana',
  customerPhone: '(31) •••••-1234',
  deliveryAddress: {
    street: 'Rua A',
    number: '1',
    complement: null,
    district: 'Centro',
    reference: null,
  },
  placedAt: new Date(Date.now() - 60_000).toISOString(),
  acceptedAt: null,
  readyAt: null,
  ...over,
});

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
