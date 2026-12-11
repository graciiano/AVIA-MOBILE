import type { GeocodedPlace } from '@/domain/entities/Address';
import type { GeoPosition, Geocoder } from '@/domain/ports';

const BASE = 'https://api.mapbox.com/search/geocode/v6';

type Feature = {
  properties: {
    name?: string;
    full_address?: string;
    place_formatted?: string;
    coordinates: { latitude: number; longitude: number };
    context?: {
      address?: { address_number?: string; street_name?: string };
      street?: { name?: string };
      neighborhood?: { name?: string };
      locality?: { name?: string };
      place?: { name?: string };
      region?: { region_code?: string; name?: string };
      postcode?: { name?: string };
    };
  };
};

/** Converte um resultado da Geocoding API v6 da Mapbox. */
export function toPlace(feature: Feature): GeocodedPlace {
  const { context = {}, coordinates } = feature.properties;
  return {
    street: context.address?.street_name ?? context.street?.name ?? feature.properties.name ?? '',
    number: context.address?.address_number ?? '',
    district: context.neighborhood?.name ?? context.locality?.name ?? '',
    zipCode: context.postcode?.name ?? null,
    city: context.place?.name ?? '',
    state: (context.region?.region_code ?? '').toUpperCase(),
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    description:
      feature.properties.full_address ??
      [feature.properties.name, feature.properties.place_formatted].filter(Boolean).join(', '),
  };
}

/** Geocodificação pela Mapbox com o token público (pk.*). Sem token, não acha nada. */
export class MapboxGeocoder implements Geocoder {
  constructor(
    private readonly token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '',
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async search(query: string, near?: GeoPosition | null): Promise<GeocodedPlace[]> {
    if (!this.token || query.trim().length < 3) return [];
    const params = new URLSearchParams({
      q: query,
      country: 'br',
      language: 'pt',
      types: 'address,street',
      limit: '6',
      access_token: this.token,
    });
    if (near) params.set('proximity', `${near.longitude},${near.latitude}`);
    return this.features(`${BASE}/forward?${params}`);
  }

  async reverse(position: GeoPosition): Promise<GeocodedPlace | null> {
    if (!this.token) return null;
    const params = new URLSearchParams({
      longitude: String(position.longitude),
      latitude: String(position.latitude),
      types: 'address',
      language: 'pt',
      limit: '1',
      access_token: this.token,
    });
    const [first] = await this.features(`${BASE}/reverse?${params}`);
    return first ? { ...first, latitude: position.latitude, longitude: position.longitude } : null;
  }

  private async features(url: string): Promise<GeocodedPlace[]> {
    const response = await this.fetcher(url);
    if (!response.ok) return [];
    const body = (await response.json()) as { features?: Feature[] };
    return (body.features ?? []).map(toPlace);
  }
}
