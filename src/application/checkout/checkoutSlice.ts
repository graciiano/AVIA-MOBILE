import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import {
  awaitsPix,
  type CheckoutPreview,
  type CheckoutRequest,
  type PixCharge,
  type PlacedOrder,
} from '@/domain/entities/Order';

import { clearCart, type CartState } from '../cart/cartSlice';
import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';

export type CheckoutState = {
  preview: CheckoutPreview | null;
  previewStatus: 'idle' | 'loading' | 'ready' | 'error';
  previewError: ErrorState | null;
  /** Só a prévia mais recente vale (o cliente muda a gorjeta rápido). */
  previewRequestId: string | null;
  /** Chave de idempotência da tentativa atual: repetir o mesmo pedido reaproveita a chave. */
  attempt: { key: string; signature: string } | null;
  placing: boolean;
  /** Último pedido fechado, para gerar outro Pix com os mesmos itens. */
  lastRequest: CheckoutRequest | null;
  order: PlacedOrder | null;
  pix: PixCharge | null;
};

const initialState: CheckoutState = {
  preview: null,
  previewStatus: 'idle',
  previewError: null,
  previewRequestId: null,
  attempt: null,
  placing: false,
  lastRequest: null,
  order: null,
  pix: null,
};

type ThunkConfig = {
  extra: Dependencies;
  rejectValue: ErrorState;
  state: { checkout: CheckoutState; cart: CartState };
};

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState,
  reducers: {
    attemptStarted: (state, { payload }: PayloadAction<{ key: string; signature: string }>) => {
      state.attempt = payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(previewCheckout.pending, (state, { meta }) => {
        state.previewRequestId = meta.requestId;
        state.previewStatus = 'loading';
      })
      .addCase(previewCheckout.fulfilled, (state, { payload, meta }) => {
        if (state.previewRequestId !== meta.requestId) return;
        state.preview = payload;
        state.previewStatus = 'ready';
        state.previewError = null;
      })
      .addCase(previewCheckout.rejected, (state, { payload, meta }) => {
        if (state.previewRequestId !== meta.requestId) return;
        state.previewStatus = 'error';
        state.previewError = payload ?? null;
      })
      .addCase(placeOrder.pending, (state) => {
        state.placing = true;
      })
      .addCase(placeOrder.fulfilled, (state, { payload, meta }) => {
        state.placing = false;
        state.attempt = null;
        state.order = payload;
        state.pix = null;
        state.lastRequest = meta.arg;
      })
      .addCase(placeOrder.rejected, (state) => {
        state.placing = false;
      })
      .addCase(loadPix.fulfilled, (state, { payload }) => {
        state.pix = payload;
      })
      .addCase(refreshOrder.fulfilled, (state, { payload }) => {
        if (state.order?.id === payload.id) state.order = payload;
      })
      .addCase(confirmFakePix.fulfilled, (state, { payload }) => {
        state.order = payload;
      });
  },
});

const { attemptStarted } = checkoutSlice.actions;

/** Valores do servidor para o que está na tela (RN 7.2). */
export const previewCheckout = createAsyncThunk<CheckoutPreview, CheckoutRequest, ThunkConfig>(
  'checkout/preview',
  async (request, { extra, rejectWithValue }) => {
    try {
      return await extra.orders.preview(request);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/**
 * Fecha o pedido. A mesma tentativa (mesmo corpo) manda a mesma chave de idempotência:
 * toque duplo ou nova tentativa depois de a rede cair não criam dois pedidos. A sacola só
 * esvazia quando o pedido já está com a loja; com Pix, depois do pagamento.
 */
export const placeOrder = createAsyncThunk<PlacedOrder, CheckoutRequest, ThunkConfig>(
  'checkout/place',
  async (request, { extra, dispatch, getState, rejectWithValue }) => {
    const signature = JSON.stringify(request);
    const attempt = getState().checkout.attempt;
    const key = attempt?.signature === signature ? attempt.key : extra.newKey();
    dispatch(attemptStarted({ key, signature }));
    try {
      const order = await extra.orders.place(request, key);
      if (!awaitsPix(order)) await dispatch(clearCart());
      return order;
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
  { condition: (_request, { getState }) => !getState().checkout.placing },
);

/** Pix copia e cola e vencimento do pedido esperando pagamento. */
export const loadPix = createAsyncThunk<PixCharge, string, ThunkConfig>(
  'checkout/pix',
  async (orderId, { extra, rejectWithValue }) => {
    try {
      return await extra.orders.pix(orderId);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** Confere se o Pix já caiu (o pagamento real chega pelo provedor, não pelo app). */
export const refreshOrder = createAsyncThunk<PlacedOrder, string, ThunkConfig>(
  'checkout/refresh',
  async (orderId, { extra, dispatch, rejectWithValue }) => {
    try {
      const order = await extra.orders.get(orderId);
      if (order.status !== 'CREATED' && order.status !== 'CANCELED') await dispatch(clearCart());
      return order;
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** Confirmação falsa do Pix: só no modo de desenvolvimento da API. */
export const confirmFakePix = createAsyncThunk<PlacedOrder, string, ThunkConfig>(
  'checkout/confirmFakePix',
  async (orderId, { extra, dispatch, rejectWithValue }) => {
    try {
      const order = await extra.orders.confirmPayment(orderId);
      await dispatch(clearCart());
      return order;
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

export const checkoutReducer = checkoutSlice.reducer;
