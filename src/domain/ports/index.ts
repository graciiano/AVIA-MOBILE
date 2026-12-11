import type { CheckoutPreview, CheckoutRequest, PixCharge, PlacedOrder } from '../entities/Order';
import type { CurrentDelivery, Offer } from '../entities/Delivery';
import type { Statement } from '../entities/Earnings';
import type { Membership, StaffOrder } from '../entities/StaffOrder';
import type { OperationStatus, StockProduct } from '../entities/StoreOperation';
import type { ChatMessage, ChatPeer, ChatThread, OrderDetail } from '../entities/Tracking';
import type {
  IncidentType,
  LocalPhoto,
  OrderPage,
  Review,
  ReviewDraft,
  Ticket,
} from '../entities/Aftercare';
import type { Address, AddressDraft, City, GeocodedPlace } from '../entities/Address';
import type { AppMode } from '../entities/AppMode';
import type { Courier, CourierDocument, CourierDraft, DocumentType } from '../entities/Courier';
import type { Cart } from '../entities/Cart';
import type { Menu } from '../entities/Menu';
import type { OnlineClock, Presence } from '../entities/Presence';
import type { StoreDetail, StoreFilter, StorePage } from '../entities/Store';
import type { User } from '../entities/User';

/** Par de tokens da API. Só a infra e o armazenamento seguro tocam nisso (RN 15). */
export type Tokens = { accessToken: string; refreshToken: string };

/** Guarda os tokens no armazenamento seguro do sistema (Keychain/Keystore). */
export interface TokenStore {
  load(): Promise<Tokens | null>;
  save(tokens: Tokens): Promise<void>;
  clear(): Promise<void>;
}

/** Preferências do aparelho que não são segredo, mas sobrevivem ao fechar o app. */
export interface PreferenceStore {
  getLastMode(): Promise<AppMode | null>;
  setLastMode(mode: AppMode): Promise<void>;
  /** Último token de push registrado na API, para remover no logout. */
  getPushToken(): Promise<string | null>;
  setPushToken(token: string | null): Promise<void>;
  /** Tempo online do dia do entregador (contado no aparelho). */
  getOnlineClock(): Promise<OnlineClock | null>;
  setOnlineClock(clock: OnlineClock): Promise<void>;
}

/** Conta logada. */
export interface SessionRepository {
  me(): Promise<User>;
  /** `PUT /me/phone`: telefone de contato, exigido para pedir (RN 2.0). */
  updatePhone(phone: string): Promise<User>;
  /** Encerra a sessão deste aparelho na API. Idempotente. */
  logout(): Promise<void>;
  /** `GET /me/terms`: versão vigente dos termos e se a conta já aceitou (RN 15). */
  termsStatus(): Promise<TermsStatus>;
  acceptTerms(version: string): Promise<TermsStatus>;
  /** `POST /me/identities/google` com o ID token do Google. */
  linkGoogle(idToken: string): Promise<void>;
  /** `DELETE /me/identities/google` (422 `LAST_LOGIN_METHOD`). */
  unlinkGoogle(): Promise<void>;
  /** `GET /me/data-export`: meus dados em JSON (LGPD, RN 15). */
  exportData(): Promise<string>;
  /** `POST /me/account-deletion` com `confirmation=EXCLUIR`. Irreversível. */
  deleteAccount(): Promise<void>;
}

export type TermsStatus = { currentVersion: string; upToDate: boolean };

/** Internet do aparelho (NetInfo). */
export interface Connectivity {
  /** Avisa já com o estado atual e a cada mudança. Devolve a função para parar. */
  subscribe(listener: (online: boolean) => void): () => void;
}

export type EmailCodeSent = { expiresIn: number; resendIn: number };

/** Dados do primeiro acesso (422 SIGNUP_DATA_REQUIRED), enviados com o mesmo código. */
export type SignupData = { name: string; phone: string; termsVersion: string };

export type AuthResult = { tokens: Tokens; user: User; newUser: boolean };

