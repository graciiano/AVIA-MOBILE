import type {
  AddressRepository,
  AuthRepository,
  CartStorage,
  Connectivity,
  CourierRepository,
  PhotoCache,
  PresenceRepository,
  DeliveryRepository,
  EarningsRepository,
  StoreOrderRepository,
  StoreOperationRepository,
  AlertSound,
  ChatRepository,
  CityRepository,
  CurrentPosition,
  Geocoder,
  DeviceRepository,
  GoogleIdentity,
  StorefrontRepository,
  SupportRepository,
  LocationTracker,
  OrderRepository,
  PreferenceStore,
  PushMessaging,
  RealtimeGateway,
  ReviewRepository,
  SessionRepository,
  TokenStore,
} from '@/domain/ports';

/** Portas que os casos de uso usam. A infra entrega as implementações (src/infra/container.ts). */
export type Dependencies = {
  auth: AuthRepository;
  session: SessionRepository;
  tokens: TokenStore;
  preferences: PreferenceStore;
  push: PushMessaging;
  devices: DeviceRepository;
  location: LocationTracker;
  google: GoogleIdentity;
  addresses: AddressRepository;
  cities: CityRepository;
  geocoder: Geocoder;
  position: CurrentPosition;
  storefront: StorefrontRepository;
  cartStorage: CartStorage;
  orders: OrderRepository;
  chat: ChatRepository;
  realtime: RealtimeGateway;
  reviews: ReviewRepository;
  support: SupportRepository;
  connectivity: Connectivity;
  couriers: CourierRepository;
  photos: PhotoCache;
  presence: PresenceRepository;
  deliveries: DeliveryRepository;
  earnings: EarningsRepository;
  storeOrders: StoreOrderRepository;
  storeOperation: StoreOperationRepository;
  alert: AlertSound;
  /** Chave aleatória (idempotência do checkout). */
  newKey: () => string;
};
