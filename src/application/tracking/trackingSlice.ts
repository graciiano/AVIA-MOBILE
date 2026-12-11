import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
  type ThunkDispatch,
  type UnknownAction,
} from '@reduxjs/toolkit';

import type {
  ChatMessage,
  ChatPeer,
  ChatThread,
  CourierPosition,
  OrderDetail,
  OrderUpdate,
} from '@/domain/entities/Tracking';

import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';

type ChatState = { thread: ChatThread | null; status: 'loading' | 'ready' | 'error' };

export type TrackingState = {
  orders: Record<string, OrderDetail>;
  status: Record<string, 'loading' | 'ready' | 'error'>;
  errors: Record<string, ErrorState | null>;
  /** Última posição do entregador por pedido (RN 10). */
  courier: Record<string, CourierPosition>;
  /** Conversas por `pedido:store` ou `pedido:courier`. */
  chats: Record<string, ChatState>;
};

const initialState: TrackingState = { orders: {}, status: {}, errors: {}, courier: {}, chats: {} };

type State = { tracking: TrackingState };
type ThunkConfig = { extra: Dependencies; rejectValue: ErrorState; state: State };

export const chatKey = (orderId: string, peer: ChatPeer) => `${orderId}:${peer}`;

export const loadOrderDetail = createAsyncThunk<OrderDetail, string, ThunkConfig>(
  'tracking/load',
  async (orderId, { extra, rejectWithValue }) => {
    try {
      return await extra.orders.detail(orderId);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** Antes do aceite cancela; depois vira pedido à loja (RN 6.4). A API decide qual. */
export const cancelOrder = createAsyncThunk<
  OrderDetail,
  { orderId: string; reason: string },
  ThunkConfig
>('tracking/cancel', async ({ orderId, reason }, { extra, rejectWithValue }) => {
  try {
    return await extra.orders.cancel(orderId, reason);
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

export const loadChat = createAsyncThunk<
  ChatThread,
  { orderId: string; peer: ChatPeer },
  ThunkConfig
>('tracking/loadChat', async ({ orderId, peer }, { extra, rejectWithValue }) => {
  try {
    return await extra.chat.history(orderId, peer);
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

export const sendMessage = createAsyncThunk<
  ChatMessage,
  { orderId: string; peer: ChatPeer; body: string },
  ThunkConfig
>('tracking/send', async ({ orderId, peer, body }, { extra, rejectWithValue }) => {
  try {
    return await extra.chat.send(orderId, peer, body.trim());
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

const addMessage = (state: TrackingState, orderId: string, message: ChatMessage) => {
  const peer: ChatPeer = message.channel === 'CUSTOMER_STORE' ? 'store' : 'courier';
  const chat = state.chats[chatKey(orderId, peer)];
  if (!chat?.thread || chat.thread.messages.some((m) => m.id === message.id)) return;
  chat.thread.messages.push(message);
};

const trackingSlice = createSlice({
  name: 'tracking',
  initialState,
  reducers: {
    courierMoved: (
      state,
      { payload }: PayloadAction<{ orderId: string; position: CourierPosition }>,
    ) => {
      state.courier[payload.orderId] = payload.position;
    },
    messageReceived: (
      state,
      { payload }: PayloadAction<{ orderId: string; message: ChatMessage }>,
    ) => {
      addMessage(state, payload.orderId, payload.message);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadOrderDetail.pending, (state, { meta }) => {
        if (!state.orders[meta.arg]) state.status[meta.arg] = 'loading';
      })
      .addCase(loadOrderDetail.fulfilled, (state, { payload }) => {
        state.orders[payload.id] = payload;
        state.status[payload.id] = 'ready';
        state.errors[payload.id] = null;
      })
      .addCase(loadOrderDetail.rejected, (state, { payload, meta }) => {
        if (!state.orders[meta.arg]) state.status[meta.arg] = 'error';
        state.errors[meta.arg] = payload ?? null;
      })
      .addCase(cancelOrder.fulfilled, (state, { payload }) => {
        state.orders[payload.id] = payload;
      })
      .addCase(loadChat.pending, (state, { meta }) => {
        const key = chatKey(meta.arg.orderId, meta.arg.peer);
        state.chats[key] = { thread: state.chats[key]?.thread ?? null, status: 'loading' };
      })
      .addCase(loadChat.fulfilled, (state, { payload, meta }) => {
        state.chats[chatKey(meta.arg.orderId, meta.arg.peer)] = {
          thread: payload,
          status: 'ready',
        };
      })
      .addCase(loadChat.rejected, (state, { meta }) => {
        const key = chatKey(meta.arg.orderId, meta.arg.peer);
        state.chats[key] = { thread: state.chats[key]?.thread ?? null, status: 'error' };
      })
      .addCase(sendMessage.fulfilled, (state, { payload, meta }) => {
        addMessage(state, meta.arg.orderId, payload);
      });
  },
});

export const { courierMoved, messageReceived } = trackingSlice.actions;
export const trackingReducer = trackingSlice.reducer;

type Dispatch = ThunkDispatch<State, Dependencies, UnknownAction>;

/**
 * Liga o tempo real do pedido (RN 13): mudança de status recarrega o pedido pela API; posição
 * do entregador e mensagens do chat entram direto. Devolve a função que desliga.
 */
export const watchOrder =
  (orderId: string) =>
  (dispatch: Dispatch, _getState: () => State, extra: Dependencies): (() => void) => {
    extra.realtime.start();
    const stops = [
      extra.realtime.subscribe<OrderUpdate>(`/user/queue/orders/${orderId}`, () => {
        dispatch(loadOrderDetail(orderId));
      }),
      extra.realtime.subscribe<CourierPosition>(
        `/user/queue/orders/${orderId}/courier`,
        (position) =>
          dispatch(
            courierMoved({
              orderId,
              position: {
                latitude: position.latitude,
                longitude: position.longitude,
                at: position.at,
              },
            }),
          ),
      ),
      extra.realtime.subscribe<ChatMessage>(`/user/queue/orders/${orderId}/chat`, (message) =>
        dispatch(messageReceived({ orderId, message })),
      ),
    ];
    return () => stops.forEach((stop) => stop());
  };
