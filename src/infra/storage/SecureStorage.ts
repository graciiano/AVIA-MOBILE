import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { isAppMode, type AppMode } from '@/domain/entities/AppMode';
import type { OnlineClock } from '@/domain/entities/Presence';
import type { PreferenceStore, Tokens, TokenStore } from '@/domain/ports';

/**
 * Tudo no Keychain (iOS) / Keystore (Android) via expo-secure-store, nunca no AsyncStorage (RN 15).
 * `AFTER_FIRST_UNLOCK`: a sessão precisa valer com a tela bloqueada (entregador em rota).
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const KEYS = {
  accessToken: 'avia.accessToken',
  refreshToken: 'avia.refreshToken',
  deviceId: 'avia.deviceId',
  lastMode: 'avia.lastMode',
  pushToken: 'avia.pushToken',
  onlineClock: 'avia.onlineClock',
} as const;

export class SecureTokenStore implements TokenStore {
  async load(): Promise<Tokens | null> {
    const [accessToken, refreshToken] = await Promise.all([
      SecureStore.getItemAsync(KEYS.accessToken, OPTIONS),
      SecureStore.getItemAsync(KEYS.refreshToken, OPTIONS),
    ]);
    return accessToken && refreshToken ? { accessToken, refreshToken } : null;
  }

  async save({ accessToken, refreshToken }: Tokens): Promise<void> {
    await SecureStore.setItemAsync(KEYS.accessToken, accessToken, OPTIONS);
    await SecureStore.setItemAsync(KEYS.refreshToken, refreshToken, OPTIONS);
  }

  async clear(): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(KEYS.accessToken, OPTIONS),
      SecureStore.deleteItemAsync(KEYS.refreshToken, OPTIONS),
    ]);
  }
}

export class SecurePreferenceStore implements PreferenceStore {
  async getLastMode(): Promise<AppMode | null> {
    const value = await SecureStore.getItemAsync(KEYS.lastMode, OPTIONS);
    return isAppMode(value) ? value : null;
  }

  async setLastMode(mode: AppMode): Promise<void> {
    await SecureStore.setItemAsync(KEYS.lastMode, mode, OPTIONS);
  }

  getPushToken(): Promise<string | null> {
    return SecureStore.getItemAsync(KEYS.pushToken, OPTIONS);
  }

  async setPushToken(token: string | null): Promise<void> {
    if (token) await SecureStore.setItemAsync(KEYS.pushToken, token, OPTIONS);
    else await SecureStore.deleteItemAsync(KEYS.pushToken, OPTIONS);
  }

  async getOnlineClock(): Promise<OnlineClock | null> {
    const raw = await SecureStore.getItemAsync(KEYS.onlineClock, OPTIONS);
    if (!raw) return null;
    try {
      const value = JSON.parse(raw) as OnlineClock;
      return typeof value.day === 'string' && typeof value.seconds === 'number' ? value : null;
    } catch {
      return null;
    }
  }

  async setOnlineClock(clock: OnlineClock): Promise<void> {
    await SecureStore.setItemAsync(KEYS.onlineClock, JSON.stringify(clock), OPTIONS);
  }
}

/** Identificador estável desta instalação, mandado no refresh (`deviceId`). */
export function createDeviceId(): () => Promise<string> {
  let cached: Promise<string> | null = null;
  return () => {
    cached ??= (async () => {
      const existing = await SecureStore.getItemAsync(KEYS.deviceId, OPTIONS);
      if (existing) return existing;
      const created = Crypto.randomUUID();
      await SecureStore.setItemAsync(KEYS.deviceId, created, OPTIONS);
      return created;
    })();
    return cached;
  };
}