/** Login sem senha (RN 2.0). */
export interface AuthRepository {
  requestEmailCode(email: string): Promise<EmailCodeSent>;
  verifyEmailCode(input: { email: string; code: string; signup?: SignupData }): Promise<AuthResult>;
  /** `POST /auth/google`. Conta nova exige `termsVersion` (senão 422 SIGNUP_DATA_REQUIRED). */
  loginWithGoogle(input: { idToken: string; termsVersion?: string }): Promise<AuthResult>;
}

/** Conta Google do aparelho (Credential Manager no Android, Google Sign-In no iOS). */
export interface GoogleIdentity {
  /**
   * ID token para a API, ou `null` se a pessoa desistiu. `silent` reaproveita a conta já
   * escolhida (ex.: depois de aceitar os termos), sem abrir o seletor de novo.
   */
  signIn(options?: { silent?: boolean }): Promise<string | null>;
  signOut(): Promise<void>;
}

export type DevicePlatform = 'ANDROID' | 'IOS';

export type PushPermission = 'granted' | 'denied' | 'undetermined';

/** Dados que o back manda junto do push (FcmPushSender): `type`, `orderId` etc. */
export type PushData = Record<string, unknown>;

/** Notificações do sistema (FCM no Android; APNs no iOS, ver docs/adr/0002-push.md). */
export interface PushMessaging {
  permission(): Promise<PushPermission>;
  /** Abre o pedido do sistema. Devolve se ficou liberado. */
  requestPermission(): Promise<boolean>;
  /** Token do aparelho para o FCM, ou `null` onde não há push (simulador, Expo Go, web). */
  deviceToken(): Promise<{ token: string; platform: DevicePlatform } | null>;
  /** O sistema trocou o token. Devolve a função para parar de ouvir. */
  onTokenChange(listener: (token: string) => void): () => void;
  /** A pessoa tocou numa notificação (com o app aberto ou em segundo plano). */
  onOpened(listener: (data: PushData) => void): () => void;
  /** Notificação que abriu o app fechado, se houver. */
  initialOpened(): Promise<PushData | null>;
}

/** `PUT` e `DELETE /api/v1/me/device-token`. */
export interface DeviceRepository {
  register(token: string, platform: DevicePlatform): Promise<void>;
  unregister(token: string): Promise<void>;
}

export type GeoPosition = { latitude: number; longitude: number };

export type LocationPermission = 'granted' | 'foregroundOnly' | 'denied';

/**
 * Localização do entregador em segundo plano (RN 10). Só roda enquanto ele está online;
 * cada posição vai para `PUT /couriers/me/location`.
 */
export interface LocationTracker {
  permission(): Promise<LocationPermission>;
  /** Pede primeiro "durante o uso" e depois "sempre". */
  requestPermission(): Promise<LocationPermission>;
  isTracking(): Promise<boolean>;
  /** Localização (GPS) do aparelho ligada. */
  servicesEnabled(): Promise<boolean>;
  start(): Promise<void>;
  stop(): Promise<void>;
}

/** `/api/v1/customer/addresses` (RN 2.1). */
export interface AddressRepository {
  list(): Promise<Address[]>;
  create(draft: AddressDraft, makeDefault: boolean): Promise<Address>;
  update(id: string, draft: AddressDraft): Promise<Address>;
  makeDefault(id: string): Promise<Address>;
  remove(id: string): Promise<void>;
}

/** Cidades ativas (`GET /public/cities`) e pedido de cidade nova (`POST /public/leads`). */
export interface CityRepository {
  listActive(): Promise<City[]>;
  requestCity(input: { name: string; email: string; city: string; state: string }): Promise<void>;
}

/** Geocodificação no aparelho (Mapbox, token público). */
export interface Geocoder {
  search(query: string, near?: GeoPosition | null): Promise<GeocodedPlace[]>;
  reverse(position: GeoPosition): Promise<GeocodedPlace | null>;
}

