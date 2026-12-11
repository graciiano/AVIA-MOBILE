import { addressLine, matchCity } from './Address';

const cities = [
  { id: 'c1', name: 'Divinópolis', state: 'MG' },
  { id: 'c2', name: 'São Paulo', state: 'SP' },
];

describe('endereço', () => {
  it('acha a cidade ativa sem ligar para acento e caixa', () => {
    expect(matchCity(cities, { city: 'divinopolis', state: 'mg' })?.id).toBe('c1');
    expect(matchCity(cities, { city: 'Itaúna', state: 'MG' })).toBeNull();
    expect(matchCity(cities, { city: 'São Paulo', state: 'RJ' })).toBeNull();
  });

  it('monta a linha do endereço', () => {
    expect(
      addressLine({
        street: 'Rua das Flores',
        number: '120',
        complement: null,
        district: 'Centro',
      }),
    ).toBe('Rua das Flores, 120 — Centro');
    expect(
      addressLine({
        street: 'Av. Primeiro de Junho',
        number: '500',
        complement: 'sala 12',
        district: 'Centro',
      }),
    ).toBe('Av. Primeiro de Junho, 500 — sala 12 — Centro');
  });
});
