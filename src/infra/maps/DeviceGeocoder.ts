import * as Location from 'expo-location';

import type { GeocodedPlace } from '@/domain/entities/Address';
import type { GeoPosition, Geocoder } from '@/domain/ports';

const UF: Record<string, string> = {
  acre: 'AC',
  alagoas: 'AL',
  amapa: 'AP',
  amazonas: 'AM',
  bahia: 'BA',
  ceara: 'CE',
  'distrito federal': 'DF',
  'espirito santo': 'ES',
  goias: 'GO',
  maranhao: 'MA',
  'mato grosso': 'MT',
  'mato grosso do sul': 'MS',
  'minas gerais': 'MG',
  para: 'PA',
  paraiba: 'PB',
  parana: 'PR',
  pernambuco: 'PE',
  piaui: 'PI',
  'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN',
  'rio grande do sul': 'RS',
  rondonia: 'RO',
  roraima: 'RR',
  'santa catarina': 'SC',
  'sao paulo': 'SP',
  sergipe: 'SE',
  tocantins: 'TO',
};

const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** O iOS devolve "MG" ou "Minas Gerais"; a API e a lista de cidades usam a sigla. */
export function toUf(region: string | null | undefined): string {
  if (!region) return '';
  if (/^[A-Za-z]{2}$/.test(region.trim())) return region.trim().toUpperCase();
  return UF[fold(region)] ?? region;
}

/** Converte o endereço do geocodificador do aparelho (iOS e Android). */
export function toDevicePlace(
  address: Location.LocationGeocodedAddress,
  position: GeoPosition,
): GeocodedPlace {
  const street = address.street ?? address.name ?? '';
  const number = address.streetNumber ?? '';
  // No Android a cidade costuma vir em `subregion`.
  const city = address.city ?? address.subregion ?? '';
  const state = toUf(address.region);
  return {
    street,
    number,
    district: address.district ?? '',
    zipCode: address.postalCode?.replace(/\D/g, '') || null,
    city,
    state,
    latitude: position.latitude,
    longitude: position.longitude,
    description:
      address.formattedAddress ??
      [[street, number].filter(Boolean).join(', '), city && state ? `${city} - ${state}` : city]
        .filter(Boolean)
        .join(' · '),
  };
}

/**
 * Geocodificação do próprio aparelho (`expo-location`: Apple no iOS, Google no Android), sem
 * chave. Funciona no Expo Go; é a reserva quando a Mapbox não tem token ou não acha.
 */
export class DeviceGeocoder implements Geocoder {
  async search(query: string): Promise<GeocodedPlace[]> {
    if (query.trim().length < 3) return [];
    const found = await Location.geocodeAsync(`${query}, Brasil`);
    const places = await Promise.all(
      found.slice(0, 3).map(async (point) => {
        const position = { latitude: point.latitude, longitude: point.longitude };
        return this.reverse(position);
      }),
    );
    return places.filter((place): place is GeocodedPlace => place !== null);
  }

  async reverse(position: GeoPosition): Promise<GeocodedPlace | null> {
    const [first] = await Location.reverseGeocodeAsync(position);
    return first ? toDevicePlace(first, position) : null;
  }
}

/** Tenta o primeiro geocodificador e, sem resultado ou com erro, o segundo. */
export class FallbackGeocoder implements Geocoder {
  constructor(
    private readonly primary: Geocoder,
    private readonly fallback: Geocoder,
  ) {}

  async search(query: string, near?: GeoPosition | null): Promise<GeocodedPlace[]> {
    const first = await this.primary.search(query, near).catch(() => []);
    return first.length ? first : this.fallback.search(query, near).catch(() => []);
  }

  async reverse(position: GeoPosition): Promise<GeocodedPlace | null> {
    const first = await this.primary.reverse(position).catch(() => null);
    return first ?? this.fallback.reverse(position).catch(() => null);
  }
}
