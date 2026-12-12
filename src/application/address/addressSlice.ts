import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import {
  matchCity,
  type Address,
  type AddressDraft,
  type City,
  type GeocodedPlace,
} from '@/domain/entities/Address';
import type { GeoPosition } from '@/domain/ports';
import { isDomainError } from '@/domain/errors/DomainError';

import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';

type ThunkConfig = { extra: Dependencies; rejectValue: ErrorState };

export type AddressState = {
  items: Address[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: ErrorState | null;
  cities: City[] | null;
  /** Último endereço criado: a lista de escolha já vem com ele marcado. */
  lastCreatedId: string | null;
};

const initialState: AddressState = {
  items: [],
  status: 'idle',
  error: null,
  cities: null,
  lastCreatedId: null,
};

const sortDefaultFirst = (items: Address[]) =>
  [...items].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));

export const loadAddresses = createAsyncThunk<Address[], void, ThunkConfig>(
  'addresses/load',
  async (_, { extra, rejectWithValue }) => {
    try {
      return await extra.addresses.list();
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** Cidades ativas, buscadas uma vez por sessão do app. */
export const loadCities = createAsyncThunk<
  City[],
  void,
  ThunkConfig & { state: { addresses: AddressState } }
>('addresses/cities', async (_, { extra, getState, rejectWithValue }) => {
  const cached = getState().addresses.cities;
  if (cached) return cached;
  try {
    return await extra.cities.listActive();
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

export type SaveResult =
  | { status: 'saved'; address: Address; updated: boolean }
  /** RN 3: cidade fora da lista de ativas; a tela mostra o pedido de cidade nova. */
  | { status: 'notServed'; city: string; state: string };

const NOT_SERVED = ['CITY_NOT_SERVED', 'ADDRESS_OUTSIDE_CITY'];

/**
 * Salva o endereço (RN 2.1). A cidade vem do lugar geocodificado e precisa estar ativa (RN 3);
 * o primeiro endereço vira o padrão.
 */
export const saveAddress = createAsyncThunk<
  SaveResult,
  {
    id?: string;
    draft: Omit<AddressDraft, 'cityId'>;
    /** Do lugar geocodificado; vazios na edição sem mexer no pino. */
    city: string;
    state: string;
    /** Cidade já gravada, usada quando o lugar não foi geocodificado de novo. */
    cityId?: string;
  },
  ThunkConfig & { state: { addresses: AddressState } }
>(
  'addresses/save',
  async ({ id, draft, city, state, cityId }, { extra, dispatch, getState, rejectWithValue }) => {
    try {
      let resolved = cityId;
      if (city || !resolved) {
        const cities = await dispatch(loadCities()).unwrap();
        resolved = matchCity(cities, { city, state })?.id;
      }
      if (!resolved) return { status: 'notServed', city, state };
      const full = { ...draft, cityId: resolved };
      const address = id
        ? await extra.addresses.update(id, full)
        : await extra.addresses.create(full, getState().addresses.items.length === 0);
      return { status: 'saved', address, updated: Boolean(id) };
    } catch (error) {
      if (isDomainError(error) && NOT_SERVED.includes(error.code)) {
        return { status: 'notServed', city, state };
      }
      return rejectWithValue(toErrorState(error));
    }
  },
);

export const makeDefaultAddress = createAsyncThunk<Address, string, ThunkConfig>(
  'addresses/makeDefault',
  async (id, { extra, rejectWithValue }) => {
    try {
      return await extra.addresses.makeDefault(id);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

export const deleteAddress = createAsyncThunk<string, string, ThunkConfig>(
  'addresses/delete',
  async (id, { extra, dispatch, rejectWithValue }) => {
    try {
      await extra.addresses.remove(id);
      // A API escolhe o novo padrão quando o padrão sai: relê a lista.
      await dispatch(loadAddresses());
      return id;
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** Cidade não atendida (RN 3): vira um lead "CITY_REQUEST" para o time comercial. */
export const requestCity = createAsyncThunk<
  void,
  { name: string; email: string; city: string; state: string },
  ThunkConfig
>('addresses/requestCity', async (input, { extra, rejectWithValue }) => {
  try {
    await extra.cities.requestCity(input);
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

/** Busca por texto (vazio se não achar ou sem rede: a tela só mostra menos sugestões). */
export const searchPlaces = createAsyncThunk<GeocodedPlace[], string, ThunkConfig>(
  'addresses/search',
  async (query, { extra }) => extra.geocoder.search(query).catch(() => []),
);

/** Endereço no ponto do pino. */
export const placeAt = createAsyncThunk<GeocodedPlace | null, GeoPosition, ThunkConfig>(
  'addresses/placeAt',
  async (position, { extra }) => extra.geocoder.reverse(position).catch(() => null),
);

/**
 * Endereço digitado à mão: acha o ponto no mapa (a API exige latitude e longitude). Só vale
 * resultado na cidade escolhida: o primeiro resultado da busca podia ser uma rua de mesmo nome
 * em outra cidade (perto de onde a pessoa está), e o endereço era gravado no lugar errado.
 * Tenta com número e bairro e depois só com a rua. Devolve `null` se não achar na cidade.
 */
export const locateTyped = createAsyncThunk<
  GeoPosition | null,
  { street: string; number: string; district: string; city: City },
  ThunkConfig
>('addresses/locateTyped', async ({ street, number, district, city }, { extra }) => {
  const queries = [
    `${street}, ${number} - ${district}, ${city.name} - ${city.state}`,
    `${street}, ${city.name} - ${city.state}`,
  ];
  for (const query of queries) {
    const places = await extra.geocoder.search(query).catch(() => []);
    const inCity = places.find((place) => matchCity([city], place));
    if (inCity) return { latitude: inCity.latitude, longitude: inCity.longitude };
  }
  return null;
});

export type LocateResult =
  { status: 'found'; place: GeocodedPlace } | { status: 'denied' } | { status: 'notFound' };

/** "Usar minha localização": pede a permissão durante o uso e acha o endereço. */
export const locateMe = createAsyncThunk<LocateResult, void, ThunkConfig>(
  'addresses/locateMe',
  async (_, { extra }) => {
    const here = await extra.position.get().catch(() => null);
    if (!here) return { status: 'denied' };
    const place = await extra.geocoder.reverse(here).catch(() => null);
    return place ? { status: 'found', place } : { status: 'notFound' };
  },
);

const addressSlice = createSlice({
  name: 'addresses',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadAddresses.pending, (state) => {
        if (state.status !== 'ready') state.status = 'loading';
        state.error = null;
      })
      .addCase(loadAddresses.fulfilled, (state, { payload }) => {
        state.items = sortDefaultFirst(payload);
        state.status = 'ready';
      })
      .addCase(loadAddresses.rejected, (state, { payload }) => {
        state.status = 'error';
        state.error = payload ?? null;
      })
      .addCase(loadCities.fulfilled, (state, { payload }) => {
        state.cities = payload;
      })
      .addCase(saveAddress.fulfilled, (state, { payload }) => {
        if (payload.status !== 'saved') return;
        const saved = payload.address;
        const others = state.items
          .filter((item) => item.id !== saved.id)
          .map((item) => (saved.isDefault ? { ...item, isDefault: false } : item));
        state.items = sortDefaultFirst([...others, saved]);
        if (!payload.updated) state.lastCreatedId = saved.id;
      })
      .addCase(makeDefaultAddress.fulfilled, (state, { payload }) => {
        state.items = sortDefaultFirst(
          state.items.map((item) => ({ ...item, isDefault: item.id === payload.id })),
        );
      });
  },
});

export const addressReducer = addressSlice.reducer;
export const selectDefaultAddress = (state: { addresses: AddressState }) =>
  state.addresses.items.find((item) => item.isDefault) ?? null;
