import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
  type ThunkDispatch,
  type UnknownAction,
} from '@reduxjs/toolkit';

import type { OrderStatus } from '@/domain/entities/Order';
import { needsAlert, type Membership, type StaffOrder } from '@/domain/entities/StaffOrder';

import { toErrorState, type ErrorState } from '../errors';
import type { Dependencies } from '../dependencies';

export type StoreOrdersState = {
  membershipsStatus: 'idle' | 'loading' | 'ready' | 'error';
  memberships: Membership[];
  storeId: string | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  orders: StaffOrder[];
  /** Pedido com ação em andamento (o botão mostra carregando). */
  busyOrderId: string | null;
  error: ErrorState | null;
  /** Aviso que some ao tocar (pedido cancelado por falta de aceite, pelo cliente…). */
  notice: string | null;
  /** Pedidos em que este aparelho agiu: o tempo real não avisa de volta o que a pessoa fez. */
  handled: string[];
  /** Como o pedido estava antes da ação otimista, para voltar se a API recusar. */
  before: Record<string, StaffOrder>;
};

const initialState: StoreOrdersState = {
  membershipsStatus: 'idle',
  memberships: [],
  storeId: null,
  status: 'idle',
  orders: [],
  busyOrderId: null,
  error: null,
  notice: null,
  handled: [],
  before: {},
};

type State = { storeOrders: StoreOrdersState };
type Config = { extra: Dependencies; rejectValue: ErrorState; state: State };

