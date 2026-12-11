import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type {
  IncidentType,
  LocalPhoto,
  Review,
  ReviewDraft,
  Ticket,
} from '@/domain/entities/Aftercare';
import type { OrderDetail } from '@/domain/entities/Tracking';

import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';

export const PAGE_SIZE = 20;

export type AftercareState = {
  /** Meus pedidos (F3), do mais recente. */
  history: {
    items: OrderDetail[];
    page: number;
    total: number;
    status: 'idle' | 'loading' | 'ready' | 'error';
    error: ErrorState | null;
  };
  /** Avaliação por pedido: `null` = ainda não avaliou; ausente = não consultado. */
  reviews: Record<string, Review | null>;
};

const initialState: AftercareState = {
  history: { items: [], page: -1, total: 0, status: 'idle', error: null },
  reviews: {},
};

type ThunkConfig = {
  extra: Dependencies;
  rejectValue: ErrorState;
  state: { aftercare: AftercareState };
};

/** Primeira página (`reset`) ou a próxima. */
export const loadHistory = createAsyncThunk<
  { items: OrderDetail[]; page: number; total: number; reset: boolean },
  { reset?: boolean } | undefined,
  ThunkConfig
>(
  'aftercare/history',
  async (arg, { extra, getState, rejectWithValue }) => {
    const reset = arg?.reset ?? false;
    const page = reset ? 0 : getState().aftercare.history.page + 1;
    try {
      const result = await extra.orders.list(page, PAGE_SIZE);
      return { items: result.items, page: result.page, total: result.total, reset };
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
  {
    condition: (arg, { getState }) => {
      const { history } = getState().aftercare;
      if (history.status === 'loading') return false;
      // Sem mais páginas: não chama de novo.
      return !!arg?.reset || history.page < 0 || history.items.length < history.total;
    },
  },
);

export const loadReview = createAsyncThunk<Review | null, string, ThunkConfig>(
  'aftercare/review',
  async (orderId, { extra, rejectWithValue }) => {
    try {
      return await extra.reviews.mine(orderId);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** Uma avaliação por pedido (RN 11): a API recusa a segunda com `REVIEW_ALREADY_EXISTS`. */
export const submitReview = createAsyncThunk<
  Review,
  { orderId: string; draft: ReviewDraft },
  ThunkConfig
>('aftercare/submitReview', async ({ orderId, draft }, { extra, dispatch, rejectWithValue }) => {
  try {
    return await extra.reviews.create(orderId, draft);
  } catch (error) {
    const state = toErrorState(error);
    if (state.code === 'REVIEW_ALREADY_EXISTS') await dispatch(loadReview(orderId));
    return rejectWithValue(state);
  }
});

/** Ocorrência com fotos (RN 14). O prazo de 48 h é conferido pela API. */
export const openIncident = createAsyncThunk<
  Ticket,
  { orderId: string; type: IncidentType; description: string; photos: LocalPhoto[] },
  ThunkConfig
>(
  'aftercare/incident',
  async ({ orderId, type, description, photos }, { extra, rejectWithValue }) => {
    try {
      return await extra.support.open(orderId, type, description.trim(), photos);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

const aftercareSlice = createSlice({
  name: 'aftercare',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadHistory.pending, (state) => {
        state.history.status = 'loading';
        state.history.error = null;
      })
      .addCase(loadHistory.fulfilled, (state, { payload }) => {
        const known = payload.reset ? [] : state.history.items;
        const ids = new Set(known.map((order) => order.id));
        state.history.items = [...known, ...payload.items.filter((order) => !ids.has(order.id))];
        state.history.page = payload.page;
        state.history.total = payload.total;
        state.history.status = 'ready';
      })
      .addCase(loadHistory.rejected, (state, { payload }) => {
        state.history.status = 'error';
        state.history.error = payload ?? null;
      })
      .addCase(loadReview.fulfilled, (state, { payload, meta }) => {
        state.reviews[meta.arg] = payload;
      })
      .addCase(submitReview.fulfilled, (state, { payload, meta }) => {
        state.reviews[meta.arg.orderId] = payload;
      });
  },
});

export const aftercareReducer = aftercareSlice.reducer;
