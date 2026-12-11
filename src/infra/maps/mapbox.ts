type MapboxModule = typeof import('@rnmapbox/maps');

/**
 * Token público da Mapbox (pk.*), das variáveis do EAS. Sem ele o mapa mostra o aviso.
 * O módulo é carregado só aqui dentro: no Expo Go o código nativo não existe e o import no topo
 * derrubaria o app inteiro ao abrir.
 */
export function initMaps() {
  const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
  if (!token) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: Mapbox } = require('@rnmapbox/maps') as MapboxModule;
    Mapbox.setAccessToken(token);
  } catch {
    // Expo Go não tem o módulo nativo: o AppMap mostra o aviso.
  }
}
