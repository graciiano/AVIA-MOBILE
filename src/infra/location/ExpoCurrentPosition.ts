import * as Location from 'expo-location';

import type { CurrentPosition, GeoPosition } from '@/domain/ports';

/** Posição atual "durante o uso", para sugerir o endereço (não liga o rastreio do entregador). */
export class ExpoCurrentPosition implements CurrentPosition {
  async get(): Promise<GeoPosition | null> {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
    const fix =
      last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
  }
}
