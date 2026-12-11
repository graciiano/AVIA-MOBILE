import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { OperationStatus, StockProduct } from '@/domain/entities/StoreOperation';

import { toErrorState, type ErrorState } from '../errors';
import type { Dependencies } from '../dependencies';
import type { StoreOrdersState } from './storeOrdersSlice';

export type StoreOperationState = {
  operation: OperationStatus | null;
  operationBusy: boolean;
  stockStatus: 'idle' | 'loading' | 'ready' | 'error';
  products: StockProduct[];
  error: ErrorState | null;
};

const initialState: StoreOperationState = {
  operation: null,
  operationBusy: false,
  stockStatus: 'idle',
  products: [],
  error: null,
};

type State = { storeOrders: StoreOrdersState; storeOperation: StoreOperationState };
type Config = { extra: Dependencies; rejectValue: ErrorState; state: State };

const noStore = () => toErrorState(new Error('sem loja'));

/** Se a loja está recebendo pedidos e se há pausa (H7). */
export const loadOperation = createAsyncThunk<OperationStatus, void, Config>(
  'storeOperation/load',
  async (_, { extra, getState, rejectWithValue }) => {
    const storeId = getState().storeOrders.storeId;
    if (!storeId) return rejectWithValue(noStore());
    try {
      return await extra.storeOperation.status(storeId);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** H6: pausa com motivo e duração; termina sozinha no fim da duração (RN 4.3). */
export const pauseStore = createAsyncThunk<
  OperationStatus,
  { reason: string; minutes: number | null },
  Config
>('storeOperation/pause', async ({ reason, minutes }, { extra, getState, rejectWithValue }) => {
  const storeId = getState().storeOrders.storeId;
  if (!storeId) return rejectWithValue(noStore());
  try {
    return await extra.storeOperation.pause(storeId, reason, minutes);
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

export const resumeStore = createAsyncThunk<OperationStatus, void, Config>(
  'storeOperation/resume',
  async (_, { extra, getState, rejectWithValue }) => {
    const storeId = getState().storeOrders.storeId;
    if (!storeId) return rejectWithValue(noStore());
    try {
      return await extra.storeOperation.resume(storeId);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** H7: produtos e opções com a chave de disponível ou esgotado. */
export const loadStock = createAsyncThunk<StockProduct[], void, Config>(
  'storeOperation/stock',
  async (_, { extra, getState, rejectWithValue }) => {
    const storeId = getState().storeOrders.storeId;
    if (!storeId) return rejectWithValue(noStore());
    try {
      return await extra.storeOperation.products(storeId);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

type Toggle = { kind: 'product' | 'option'; id: string; available: boolean };

/** Chave otimista: muda na hora e volta se a API recusar (RN 2.3). */
export const setAvailability = createAsyncThunk<void, Toggle, Config>(
  'storeOperation/availability',
  async ({ kind, id, available }, { extra, getState, rejectWithValue }) => {
    const storeId = getState().storeOrders.storeId;
    if (!storeId) return rejectWithValue(noStore());
    try {
      if (kind === 'product') {
        await extra.storeOperation.setProductAvailability(storeId, id, available);
      } else {
        await extra.storeOperation.setOptionAvailability(storeId, id, available);
      }
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

const apply = (products: StockProduct[], { kind, id, available }: Toggle) =>
  products.map((product) =>
    kind === 'product'
      ? product.id === id
        ? { ...product, available }
        : product
      : {
          ...product,
          options: product.options.map((option) =>
            option.id === id ? { ...option, available } : option,
          ),
        },
  );

const storeOperationSlice = createSlice({
  name: 'storeOperation',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadOperation.fulfilled, (state, { payload }) => {
        state.operation = payload;
      })
      .addCase(pauseStore.pending, (state) => {
        state.operationBusy = true;
        state.error = null;
      })
      .addCase(resumeStore.pending, (state) => {
        state.operationBusy = true;
        state.error = null;
      })
      .addCase(pauseStore.fulfilled, (state, { payload }) => {
        state.operationBusy = false;
        state.operation = payload;
      })
      .addCase(resumeStore.fulfilled, (state, { payload }) => {
        state.operationBusy = false;
        state.operation = payload;
      })
      .addCase(pauseStore.rejected, (state, { payload }) => {
        state.operationBusy = false;
        state.error = payload ?? null;
      })
      .addCase(resumeStore.rejected, (state, { payload }) => {
        state.operationBusy = false;
        state.error = payload ?? null;
      })
      .addCase(loadStock.pending, (state) => {
        if (state.stockStatus !== 'ready') state.stockStatus = 'loading';
      })
      .addCase(loadStock.fulfilled, (state, { payload }) => {
        state.stockStatus = 'ready';
        state.products = payload;
      })
      .addCase(loadStock.rejected, (state, { payload }) => {
        state.stockStatus = state.products.length ? 'ready' : 'error';
        state.error = payload ?? null;
      })
      .addCase(setAvailability.pending, (state, { meta }) => {
        state.error = null;
        state.products = apply(state.products, meta.arg);
      })
      .addCase(setAvailability.rejected, (state, { meta, payload }) => {
        state.error = payload ?? null;
        state.products = apply(state.products, { ...meta.arg, available: !meta.arg.available });
      });
  },
});

export const storeOperationReducer = storeOperationSlice.reducer;
