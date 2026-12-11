import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Cart } from '@/domain/entities/Cart';
import type { CartStorage } from '@/domain/ports';

const KEY = 'avia.cart.v1';

/** Sacola no AsyncStorage: não é dado sensível (RN 15), só ids, nomes e preços. */
export class AsyncCartStorage implements CartStorage {
  async load(): Promise<Cart | null> {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    try {
      const cart = JSON.parse(raw) as Cart;
      return Array.isArray(cart.items) && cart.items.length > 0 ? cart : null;
    } catch {
      return null;
    }
  }

  async save(cart: Cart | null): Promise<void> {
    if (cart) await AsyncStorage.setItem(KEY, JSON.stringify(cart));
    else await AsyncStorage.removeItem(KEY);
  }
}
