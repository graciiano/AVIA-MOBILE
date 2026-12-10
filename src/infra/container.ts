import { sessionExpired } from '@/application/session/sessionSlice';
import { makeStore } from '@/application/store';

import { API_URL } from './config';
import { HttpClient } from './http/HttpClient';
import { HttpAuthRepository } from './repositories/HttpAuthRepository';
import { HttpSessionRepository } from './repositories/HttpSessionRepository';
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
  });
  http.onSessionExpired = () => store.dispatch(sessionExpired());
  return store;
}
