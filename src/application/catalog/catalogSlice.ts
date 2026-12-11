import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { Menu } from '@/domain/entities/Menu';
import type { StoreDetail } from '@/domain/entities/Store';

import { loadAddresses, type AddressState } from '../address/addressSlice';
import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';

export type StoreMenu = { store: StoreDetail; menu: Menu };

export type CatalogState = {
  byStore: Record<string, StoreMenu>;
  status: Record<string, 'loading' | 'ready' | 'error'>;
  errors: Record<string, ErrorState | null>;
};

const initialState: CatalogState = { byStore: {}, status: {}, errors: {} };

type ThunkConfig = {
  extra: Dependencies;
  rejectValue: ErrorState;
  state: { addresses: AddressState; catalog: CatalogState };
};

/** Loja (cotada para o endereço padrão) e cardápio, juntos. */
export const loadStoreMenu = createAsyncThunk<StoreMenu, string, ThunkConfig>(
  'catalog/load',
  async (storeId, { extra, dispatch, getState, rejectWithValue }) => {
    try {
      if (getState().addresses.status === 'idle') await dispatch(loadAddresses());
      const addressId = getState().addresses.items.find((address) => address.isDefault)?.id;
      if (!addressId)
        return rejectWithValue({ code: 'NO_ADDRESS', message: 'Escolha um endereço de entrega.' });
      const [store, menu] = await Promise.all([
        extra.storefront.get(storeId, addressId),
        extra.storefront.menu(storeId),
      ]);
      return { store, menu };
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadStoreMenu.pending, (state, { meta }) => {
        if (!state.byStore[meta.arg]) state.status[meta.arg] = 'loading';
        state.errors[meta.arg] = null;
      })
      .addCase(loadStoreMenu.fulfilled, (state, { payload, meta }) => {
        state.byStore[meta.arg] = payload;
        state.status[meta.arg] = 'ready';
      })
      .addCase(loadStoreMenu.rejected, (state, { payload, meta }) => {
        state.status[meta.arg] = state.byStore[meta.arg] ? 'ready' : 'error';
        state.errors[meta.arg] = payload ?? null;
      });
  },
});

export const catalogReducer = catalogSlice.reducer;
