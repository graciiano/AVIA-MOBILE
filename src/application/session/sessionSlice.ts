import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { availableModes, resolveMode, type AppMode } from '@/domain/entities/AppMode';
import type { User } from '@/domain/entities/User';
import { CLIENT_ERROR_CODES, isDomainError } from '@/domain/errors/DomainError';
import type { Tokens } from '@/domain/ports';

import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';
import { unregisterPush } from '../push/pushSlice';

/**
 * - `loading`: lendo a sessão guardada ao abrir o app.
 * - `anonymous`: sem sessão.
 * - `authenticated`: logado; `mode` é o modo ativo, ou `null` enquanto não escolheu.
 * - `unavailable`: há sessão guardada, mas a API não respondeu (sem internet, por exemplo).
 */
export type SessionStatus = 'loading' | 'anonymous' | 'authenticated' | 'unavailable';

export type SessionState = {
  status: SessionStatus;
  user: User | null;
  mode: AppMode | null;
};

const initialState: SessionState = { status: 'loading', user: null, mode: null };

type ThunkConfig = { extra: Dependencies };

/** Ao abrir o app: tokens do armazenamento seguro → `GET /me` → modo. */
export const restoreSession = createAsyncThunk<
  { user: User; lastMode: AppMode | null } | null,
  void,
  ThunkConfig
>('session/restore', async (_, { extra }) => {
  if (!(await extra.tokens.load())) return null;
  try {
    const user = await extra.session.me();
    return { user, lastMode: await extra.preferences.getLastMode() };
  } catch (error) {
    if (isDomainError(error, CLIENT_ERROR_CODES.unauthenticated)) {
      await extra.tokens.clear();
      return null;
    }
    throw error;
  }
});

/** Depois de um login bem-sucedido (card [MOB] Login): guarda os tokens e abre a sessão. */
export const signIn = createAsyncThunk<
  { user: User; lastMode: AppMode | null },
  { tokens: Tokens; user: User },
  ThunkConfig
>('session/signIn', async ({ tokens, user }, { extra }) => {
  await extra.tokens.save(tokens);
  return { user, lastMode: await extra.preferences.getLastMode() };
});

/** Escolha no seletor de modo. O último modo usado é lembrado no aparelho. */
export const chooseMode = createAsyncThunk<AppMode, AppMode, ThunkConfig>(
  'session/chooseMode',
  async (mode, { extra }) => {
    await extra.preferences.setLastMode(mode);
    return mode;
  },
);

/** Telefone de contato antes do primeiro pedido (RN 2.0). */
export const savePhone = createAsyncThunk<User, string, ThunkConfig & { rejectValue: ErrorState }>(
  'session/savePhone',
  async (phone, { extra, rejectWithValue }) => {
    try {
      return await extra.session.updatePhone(phone);
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** Sair: tira o token de push e avisa a API (se der) e apaga tudo do aparelho. */
export const signOut = createAsyncThunk<void, void, ThunkConfig>(
  'session/signOut',
  async (_, { extra }) => {
    await unregisterPush(extra).catch(() => undefined);
    // O WebSocket é do usuário que saiu: a próxima conexão vai com o token do próximo.
    await extra.realtime.stop().catch(() => undefined);
    await extra.google.signOut().catch(() => undefined);
    try {
      await extra.session.logout();
    } catch {
      // Sem rede ou sessão já encerrada: o aparelho sai do mesmo jeito.
    } finally {
      await extra.tokens.clear();
    }
  },
);

const started = (state: SessionState, user: User, lastMode: AppMode | null) => {
  state.status = 'authenticated';
  state.user = user;
  state.mode = resolveMode(user.roles, lastMode);
};

const ended = (state: SessionState) => {
  state.status = 'anonymous';
  state.user = null;
  state.mode = null;
};

const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    /** O refresh falhou (token revogado ou vencido): volta para o login. */
    sessionExpired: ended,
    /** Abre o seletor de modo para trocar (só faz sentido com mais de um modo). */
    modeCleared(state) {
      if (state.user && availableModes(state.user.roles).length > 1) state.mode = null;
    },
    retryRequested(state, _action: PayloadAction<void>) {
      state.status = 'loading';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(restoreSession.fulfilled, (state, { payload }) => {
        if (payload) started(state, payload.user, payload.lastMode);
        else ended(state);
      })
      .addCase(restoreSession.rejected, (state) => {
        state.status = 'unavailable';
      })
      .addCase(signIn.fulfilled, (state, { payload }) =>
        started(state, payload.user, payload.lastMode),
      )
      .addCase(chooseMode.fulfilled, (state, { payload }) => {
        if (state.user && availableModes(state.user.roles).includes(payload)) state.mode = payload;
      })
      .addCase(savePhone.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(signOut.fulfilled, ended)
      .addCase(signOut.rejected, ended);
  },
});

export const { sessionExpired, modeCleared, retryRequested } = sessionSlice.actions;
export const sessionReducer = sessionSlice.reducer;
