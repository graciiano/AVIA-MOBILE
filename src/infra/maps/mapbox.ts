import Mapbox from '@rnmapbox/maps';

/** Token público da Mapbox (pk.*), das variáveis do EAS. Sem ele o mapa mostra o aviso. */
export function initMaps() {
  const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
  if (!token) return;
  try {
    Mapbox.setAccessToken(token);
  } catch {
    // Expo Go não tem o módulo nativo: o AppMap mostra o aviso.
  }
}
