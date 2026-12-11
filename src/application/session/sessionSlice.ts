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
  /** Versão dos termos que falta aceitar (RN 15); enquanto houver, o app só mostra o aceite. */
  termsVersion: string | null;
};

const initialState: SessionState = {
  status: 'loading',
  user: null,
  mode: null,
  termsVersion: null,
};

/** Versão a aceitar, ou `null` se está em dia (ou se não deu para consultar). */
const pendingTerms = async (extra: Dependencies) => {
  const terms = await extra.session.termsStatus().catch(() => null);
  return terms && !terms.upToDate ? terms.currentVersion : null;
};

type ThunkConfig = { extra: Dependencies };

/** Ao abrir o app: tokens do armazenamento seguro → `GET /me` → modo. */
export const restoreSession = createAsyncThunk<
  { user: User; lastMode: AppMode | null; termsVersion: string | null } | null,
  void,
  ThunkConfig
>('session/restore', async (_, { extra }) => {
  if (!(await extra.tokens.load())) return null;
  try {
    const user = await extra.session.me();
    return {
      user,
      lastMode: await extra.preferences.getLastMode(),
      termsVersion: await pendingTerms(extra),
    };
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

/** Lê a conta de novo (ex.: papel COURIER novo depois do cadastro de entregador). */
export const reloadUser = createAsyncThunk<User, void, ThunkConfig>(
  'session/reloadUser',
  async (_, { extra }) => extra.session.me(),
);

/** Sair: tira o token de push e avisa a API (se der) e apaga tudo do aparelho. */
export const signOut = createAsyncThunk<void, void, ThunkConfig>(
  'session/signOut',
  async (_, { extra }) => {
    await unregisterPush(extra).catch(() => undefined);
    // Entregador online: sai das ofertas e para a localização antes de o token sumir.
    if (await extra.location.isTracking().catch(() => false)) {
      await extra.presence.goOffline().catch(() => undefined);
      await extra.location.stop().catch(() => undefined);
    }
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

/** Uma chamada voltou com TERMS_VERSION_OUTDATED: confere a versão e abre o aceite. */
export const checkTerms = createAsyncThunk<string | null, void, ThunkConfig>(
  'session/checkTerms',
  async (_, { extra }) => pendingTerms(extra),
);

export const acceptTerms = createAsyncThunk<
  string | null,
  string,
  ThunkConfig & { rejectValue: ErrorState }
>('session/acceptTerms', async (version, { extra, rejectWithValue }) => {
  try {
    const status = await extra.session.acceptTerms(version);
    return status.upToDate ? null : status.currentVersion;
  } catch (error) {
    const state = toErrorState(error);
    // Saiu outra versão enquanto a tela estava aberta: mostra a nova.
    if (state.code === 'TERMS_VERSION_OUTDATED') return pendingTerms(extra);
    return rejectWithValue(state);
  }
});

export type LinkResult = 'linked' | 'canceled';

/** Vincula o Google à conta logada (o seletor do Google abre no aparelho). */
export const linkGoogle = createAsyncThunk<
  { result: LinkResult; user: User | null },
  void,
  ThunkConfig & { rejectValue: ErrorState }
>('session/linkGoogle', async (_, { extra, rejectWithValue }) => {
  try {
    const idToken = await extra.google.signIn();
    if (!idToken) return { result: 'canceled', user: null };
    await extra.session.linkGoogle(idToken);
    return { result: 'linked', user: await extra.session.me() };
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

export const unlinkGoogle = createAsyncThunk<User, void, ThunkConfig & { rejectValue: ErrorState }>(
  'session/unlinkGoogle',
  async (_, { extra, rejectWithValue }) => {
    try {
      await extra.session.unlinkGoogle();
      await extra.google.signOut().catch(() => undefined);
      return await extra.session.me();
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/** Meus dados em JSON (LGPD, RN 15); a tela entrega para o compartilhamento do sistema. */
export const exportMyData = createAsyncThunk<
  string,
  void,
  ThunkConfig & { rejectValue: ErrorState }
>('session/exportData', async (_, { extra, rejectWithValue }) => {
  try {
    return await extra.session.exportData();
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

/** Exclui a conta (irreversível, RN 15) e sai do aparelho. */
export const deleteAccount = createAsyncThunk<
  void,
  void,
  ThunkConfig & { rejectValue: ErrorState }
>('session/deleteAccount', async (_, { extra, dispatch, rejectWithValue }) => {
  try {
    await extra.session.deleteAccount();
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
  await dispatch(signOut());
});

const started = (state: SessionState, user: User, lastMode: AppMode | null) => {
  state.status = 'authenticated';
  state.user = user;
  state.mode = resolveMode(user.roles, lastMode);
};

const ended = (state: SessionState) => {
  state.status = 'anonymous';
  state.user = null;
  state.mode = null;
  state.termsVersion = null;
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
        if (payload) {
          started(state, payload.user, payload.lastMode);
          state.termsVersion = payload.termsVersion;
        } else ended(state);
      })
      .addCase(checkTerms.fulfilled, (state, { payload }) => {
        if (state.status === 'authenticated') state.termsVersion = payload;
      })
      .addCase(acceptTerms.fulfilled, (state, { payload }) => {
        state.termsVersion = payload;
      })
      .addCase(linkGoogle.fulfilled, (state, { payload }) => {
        if (payload.user) state.user = payload.user;
      })
      .addCase(unlinkGoogle.fulfilled, (state, { payload }) => {
        state.user = payload;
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
      .addCase(reloadUser.fulfilled, (state, { payload }) => {
        if (state.status === 'authenticated') state.user = payload;
      })
      .addCase(signOut.fulfilled, ended)
      .addCase(signOut.rejected, ended);
  },
});

export const { sessionExpired, modeCleared, retryRequested } = sessionSlice.actions;
export const sessionReducer = sessionSlice.reducer;