/** Lojas que a pessoa opera; com uma só, já entra nela. */
export const loadMemberships = createAsyncThunk<Membership[], void, Config>(
  'storeOrders/memberships',
  async (_, { extra, rejectWithValue }) => {
    try {
      return await extra.storeOrders.memberships();
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** H1: pedidos ativos da loja escolhida. */
export const loadStoreOrders = createAsyncThunk<StaffOrder[], void, Config>(
  'storeOrders/load',
  async (_, { extra, getState, rejectWithValue }) => {
    const storeId = getState().storeOrders.storeId;
    if (!storeId) return [];
    try {
      return await extra.storeOrders.active(storeId);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

type Action = { orderId: string; reason?: string };

/**
 * Ação otimista: a fila muda na hora (o alerta para ao aceitar) e volta como estava se a API
 * recusar (RN 13). A resposta da API substitui o pedido.
 */
const orderAction = (
  name: string,
  optimistic: (order: StaffOrder) => OrderStatus | null,
  run: (extra: Dependencies, storeId: string, action: Action) => Promise<StaffOrder>,
) =>
  createAsyncThunk<StaffOrder, Action, Config>(
    `storeOrders/${name}`,
    async (action, { extra, getState, rejectWithValue }) => {
      const storeId = getState().storeOrders.storeId;
      if (!storeId) return rejectWithValue(toErrorState(new Error('sem loja')));
      try {
        return await run(extra, storeId, action);
      } catch (error) {
        return rejectWithValue(toErrorState(error));
      }
    },
    {
      getPendingMeta: ({ arg }, { getState }) => {
        const order = getState().storeOrders.orders.find(
          (candidate) => candidate.id === arg.orderId,
        );
        return { previous: order ?? null, next: order ? optimistic(order) : null };
      },
    },
  );

/** H1/H3: aceitar; vai para o preparo. */
export const acceptOrder = orderAction(
  'accept',
  () => 'PREPARING',
  (extra, storeId, { orderId }) => extra.storeOrders.accept(storeId, orderId),
);

/** H4: recusar com motivo (RN 6.4). */
export const rejectOrder = orderAction(
  'reject',
  () => 'CANCELED',
  (extra, storeId, { orderId, reason }) => extra.storeOrders.reject(storeId, orderId, reason ?? ''),
);

/** H5: pronto. Retirada vai para "cliente vem buscar"; entrega, para o despacho. */
export const markReady = orderAction(
  'ready',
  (order) => (order.type === 'PICKUP' ? 'AWAITING_PICKUP' : 'AWAITING_COURIER'),
  (extra, storeId, { orderId }) => extra.storeOrders.ready(storeId, orderId),
);

/** H5: o cliente retirou no balcão. */
export const handOverOrder = orderAction(
  'handOver',
  () => 'DELIVERED',
  (extra, storeId, { orderId }) => extra.storeOrders.handOver(storeId, orderId),
);

const FINAL: OrderStatus[] = ['DELIVERED', 'CANCELED', 'RETURNED'];

const put = (state: StoreOrdersState, order: StaffOrder) => {
  if (FINAL.includes(order.status)) {
    state.orders = state.orders.filter((candidate) => candidate.id !== order.id);
  } else if (state.orders.some((candidate) => candidate.id === order.id)) {
    state.orders = state.orders.map((candidate) => (candidate.id === order.id ? order : candidate));
  } else {
    state.orders.push(order);
  }
};

const ACTION = /^storeOrders\/(accept|reject|ready|handOver)\//;

type PendingMeta = { previous: StaffOrder | null; next: OrderStatus | null };

const storeOrdersSlice = createSlice({
  name: 'storeOrders',
  initialState,
  reducers: {
    storeChosen(state, action: PayloadAction<string | null>) {
      state.storeId = action.payload;
      state.orders = [];
      state.status = 'idle';
      state.notice = null;
    },
    storeNotice(state, action: PayloadAction<string | null>) {
      state.notice = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadMemberships.pending, (state) => {
        state.membershipsStatus = 'loading';
      })
      .addCase(loadMemberships.fulfilled, (state, { payload }) => {
        state.membershipsStatus = 'ready';
        state.memberships = payload;
        const still = payload.some((membership) => membership.storeId === state.storeId);
        if (!still) state.storeId = payload.length === 1 ? payload[0]!.storeId : null;
      })
      .addCase(loadMemberships.rejected, (state, { payload }) => {
        state.membershipsStatus = 'error';
        state.error = payload ?? null;
      })
      .addCase(loadStoreOrders.pending, (state) => {
        if (state.status === 'idle') state.status = 'loading';
      })
      .addCase(loadStoreOrders.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.orders = payload;
      })
      .addCase(loadStoreOrders.rejected, (state, { payload }) => {
        state.status = state.status === 'ready' ? 'ready' : 'error';
        state.error = payload ?? null;
      })
      .addMatcher(
        (action: UnknownAction) => ACTION.test(action.type) && action.type.endsWith('/pending'),
        (state, action: UnknownAction & { meta: PendingMeta & { arg: Action } }) => {
          state.busyOrderId = action.meta.arg.orderId;
          if (!state.handled.includes(action.meta.arg.orderId)) {
            state.handled = [...state.handled.slice(-49), action.meta.arg.orderId];
          }
          state.error = null;
          const { previous, next } = action.meta;
          if (previous && next) {
            state.before[previous.id] = previous;
            put(state, { ...previous, status: next });
          }
        },
      )
      .addMatcher(
        (action: UnknownAction) => ACTION.test(action.type) && action.type.endsWith('/fulfilled'),
        (state, action: PayloadAction<StaffOrder>) => {
          state.busyOrderId = null;
          delete state.before[action.payload.id];
          put(state, action.payload);
        },
      )
      .addMatcher(
        (action: UnknownAction) => ACTION.test(action.type) && action.type.endsWith('/rejected'),
        (state, action: PayloadAction<ErrorState | undefined, string, { arg: Action }>) => {
          state.busyOrderId = null;
          state.error = action.payload ?? null;
          // Volta como estava: o pedido some da fila só se a API confirmar.
          const previous = state.before[action.meta.arg.orderId];
          if (previous) {
            delete state.before[previous.id];
            put(state, previous);
          }
        },
      );
  },
});

export const { storeChosen, storeNotice } = storeOrdersSlice.actions;
export const storeOrdersReducer = storeOrdersSlice.reducer;

type Dispatch = ThunkDispatch<State, Dependencies, UnknownAction>;

type OrderUpdate = {
  type: 'STATUS_CHANGED' | 'CANCELLATION_REQUESTED' | (string & {});
  orderId: string;
  code: string;
  from: string | null;
  to: string | null;
  reason: string | null;
};

/**
 * Fila ao vivo em `/topic/store/{id}/orders` (RN 13): qualquer mudança recarrega pela API. Um
 * pedido novo cancelado (sem aceite em 5 min, ou pelo cliente) sai com aviso (RN 6.2).
 */
export const watchStoreOrders =
  (storeId: string) =>
  (dispatch: Dispatch, getState: () => State, extra: Dependencies): (() => void) => {
    extra.realtime.start();
    return extra.realtime.subscribe<OrderUpdate>(`/topic/store/${storeId}/orders`, (update) => {
      if (update.type !== 'STATUS_CHANGED' && update.type !== 'CANCELLATION_REQUESTED') return;
      const mine = getState().storeOrders.handled.includes(update.orderId);
      if (update.to === 'CANCELED' && update.from === 'AWAITING_ACCEPTANCE' && !mine) {
        dispatch(
          storeNotice(
            `Pedido ${update.code} cancelado${update.reason ? `: ${update.reason}` : ''}.`,
          ),
        );
      }
      if (update.type === 'CANCELLATION_REQUESTED') {
        dispatch(
          storeNotice(`O cliente pediu para cancelar o pedido ${update.code}. Decida no painel.`),
        );
      }
      dispatch(loadStoreOrders());
    });
  };

/** RN 13: o alerta toca enquanto houver pedido esperando aceite e para quando não houver. */
export const syncAlert =
  () =>
  (_dispatch: Dispatch, getState: () => State, extra: Dependencies): Promise<void> =>
    needsAlert(getState().storeOrders.orders) ? extra.alert.start() : extra.alert.stop();

/** Para o alerta ao sair da fila (trocar de modo, sair da conta). */
export const stopAlert =
  () =>
  (_dispatch: Dispatch, _getState: () => State, extra: Dependencies): Promise<void> =>
    extra.alert.stop();
