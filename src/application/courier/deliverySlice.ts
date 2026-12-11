import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
  type ThunkDispatch,
  type UnknownAction,
} from '@reduxjs/toolkit';

import type { LocalPhoto } from '@/domain/entities/Aftercare';
import type { CurrentDelivery, Offer } from '@/domain/entities/Delivery';

import { toErrorState, type ErrorState } from '../errors';
import type { Dependencies } from '../dependencies';

/** Corrida que acabou de terminar, para a tela de fechamento. */
export type FinishedDelivery = {
  orderCode: string;
  kind: 'delivered' | 'returned';
  fee: number;
  /** Entregue com foto: Operações ainda revisa (RN 6.5). */
  underReview: boolean;
};

export type DeliveryState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  offer: Offer | null;
  current: CurrentDelivery | null;
  finished: FinishedDelivery | null;
  /** Códigos errados nesta corrida: a partir de 3 o app oferece a prova por foto. */
  wrongCodes: number;
  busy: boolean;
  error: ErrorState | null;
};

export const DELIVERY_ERRORS = {
  offerGone: 'OFFER_NOT_AVAILABLE',
  invalidCode: 'INVALID_DELIVERY_CODE',
  codeLocked: 'DELIVERY_CODE_LOCKED',
  noPosition: 'NO_POSITION',
} as const;

/** Depois de 3 códigos errados (ou do bloqueio), a prova por foto aparece (RN 6.5). */
export const PROOF_AFTER_WRONG_CODES = 3;

const initialState: DeliveryState = {
  status: 'idle',
  offer: null,
  current: null,
  finished: null,
  wrongCodes: 0,
  busy: false,
  error: null,
};

type Config = {
  extra: Dependencies;
  rejectValue: ErrorState;
  state: { delivery: DeliveryState };
};

const live = (offers: Offer[], now: number) =>
  offers.find((offer) => new Date(offer.expiresAt).getTime() > now) ?? null;

/** Corrida em andamento ou, sem ela, a oferta aberta (o push abre o app aqui). */
export const loadDelivery = createAsyncThunk<
  { current: CurrentDelivery | null; offer: Offer | null },
  void,
  Config
