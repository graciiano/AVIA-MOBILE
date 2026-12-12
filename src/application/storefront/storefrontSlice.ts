import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { StoreCard, StoreFilter, StorePage } from '@/domain/entities/Store';

import { loadAddresses, type AddressState } from '../address/addressSlice';
import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';

/** Duas listas independentes: o início (por categoria) e a busca (texto e filtros). */
export type FeedKey = 'home' | 'search';

export type Feed = {
  filter: StoreFilter;
  addressId: string | null;
  items: StoreCard[];
  page: number;
  total: number;
  status: 'idle' | 'loading' | 'refreshing' | 'loadingMore' | 'ready' | 'error';
  error: ErrorState | null;
  /** Pedido mais recente: respostas antigas (busca digitada rápido) são ignoradas. */
  requestId: string | null;
};

export type StorefrontState = Record<FeedKey, Feed> & { notice: string | null };

const emptyFeed = (): Feed => ({
  filter: {},
  addressId: null,
  items: [],
  page: 0,
  total: 0,
  status: 'idle',
  error: null,
  requestId: null,
});

const initialState: StorefrontState = { home: emptyFeed(), search: emptyFeed(), notice: null };

type State = { storefront: StorefrontState; addresses: AddressState };
type ThunkConfig = { extra: Dependencies; rejectValue: ErrorState; state: State };

const defaultAddressId = (state: State) =>
  state.addresses.items.find((address) => address.isDefault)?.id ?? null;

/**
 * Carrega a primeira página da vitrine para o endereço padrão (RN 3: só a cidade dele).
 * `refresh` é o "puxar para atualizar".
 */
export const loadStores = createAsyncThunk<
  StorePage & { addressId: string },
  { feed: FeedKey; filter: StoreFilter; refresh?: boolean },
  ThunkConfig
>('storefront/load', async ({ filter }, { extra, dispatch, getState, rejectWithValue }) => {
  // Endereços que ainda não chegaram ou falharam (servidor acordando) são pedidos de novo: sem
  // isso a vitrine ficava vazia até a pessoa puxar a tela.
  const { status } = getState().addresses;
  if (status === 'idle' || status === 'error') await dispatch(loadAddresses());
  const addressId = defaultAddressId(getState());
  if (!addressId)
    return rejectWithValue({ code: 'NO_ADDRESS', message: 'Escolha um endereço de entrega.' });
  try {
    return { ...(await extra.storefront.list(addressId, filter, 0)), addressId };
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

/** Próxima página (rolagem infinita). */
export const loadMoreStores = createAsyncThunk<StorePage, { feed: FeedKey }, ThunkConfig>(
  'storefront/loadMore',
  async ({ feed }, { extra, getState, rejectWithValue }) => {
    const current = getState().storefront[feed];
    try {
      return await extra.storefront.list(current.addressId!, current.filter, current.page + 1);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
  {
    condition: ({ feed }, { getState }) => {
      const current = getState().storefront[feed];
      return (
        current.status === 'ready' &&
        current.addressId !== null &&
        current.items.length < current.total
      );
    },
  },
);

/** Favorito otimista (RN 5): o coração muda na hora e volta se a API falhar. */
export const toggleFavorite = createAsyncThunk<
  void,
  { storeId: string; favorite: boolean },
  ThunkConfig
>('storefront/favorite', async ({ storeId, favorite }, { extra, rejectWithValue }) => {
  try {
    if (favorite) await extra.storefront.favorite(storeId);
    else await extra.storefront.unfavorite(storeId);
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

const setFavorite = (state: StorefrontState, storeId: string, favorite: boolean) => {
  for (const key of ['home', 'search'] as const) {
    for (const store of state[key].items) if (store.id === storeId) store.favorite = favorite;
  }
};

const storefrontSlice = createSlice({
  name: 'storefront',
  initialState,
  reducers: {
    noticeDismissed: (state) => {
      state.notice = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadStores.pending, (state, { meta }) => {
        const feed = state[meta.arg.feed];
        feed.filter = meta.arg.filter;
        feed.requestId = meta.requestId;
        feed.error = null;
        feed.status = meta.arg.refresh ? 'refreshing' : 'loading';
      })
      .addCase(loadStores.fulfilled, (state, { payload, meta }) => {
        const feed = state[meta.arg.feed];
        if (feed.requestId !== meta.requestId) return;
        feed.items = payload.items;
        feed.page = payload.page;
        feed.total = payload.total;
        feed.addressId = payload.addressId;
        feed.status = 'ready';
      })
      .addCase(loadStores.rejected, (state, { payload, meta }) => {
        const feed = state[meta.arg.feed];
        if (feed.requestId !== meta.requestId) return;
        feed.status = 'error';
        feed.error = payload ?? null;
      })
      .addCase(loadMoreStores.pending, (state, { meta }) => {
        state[meta.arg.feed].status = 'loadingMore';
      })
      .addCase(loadMoreStores.fulfilled, (state, { payload, meta }) => {
        const feed = state[meta.arg.feed];
        const known = new Set(feed.items.map((store) => store.id));
        feed.items.push(...payload.items.filter((store) => !known.has(store.id)));
        feed.page = payload.page;
        feed.total = payload.total;
        feed.status = 'ready';
      })
      .addCase(loadMoreStores.rejected, (state, { meta }) => {
        state[meta.arg.feed].status = 'ready';
      })
      .addCase(toggleFavorite.pending, (state, { meta }) => {
        setFavorite(state, meta.arg.storeId, meta.arg.favorite);
      })
      .addCase(toggleFavorite.rejected, (state, { meta }) => {
        setFavorite(state, meta.arg.storeId, !meta.arg.favorite);
        state.notice = meta.arg.favorite
          ? 'Não deu para favoritar agora. Confira a internet.'
          : 'Não deu para tirar dos favoritos agora. Confira a internet.';
      });
  },
});

export const storefrontReducer = storefrontSlice.reducer;
export const { noticeDismissed } = storefrontSlice.actions;
