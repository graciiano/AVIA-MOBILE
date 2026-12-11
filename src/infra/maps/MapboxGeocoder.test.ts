import { MapboxGeocoder } from './MapboxGeocoder';

const feature = {
  properties: {
    name: 'Rua das Flores 120',
    full_address: 'Rua das Flores 120, Centro, Divinópolis - Minas Gerais, 35500-000, Brasil',
    coordinates: { latitude: -20.14, longitude: -44.88 },
    context: {
      address: { address_number: '120', street_name: 'Rua das Flores' },
      neighborhood: { name: 'Centro' },
      place: { name: 'Divinópolis' },
      region: { region_code: 'mg' },
      postcode: { name: '35500-000' },
    },
  },
};

const okFetch = jest.fn(async (_url: string) => ({
  ok: true,
  json: async () => ({ features: [feature] }),
}));

describe('MapboxGeocoder', () => {
  it('busca no Brasil, perto da posição, e converte o resultado', async () => {
    const geocoder = new MapboxGeocoder('pk.test', okFetch as unknown as typeof fetch);
    const [place] = await geocoder.search('Rua das Flores 120', { latitude: -20, longitude: -44 });
    const url = okFetch.mock.calls[0]![0];
    expect(url).toContain('country=br');
    expect(url).toContain('proximity=-44%2C-20');
    expect(place).toMatchObject({
      street: 'Rua das Flores',
      number: '120',
      district: 'Centro',
      city: 'Divinópolis',
      state: 'MG',
      zipCode: '35500-000',
    });
  });

  it('o reverso mantém a posição do pino', async () => {
    const geocoder = new MapboxGeocoder('pk.test', okFetch as unknown as typeof fetch);
    const place = await geocoder.reverse({ latitude: -20.1401, longitude: -44.8801 });
    expect(place).toMatchObject({
      latitude: -20.1401,
      longitude: -44.8801,
      street: 'Rua das Flores',
    });
  });

  it('sem token não chama a rede', async () => {
    const fetcher = jest.fn();
    const geocoder = new MapboxGeocoder('', fetcher as unknown as typeof fetch);
    expect(await geocoder.search('Rua das Flores')).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