/** Posição atual, com o pedido de permissão "durante o uso". `null` se recusada. */
export interface CurrentPosition {
  get(): Promise<GeoPosition | null>;
}

/** Vitrine do cliente (`/api/v1/customer/stores`, RN 5). */
export interface StorefrontRepository {
  list(addressId: string, filter: StoreFilter, page: number): Promise<StorePage>;
  favorite(storeId: string): Promise<void>;
  unfavorite(storeId: string): Promise<void>;
  /** `GET /customer/stores/{id}?addressId=`: loja cotada para o endereço. */
  get(storeId: string, addressId: string): Promise<StoreDetail>;
  /** `GET /customer/stores/{id}/menu`. */
  menu(storeId: string): Promise<Menu>;
}

/** Sacola guardada no aparelho (AsyncStorage): só ids, nomes e preços, nada sensível. */
export interface CartStorage {
  load(): Promise<Cart | null>;
  save(cart: Cart | null): Promise<void>;
}

/** Pedidos do cliente (`/api/v1/customer/orders`, RN 6, RN 7). */
export interface OrderRepository {
  /** `POST /preview`: mesmas validações e valores do checkout, sem criar o pedido. */
  preview(request: CheckoutRequest): Promise<CheckoutPreview>;
  /** `POST` com `Idempotency-Key`: a mesma chave devolve o mesmo pedido. */
  place(request: CheckoutRequest, idempotencyKey: string): Promise<PlacedOrder>;
  get(orderId: string): Promise<PlacedOrder>;
  /** `GET /{id}/pix` (Pix de desenvolvimento até o provedor de pagamentos). */
  pix(orderId: string): Promise<PixCharge>;
  /** `POST /{id}/confirm-payment`: confirmação falsa, só no modo de desenvolvimento da API. */
  confirmPayment(orderId: string): Promise<PlacedOrder>;
  /** `GET /{id}`: o pedido completo, para o acompanhamento. */
  detail(orderId: string): Promise<OrderDetail>;
  /** `POST /{id}/cancel`: antes do aceite cancela; depois abre um pedido à loja (RN 6.4). */
  cancel(orderId: string, reason: string): Promise<OrderDetail>;
  /** `GET /customer/orders`: meus pedidos, do mais recente. */
  list(page: number, size: number): Promise<OrderPage>;
}

/** Avaliação do pedido (RN 11). */
export interface ReviewRepository {
  /** `null` quando ainda não avaliou (404 da API). */
  mine(orderId: string): Promise<Review | null>;
  create(orderId: string, draft: ReviewDraft): Promise<Review>;
}

/** Ocorrências (RN 14), com fotos em multipart. */
export interface SupportRepository {
  open(
    orderId: string,
    type: IncidentType,
    description: string,
    photos: LocalPhoto[],
  ): Promise<Ticket>;
  mine(): Promise<Ticket[]>;
}

/** Cadastro do entregador (`/couriers/me`, RN 2.4). */
export interface CourierRepository {
  /** `null` quando a pessoa ainda não se cadastrou. */
  mine(): Promise<Courier | null>;
  /** Cria o cadastro e dá o papel COURIER à conta. */
  register(draft: CourierDraft): Promise<Courier>;
  update(draft: CourierDraft): Promise<Courier>;
  documents(): Promise<CourierDocument[]>;
  /** Multipart: `type` e `file`. */
  uploadDocument(type: DocumentType, photo: LocalPhoto): Promise<CourierDocument>;
  deleteDocument(id: string): Promise<void>;
  submit(): Promise<Courier>;
}

/** Presença do entregador: `/couriers/me/presence`, `/online` e `/offline` (RN 2.4, RN 10). */
export interface PresenceRepository {
  get(): Promise<Presence>;
  /** Só entregador aprovado (422 `COURIER_NOT_APPROVED`). Já vai com a posição atual. */
  goOnline(position: GeoPosition): Promise<Presence>;
  goOffline(): Promise<Presence>;
}