>('delivery/load', async (_, { extra, rejectWithValue }) => {
  try {
    const current = await extra.deliveries.current();
    if (current) return { current, offer: null };
    return { current: null, offer: live(await extra.deliveries.offers(), Date.now()) };
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

/** G7: aceita; a corrida passa a ser a entrega em andamento. */
export const acceptOffer = createAsyncThunk<CurrentDelivery | null, string, Config>(
  'delivery/accept',
  async (offerId, { extra, rejectWithValue }) => {
    try {
      await extra.deliveries.accept(offerId);
      return await extra.deliveries.current();
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** G7: recusa; a entrega vai para o próximo entregador (RN 10). */
export const rejectOffer = createAsyncThunk<void, string, Config>(
  'delivery/reject',
  async (offerId, { extra, rejectWithValue }) => {
    try {
      await extra.deliveries.reject(offerId);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

const step = (
  name: string,
  run: (extra: Dependencies, deliveryId: string) => Promise<CurrentDelivery>,
) =>
  createAsyncThunk<CurrentDelivery, void, Config>(
    `delivery/${name}`,
    async (_, { extra, getState, rejectWithValue }) => {
      const current = getState().delivery.current;
      if (!current) return rejectWithValue(toErrorState(new Error('sem corrida')));
      try {
        return await run(extra, current.id);
      } catch (error) {
        return rejectWithValue(toErrorState(error));
      }
    },
  );

/** G8: "Cheguei na loja". */
export const arriveAtStore = step('arrive', (extra, id) => extra.deliveries.arrive(id));

/** G8: "Retirei o pedido": o pedido sai para entrega. */
export const pickUpOrder = step('pickUp', (extra, id) => extra.deliveries.pickUp(id));

/** G10: código de 4 dígitos que o cliente vê no app (RN 6.5). */
export const completeWithCode = createAsyncThunk<
  CurrentDelivery,
  { code: string; documentChecked: boolean },
  Config
>('delivery/complete', async ({ code, documentChecked }, { extra, getState, rejectWithValue }) => {
  const current = getState().delivery.current;
  if (!current) return rejectWithValue(toErrorState(new Error('sem corrida')));
  try {
    return await extra.deliveries.complete(current.id, code, documentChecked);
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

/** G10, plano B: foto da entrega com a posição de agora. A foto sai do cache depois (RN 15). */
export const completeWithProof = createAsyncThunk<
  CurrentDelivery,
  { photo: LocalPhoto; documentChecked: boolean },
  Config
>(
  'delivery/completeWithProof',
  async ({ photo, documentChecked }, { extra, getState, rejectWithValue }) => {
    const current = getState().delivery.current;
    if (!current) return rejectWithValue(toErrorState(new Error('sem corrida')));
    try {
      const position = await extra.position.get();
      if (!position) {
        return rejectWithValue({
          code: DELIVERY_ERRORS.noPosition,
          message: 'Não conseguimos sua localização. Confira se o GPS está ligado e tente de novo.',
        });
      }
      const delivered = await extra.deliveries.completeWithProof(
        current.id,
        photo,
        position,
        documentChecked,
      );
      await extra.photos.discard(photo.uri);
      return delivered;
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** G11: cliente ausente, endereço não encontrado… */
export const reportIssue = createAsyncThunk<CurrentDelivery, string, Config>(
  'delivery/issue',
  async (reason, { extra, getState, rejectWithValue }) => {
    const current = getState().delivery.current;
    if (!current) return rejectWithValue(toErrorState(new Error('sem corrida')));
    try {
      return await extra.deliveries.reportIssue(current.id, reason);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** G11: devolveu o pedido na loja; a corrida termina. */
export const returnToStore = createAsyncThunk<FinishedDelivery, void, Config>(
  'delivery/return',
  async (_, { extra, getState, rejectWithValue }) => {
    const current = getState().delivery.current;
    if (!current) return rejectWithValue(toErrorState(new Error('sem corrida')));
    try {
      await extra.deliveries.returnToStore(current.id, current.issueReason ?? 'Devolvido à loja');
      return {
        orderCode: current.orderCode,
        kind: 'returned',
        fee: current.fee,
        underReview: false,
      };
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

const finish = (state: DeliveryState, delivered: CurrentDelivery, underReview: boolean) => {
  state.busy = false;
  state.current = null;
  state.wrongCodes = 0;
  state.finished = {
    orderCode: delivered.orderCode,
    kind: 'delivered',
    fee: delivered.fee,
    underReview,
  };
};

const deliverySlice = createSlice({
  name: 'delivery',
  initialState,
  reducers: {
    /** Oferta nova pelo tempo real (também chega por push com o app fechado). */
    offerReceived(state, action: PayloadAction<Offer>) {
      if (state.current) return;
      state.offer = action.payload;
      state.error = null;
    },
    /** Expirou na API ou o pedido foi cancelado. */
    offerClosed(state, action: PayloadAction<string>) {
      if (state.offer?.offerId === action.payload) state.offer = null;
    },
    /** O contador de 45 s chegou a zero na tela (RN 6.2). */
    offerExpired(state) {
      state.offer = null;
    },
    finishedSeen(state) {
      state.finished = null;
    },
    deliveryErrorSeen(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadDelivery.pending, (state) => {
        if (state.status === 'idle') state.status = 'loading';
      })
      .addCase(loadDelivery.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        if (payload.current?.id !== state.current?.id) state.wrongCodes = 0;
        state.current = payload.current;
        state.offer = payload.current ? null : (payload.offer ?? state.offer);
      })
      .addCase(loadDelivery.rejected, (state, { payload }) => {
        state.status = state.status === 'ready' ? 'ready' : 'error';
        state.error = payload ?? null;
      })
      .addCase(acceptOffer.fulfilled, (state, { payload }) => {
        state.busy = false;
        state.offer = null;
        state.current = payload;
        state.wrongCodes = 0;
      })
      .addCase(acceptOffer.rejected, (state, { payload }) => {
        state.busy = false;
        state.offer = null;
        state.error =
          payload?.code === DELIVERY_ERRORS.offerGone
            ? { code: payload.code, message: 'Essa corrida não está mais disponível.' }
            : (payload ?? null);
      })
      .addCase(rejectOffer.fulfilled, (state) => {
        state.busy = false;
        state.offer = null;
      })
      .addCase(rejectOffer.rejected, (state) => {
        // Recusar algo que já expirou dá no mesmo: a oferta some.
        state.busy = false;
        state.offer = null;
      })
      .addCase(completeWithCode.fulfilled, (state, { payload }) => finish(state, payload, false))
      .addCase(completeWithCode.rejected, (state, { payload }) => {
        state.busy = false;
        state.error = payload ?? null;
        if (payload?.code === DELIVERY_ERRORS.invalidCode && state.current) {
          state.wrongCodes += 1;
          state.current.codeAttemptsLeft = Math.max(0, state.current.codeAttemptsLeft - 1);
        }
        if (payload?.code === DELIVERY_ERRORS.codeLocked && state.current) {
          state.current.codeAttemptsLeft = 0;
        }
      })
      .addCase(completeWithProof.fulfilled, (state, { payload }) => finish(state, payload, true))
      .addCase(returnToStore.fulfilled, (state, { payload }) => {
        state.busy = false;
        state.current = null;
        state.wrongCodes = 0;
        state.finished = payload;
      })
      .addMatcher(
        (action: UnknownAction) => /^delivery\/(arrive|pickUp|issue)\/fulfilled$/.test(action.type),
        (state, action: PayloadAction<CurrentDelivery>) => {
          state.busy = false;
          state.current = action.payload;
        },
      )
      .addMatcher(
        (action: UnknownAction) =>
          action.type.startsWith('delivery/') &&
          action.type.endsWith('/pending') &&
          action.type !== 'delivery/load/pending',
        (state) => {
          state.busy = true;
          state.error = null;
        },
      )
      .addMatcher(
        (action: UnknownAction) =>
          /^delivery\/(arrive|pickUp|issue|completeWithProof|return)\/rejected$/.test(action.type),
        (state, action: PayloadAction<ErrorState | undefined>) => {
          state.busy = false;
          state.error = action.payload ?? null;
        },
      );
  },
});

export const { offerReceived, offerClosed, offerExpired, finishedSeen, deliveryErrorSeen } =
  deliverySlice.actions;
export const deliveryReducer = deliverySlice.reducer;

type OfferEvent = { type: 'OFFER'; offer: Offer } | { type: 'OFFER_CLOSED'; offerId: string };

type Dispatch = ThunkDispatch<{ delivery: DeliveryState }, Dependencies, UnknownAction>;

/**
 * Ofertas ao vivo em `/user/queue/offers` (RN 10). Os valores chegam como número ou texto
 * (BigDecimal); a tela só formata. Devolve a função que desliga.
 */
export const watchOffers =
  () =>
  (dispatch: Dispatch, _getState: () => unknown, extra: Dependencies): (() => void) => {
    extra.realtime.start();
    return extra.realtime.subscribe<OfferEvent>('/user/queue/offers', (event) => {
      if (event.type === 'OFFER') {
        const offer = event.offer;
        dispatch(
          offerReceived({
            ...offer,
            distanceKm: Number(offer.distanceKm),
            fee: Number(offer.fee),
            collectOnDelivery:
              offer.collectOnDelivery === null || offer.collectOnDelivery === undefined
                ? null
                : Number(offer.collectOnDelivery),
          }),
        );
      } else if (event.type === 'OFFER_CLOSED') {
        dispatch(offerClosed(event.offerId));
      }
    });
  };
