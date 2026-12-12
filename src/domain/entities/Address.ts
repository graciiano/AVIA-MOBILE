/** Cidade atendida (`GET /public/cities` só lista as ativas, RN 3). */
export type City = { id: string; name: string; state: string };

/** Endereço do cliente (RN 2.1): um é o padrão. */
export type Address = {
  id: string;
  cityId: string;
  label: string | null;
  street: string;
  number: string;
  complement: string | null;
  district: string;
  zipCode: string | null;
  reference: string | null;
  latitude: number;
  longitude: number;
  isDefault: boolean;
};

export type AddressDraft = Omit<Address, 'id' | 'isDefault'>;

/** Resultado da geocodificação (busca por texto, posição atual ou pino no mapa). */
export type GeocodedPlace = {
  street: string;
  number: string;
  district: string;
  zipCode: string | null;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  /** Texto para mostrar na lista de resultados. */
  description: string;
};

/** Texto sem acento, sem espaços nas pontas e em minúsculas, para comparar nomes. */
export const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

/** Cidade ativa do lugar geocodificado, comparando nome sem acento e UF. */
export function matchCity(cities: readonly City[], place: Pick<GeocodedPlace, 'city' | 'state'>) {
  return (
    cities.find(
      (city) => fold(city.name) === fold(place.city) && fold(city.state) === fold(place.state),
    ) ?? null
  );
}

/** "Rua das Flores, 120 — Centro". */
export function addressLine(
  address: Pick<Address, 'street' | 'number' | 'complement' | 'district'>,
) {
  const main = [address.street, address.number].filter(Boolean).join(', ');
  const extra = address.complement ? ` ${address.complement}` : '';
  return `${main}${extra ? ` —${extra}` : ''} — ${address.district}`.replace(/ — $/, '');
}

export const ADDRESS_LABELS = ['Casa', 'Trabalho'] as const;
