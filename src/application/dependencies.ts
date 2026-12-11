import type {
  AddressRepository,
  AuthRepository,
  CartStorage,
  CityRepository,
  CurrentPosition,
  Geocoder,
  DeviceRepository,
  GoogleIdentity,
  StorefrontRepository,
  LocationTracker,
  OrderRepository,
  PreferenceStore,
  PushMessaging,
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
  /** Chave aleatória (idempotência do checkout). */
  newKey: () => string;
};
