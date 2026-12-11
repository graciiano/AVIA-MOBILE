import * as Crypto from 'expo-crypto';

import { sessionExpired } from '@/application/session/sessionSlice';
import { makeStore } from '@/application/store';

import { API_URL } from './config';
import { HttpClient } from './http/HttpClient';
import { NativeGoogleIdentity } from './auth/NativeGoogleIdentity';
import { ExpoCurrentPosition } from './location/ExpoCurrentPosition';
import { ExpoLocationTracker, setLocationSink } from './location/ExpoLocationTracker';
import { MapboxGeocoder } from './maps/MapboxGeocoder';
import { ExpoPushMessaging } from './push/ExpoPushMessaging';
import { HttpAddressRepository } from './repositories/HttpAddressRepository';
import { HttpAuthRepository } from './repositories/HttpAuthRepository';
import { HttpCityRepository } from './repositories/HttpCityRepository';
import { HttpDeviceRepository } from './repositories/HttpDeviceRepository';
import { HttpOrderRepository } from './repositories/HttpOrderRepository';
import { HttpSessionRepository } from './repositories/HttpSessionRepository';
import { HttpStorefrontRepository } from './repositories/HttpStorefrontRepository';
import { AsyncCartStorage } from './storage/AsyncCartStorage';
import { createDeviceId, SecurePreferenceStore, SecureTokenStore } from './storage/SecureStorage';

/** Raiz de composição: liga as implementações da infra às portas e cria o store. */
export function createAppStore() {
  const tokens = new SecureTokenStore();
  const deviceId = createDeviceId();
  const http = new HttpClient({ baseUrl: API_URL, tokens, deviceId });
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
    geocoder: new MapboxGeocoder(),
    position: new ExpoCurrentPosition(),
    storefront: new HttpStorefrontRepository(http),
    cartStorage: new AsyncCartStorage(),
    orders: new HttpOrderRepository(http),
    newKey: () => Crypto.randomUUID(),
  });
  setLocationSink((position) => http.put('/couriers/me/location', position));
  http.onSessionExpired = () => store.dispatch(sessionExpired());
  return store;
}
