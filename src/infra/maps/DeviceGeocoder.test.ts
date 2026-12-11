import type { GeocodedPlace } from '@/domain/entities/Address';
import type { Geocoder } from '@/domain/ports';

import { FallbackGeocoder, toDevicePlace, toUf } from './DeviceGeocoder';

const place = { street: 'Rua A', city: 'Itajubá' } as GeocodedPlace;
const geocoder = (search: GeocodedPlace[] | Error, reverse: GeocodedPlace | null): Geocoder => ({
  search: jest.fn(async () => {
    if (search instanceof Error) throw search;
    return search;
  }),
  reverse: jest.fn(async () => reverse),
});

describe('geocodificador do aparelho', () => {
  it('converte o estado por extenso para a sigla', () => {
    expect(toUf('Minas Gerais')).toBe('MG');
    expect(toUf('são paulo')).toBe('SP');
    expect(toUf('mg')).toBe('MG');
    expect(toUf(null)).toBe('');
  });

  it('usa a subregião como cidade no Android e limpa o CEP', () => {
    const result = toDevicePlace(
      {
        street: 'Rua Coronel Rennó',
        streetNumber: '120',
        district: 'Centro',
        city: null,
        subregion: 'Itajubá',
        region: 'Minas Gerais',
        postalCode: '37500-050',
        name: null,
        country: 'Brasil',
        isoCountryCode: 'BR',
        timezone: null,
        formattedAddress: null,
      },
      { latitude: -22.42, longitude: -45.45 },
    );
    expect(result).toMatchObject({
      street: 'Rua Coronel Rennó',
      number: '120',
      city: 'Itajubá',
      state: 'MG',
      zipCode: '37500050',
      description: 'Rua Coronel Rennó, 120 · Itajubá - MG',
    });
  });

  it('cai no segundo geocodificador quando o primeiro não acha ou falha', async () => {
    const empty = new FallbackGeocoder(geocoder([], null), geocoder([place], place));
    expect(await empty.search('Rua A')).toEqual([place]);
    expect(await empty.reverse({ latitude: 0, longitude: 0 })).toBe(place);

    const failing = new FallbackGeocoder(
      geocoder(new Error('rede'), null),
      geocoder([place], null),
    );
    expect(await failing.search('Rua A')).toEqual([place]);
  });
});
