/**
 * O SDK nativo da Mapbox só baixa com o token secreto RNMAPBOX_MAPS_DOWNLOAD_TOKEN (sk.*,
 * escopo DOWNLOADS:READ), guardado nas variáveis do EAS. Sem ele, o módulo fica fora do build
 * e o AppMap mostra o aviso, em vez de o build quebrar.
 */
const withMapbox = Boolean(process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN);

module.exports = {
  dependencies: withMapbox ? {} : { '@rnmapbox/maps': { platforms: { android: null, ios: null } } },
};