/** Ofertas e corrida do entregador (`/couriers/me/offers` e `/deliveries`, RN 10, RN 6.5). */
export interface DeliveryRepository {
  offers(): Promise<Offer[]>;
  /** 409 `OFFER_NOT_AVAILABLE` se expirou ou outro pegou. */
  accept(offerId: string): Promise<void>;
  reject(offerId: string): Promise<void>;
  /** `null` quando não há corrida em andamento. */
  current(): Promise<CurrentDelivery | null>;
  arrive(deliveryId: string): Promise<CurrentDelivery>;
  pickUp(deliveryId: string): Promise<CurrentDelivery>;
  /** 422 `INVALID_DELIVERY_CODE`, `DELIVERY_CODE_LOCKED` ou `DOCUMENT_CHECK_REQUIRED`. */
  complete(deliveryId: string, code: string, documentChecked: boolean): Promise<CurrentDelivery>;
  /** Plano B: foto + posição; fica sujeito a revisão. */
  completeWithProof(
    deliveryId: string,
    photo: LocalPhoto,
    position: GeoPosition,
    documentChecked: boolean,
  ): Promise<CurrentDelivery>;
  reportIssue(deliveryId: string, reason: string): Promise<CurrentDelivery>;
  returnToStore(deliveryId: string, reason: string): Promise<void>;
}

/** Extrato do entregador (`/couriers/me/statement`, RN 8). Mais recentes primeiro; até 100 por página. */
export interface EarningsRepository {
  statement(page: number, size: number): Promise<Statement>;
}

/** Pedidos da loja para o dono e os atendentes (`/store/...`, RN 2.3, RN 6.4). */
export interface StoreOrderRepository {
  memberships(): Promise<Membership[]>;
  /** Pedidos ativos (do aguardando aceite até a entrega). */
  active(storeId: string): Promise<StaffOrder[]>;
  accept(storeId: string, orderId: string): Promise<StaffOrder>;
  /** Motivo obrigatório (RN 6.4). */
  reject(storeId: string, orderId: string, reason: string): Promise<StaffOrder>;
  ready(storeId: string, orderId: string): Promise<StaffOrder>;
  /** Retirada no balcão: o cliente levou. */
  handOver(storeId: string, orderId: string): Promise<StaffOrder>;
}

/** Pausa e esgotados da loja (RN 4.3, RN 2.3). */
export interface StoreOperationRepository {
  status(storeId: string): Promise<OperationStatus>;
  /** `minutes = null`: vale até retomar. */
  pause(storeId: string, reason: string, minutes: number | null): Promise<OperationStatus>;
  resume(storeId: string): Promise<OperationStatus>;
  products(storeId: string): Promise<StockProduct[]>;
  setProductAvailability(storeId: string, productId: string, available: boolean): Promise<void>;
  setOptionAvailability(storeId: string, optionId: string, available: boolean): Promise<void>;
}

/** Alerta contínuo de pedido novo: som em loop e vibração (RN 13). */
export interface AlertSound {
  start(): Promise<void>;
  stop(): Promise<void>;
}

/** Fotos tiradas pelo app no cache dele (nunca na galeria, RN 15). */
export interface PhotoCache {
  discard(uri: string): Promise<void>;
}

/** Chat do pedido com a loja ou com o entregador (RN 13). */
export interface ChatRepository {
  history(orderId: string, peer: ChatPeer): Promise<ChatThread>;
  send(orderId: string, peer: ChatPeer, body: string): Promise<ChatMessage>;
}

/** `reconnecting`: já esteve conectado e caiu; as assinaturas voltam sozinhas ao reconectar. */
export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

/** Canal de tempo real (RN 13). A infra implementa com STOMP sobre WebSocket. */
export interface RealtimeGateway {
  start(): void;
  stop(): Promise<void>;
  /** Assina um destino; a assinatura sobrevive a quedas. Devolve a função para cancelar. */
  subscribe<T>(destination: string, handler: (payload: T) => void): () => void;
  status(): ConnectionStatus;
  onStatus(listener: () => void): () => void;
}
