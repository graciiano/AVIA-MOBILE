import * as Crypto from 'expo-crypto';

import { LocationOutbox } from '@/application/courier/locationOutbox';
import { checkTerms, sessionExpired } from '@/application/session/sessionSlice';
import { makeStore } from '@/application/store';

import { API_URL } from './config';
import { HttpClient } from './http/HttpClient';
import { createStompGateway, websocketUrl } from './realtime/StompRealtimeGateway';
import { NativeGoogleIdentity } from './auth/NativeGoogleIdentity';
import { ExpoCurrentPosition } from './location/ExpoCurrentPosition';
import { ExpoLocationTracker, setLocationSink } from './location/ExpoLocationTracker';
import { DeviceGeocoder, FallbackGeocoder } from './maps/DeviceGeocoder';
import { MapboxGeocoder } from './maps/MapboxGeocoder';
import { NetInfoConnectivity } from './network/NetInfoConnectivity';
import { HttpCourierRepository } from './repositories/HttpCourierRepository';
import { HttpPresenceRepository } from './repositories/HttpPresenceRepository';
import { HttpDeliveryRepository } from './repositories/HttpDeliveryRepository';
import { HttpEarningsRepository } from './repositories/HttpEarningsRepository';
import { HttpStoreOperationRepository } from './repositories/HttpStoreOperationRepository';
import { HttpStoreOrderRepository } from './repositories/HttpStoreOrderRepository';
import { ExpoAlertSound } from './sound/ExpoAlertSound';
import { FilePhotoCache } from './storage/FilePhotoCache';
import { ExpoPushMessaging } from './push/ExpoPushMessaging';
import { HttpAddressRepository } from './repositories/HttpAddressRepository';
import { HttpAuthRepository } from './repositories/HttpAuthRepository';
import { HttpChatRepository } from './repositories/HttpChatRepository';
import { HttpCityRepository } from './repositories/HttpCityRepository';
import { HttpDeviceRepository } from './repositories/HttpDeviceRepository';
import { HttpOrderRepository } from './repositories/HttpOrderRepository';
import { HttpReviewRepository } from './repositories/HttpReviewRepository';
import { HttpSessionRepository } from './repositories/HttpSessionRepository';
import { HttpStorefrontRepository } from './repositories/HttpStorefrontRepository';
import { HttpSupportRepository } from './repositories/HttpSupportRepository';
import { AsyncCartStorage } from './storage/AsyncCartStorage';
import { createDeviceId, SecurePreferenceStore, SecureTokenStore } from './storage/SecureStorage';

/** Raiz de composição: liga as implementações da infra às portas e cria o store. */
export function createAppStore() {
  const tokens = new SecureTokenStore();
  const deviceId = createDeviceId();
  const http = new HttpClient({ baseUrl: API_URL, tokens, deviceId });
  const realtime = createStompGateway({
    url: websocketUrl(API_URL),
    getAuthorization: () => bearer(tokens, http),
  });
  const store = makeStore({
    auth: new HttpAuthRepository(http, deviceId),
    tokens,
    preferences: new SecurePreferenceStore(),
    session: new HttpSessionRepository(http, tokens),
    push: new ExpoPushMessaging(),
    devices: new HttpDeviceRepository(http),
    location: new ExpoLocationTracker(),
    google: new NativeGoogleIdentity(),
    addresses: new HttpAddressRepository(http),
    cities: new HttpCityRepository(http),
    geocoder: new FallbackGeocoder(new MapboxGeocoder(), new DeviceGeocoder()),
    position: new ExpoCurrentPosition(),
    storefront: new HttpStorefrontRepository(http),
    cartStorage: new AsyncCartStorage(),
    orders: new HttpOrderRepository(http),
    chat: new HttpChatRepository(http),
    realtime,
    reviews: new HttpReviewRepository(http),
    support: new HttpSupportRepository(http),
    couriers: new HttpCourierRepository(http),
    photos: new FilePhotoCache(),
    presence: new HttpPresenceRepository(http),
    deliveries: new HttpDeliveryRepository(http),
    earnings: new HttpEarningsRepository(http),
    storeOrders: new HttpStoreOrderRepository(http),
    storeOperation: new HttpStoreOperationRepository(http),
    alert: new ExpoAlertSound(),
    connectivity: new NetInfoConnectivity(),
    newKey: () => Crypto.randomUUID(),
  });
  // Sem rede, segura a posição mais recente e manda na próxima (RN 10).
  const outbox = new LocationOutbox((position) => http.put('/couriers/me/location', position));
  setLocationSink((position) => outbox.push(position));
  http.onTermsOutdated = () => store.dispatch(checkTerms());
  http.onSessionExpired = () => {
    void realtime.stop();
    store.dispatch(sessionExpired());
  };
  return store;
}

/** Segundos até o `exp` do JWT (só lê o payload; quem valida é o back). */
function secondsToExpire(jwt: string): number {
  try {
    const payload = JSON.parse(atob(jwt.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as {
      exp?: number;
    };
    return payload.exp ? payload.exp - Date.now() / 1000 : Infinity;
  } catch {
    return 0;
  }
}

/** Bearer para o CONNECT do STOMP: troca o token antes se ele está para vencer. */
async function bearer(tokens: SecureTokenStore, http: HttpClient): Promise<string | null> {
  let stored = await tokens.load();
  if (stored && secondsToExpire(stored.accessToken) < 30 && (await http.refresh())) {
    stored = await tokens.load();
  }
  return stored ? `Bearer ${stored.accessToken}` : null;
}
