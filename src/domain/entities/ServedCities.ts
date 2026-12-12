import { type City, fold } from './Address';

/** Nome de cada UF, para o título da lista (RN 3: cidades atendidas por UF). */
export const UF_NAMES: Readonly<Record<string, string>> = {
  AC: 'Acre',
  AL: 'Alagoas',
  AP: 'Amapá',
  AM: 'Amazonas',
  BA: 'Bahia',
  CE: 'Ceará',
  DF: 'Distrito Federal',
  ES: 'Espírito Santo',
  GO: 'Goiás',
  MA: 'Maranhão',
  MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul',
  MG: 'Minas Gerais',
  PA: 'Pará',
  PB: 'Paraíba',
  PR: 'Paraná',
  PE: 'Pernambuco',
  PI: 'Piauí',
  RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul',
  RO: 'Rondônia',
  RR: 'Roraima',
  SC: 'Santa Catarina',
  SP: 'São Paulo',
  SE: 'Sergipe',
  TO: 'Tocantins',
};

export type ServedState = { uf: string; name: string; count: number };

export const ufName = (uf: string) => UF_NAMES[uf] ?? uf;

/** UFs com pelo menos uma cidade ativa, em ordem de nome, com quantas cidades cada uma tem. */
export function servedStates(cities: readonly City[]): ServedState[] {
  const counts = new Map<string, number>();
  for (const city of cities) counts.set(city.state, (counts.get(city.state) ?? 0) + 1);
  return [...counts]
    .map(([uf, count]) => ({ uf, name: ufName(uf), count }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Cidades da UF escolhida (ou de todas, sem UF) cujo nome contém o texto buscado, sem
 * diferenciar acento nem maiúscula. Em ordem alfabética.
 */
export function findCities(cities: readonly City[], uf: string | null, query: string): City[] {
  const term = fold(query);
  return cities
    .filter((city) => (!uf || city.state === uf) && (!term || fold(city.name).includes(term)))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
