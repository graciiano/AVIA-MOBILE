import { findCities, servedStates } from './ServedCities';

const cities = [
  { id: 'it', name: 'Itajubá', state: 'MG' },
  { id: 'an', name: 'Alagoa Nova', state: 'PB' },
  { id: 'pa', name: 'Pouso Alegre', state: 'MG' },
];

describe('cidades atendidas', () => {
  it('lista só as UFs com cidade, pelo nome do estado, com a contagem', () => {
    expect(servedStates(cities)).toEqual([
      { uf: 'MG', name: 'Minas Gerais', count: 2 },
      { uf: 'PB', name: 'Paraíba', count: 1 },
    ]);
  });

  it('filtra pela UF e busca sem acento nem maiúscula, em ordem alfabética', () => {
    expect(findCities(cities, 'MG', '').map((city) => city.name)).toEqual([
      'Itajubá',
      'Pouso Alegre',
    ]);
    expect(findCities(cities, 'MG', 'ITAJUBA').map((city) => city.id)).toEqual(['it']);
    expect(findCities(cities, null, 'alagoa').map((city) => city.id)).toEqual(['an']);
    expect(findCities(cities, 'PB', 'pouso')).toEqual([]);
  });
});
