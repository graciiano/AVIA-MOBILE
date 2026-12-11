import {
  createSlice,
  type PayloadAction,
  type ThunkDispatch,
  type UnknownAction,
} from '@reduxjs/toolkit';

import type { Dependencies } from '../dependencies';
import { restoreSession, type SessionState } from '../session/sessionSlice';

export type ConnectivityState = {
  online: boolean;
  /** Quantas vezes a internet voltou: telas que carregam dados recarregam quando muda. */
  reconnects: number;
};

const initialState: ConnectivityState = { online: true, reconnects: 0 };

const connectivitySlice = createSlice({
  name: 'connectivity',
  initialState,
  reducers: {
    connectionChanged(state, { payload }: PayloadAction<boolean>) {
      if (payload && !state.online) state.reconnects += 1;
      state.online = payload;
    },
  },
});

export const { connectionChanged } = connectivitySlice.actions;
export const connectivityReducer = connectivitySlice.reducer;

type State = { connectivity: ConnectivityState; session: SessionState };

/**
 * Acompanha a internet (Figma F5). Ao voltar: as telas abertas recarregam (`reconnects`) e, se a
 * primeira carga tinha falhado (tela "Sem conexão"), o app tenta abrir a sessão de novo.
 */
export const watchConnectivity =
  () =>
  (
    dispatch: ThunkDispatch<State, Dependencies, UnknownAction>,
    getState: () => State,
    extra: Dependencies,
  ): (() => void) =>
    extra.connectivity.subscribe((online) => {
      const wasOnline = getState().connectivity.online;
      dispatch(connectionChanged(online));
      if (online && !wasOnline && getState().session.status === 'unavailable') {
        dispatch(restoreSession());
      }
    });
