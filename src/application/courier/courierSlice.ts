import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { LocalPhoto } from '@/domain/entities/Aftercare';
import type {
  Courier,
  CourierDocument,
  CourierDraft,
  DocumentType,
} from '@/domain/entities/Courier';

import { toErrorState, type ErrorState } from '../errors';
import type { Dependencies } from '../dependencies';

export type CourierState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  courier: Courier | null;
  documents: CourierDocument[];
  error: ErrorState | null;
};

const initialState: CourierState = { status: 'idle', courier: null, documents: [], error: null };

type Rejectable = {
  extra: Dependencies;
  rejectValue: ErrorState;
  state: { courier: CourierState };
};

/** Cadastro e documentos de quem entrega (G1 a G4). `courier=null`: ainda não se cadastrou. */
export const loadCourier = createAsyncThunk<
  { courier: Courier | null; documents: CourierDocument[] },
  void,
  Rejectable
>('courier/load', async (_, { extra, rejectWithValue }) => {
  try {
    const courier = await extra.couriers.mine();
    return { courier, documents: courier ? await extra.couriers.documents() : [] };
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

/** G1: cria o cadastro (e o papel COURIER) ou corrige os dados de um reprovado. */
export const saveCourier = createAsyncThunk<Courier, CourierDraft, Rejectable>(
  'courier/save',
  async (draft, { extra, getState, rejectWithValue }) => {
    try {
      const existing = getState().courier.courier;
      return existing ? await extra.couriers.update(draft) : await extra.couriers.register(draft);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/**
 * G2: envia a foto de um documento. Se já havia um do mesmo tipo, troca. A foto sai do cache
 * do aparelho depois do envio (RN 15).
 */
export const uploadDocument = createAsyncThunk<
  CourierDocument[],
  { type: DocumentType; photo: LocalPhoto },
  Rejectable
>('courier/uploadDocument', async ({ type, photo }, { extra, getState, rejectWithValue }) => {
  try {
    const previous = getState().courier.documents.filter((document) => document.type === type);
    await extra.couriers.uploadDocument(type, photo);
    for (const document of previous) await extra.couriers.deleteDocument(document.id);
    await extra.photos.discard(photo.uri);
    return await extra.couriers.documents();
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

/** Envia para a análise de Operações. */
export const submitCourier = createAsyncThunk<Courier, void, Rejectable>(
  'courier/submit',
  async (_, { extra, rejectWithValue }) => {
    try {
      return await extra.couriers.submit();
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

const courierSlice = createSlice({
  name: 'courier',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadCourier.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadCourier.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.courier = payload.courier;
        state.documents = payload.documents;
      })
      .addCase(loadCourier.rejected, (state, { payload }) => {
        state.status = 'error';
        state.error = payload ?? null;
      })
      .addCase(saveCourier.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.courier = payload;
      })
      .addCase(uploadDocument.fulfilled, (state, { payload }) => {
        state.documents = payload;
      })
      .addCase(submitCourier.fulfilled, (state, { payload }) => {
        state.courier = payload;
      });
  },
});

export const courierReducer = courierSlice.reducer;
