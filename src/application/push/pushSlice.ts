import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import type { PushData, PushPermission } from '@/domain/ports';

import type { Dependencies } from '../dependencies';

export type PushState = { permission: PushPermission | 'unknown' };

const initialState: PushState = { permission: 'unknown' };

type ThunkConfig = { extra: Dependencies };

/** Registra o token na API se mudou desde o último registro. */
async function registerToken(extra: Dependencies, token: string, platform: 'ANDROID' | 'IOS') {
  if ((await extra.preferences.getPushToken()) === token) return;
  await extra.devices.register(token, platform);
  await extra.preferences.setPushToken(token);
}

/**
 * Liga o push depois do login (RN 13). Com `ask: false` só registra se a permissão já foi dada;
 * com `ask: true` (botão da tela de explicação, RN 15) abre o pedido do sistema. Recusar não
 * trava nada: o app segue sem push.
 */
export const enablePush = createAsyncThunk<PushPermission, { ask: boolean }, ThunkConfig>(
  'push/enable',
  async ({ ask }, { extra }) => {
    let permission = await extra.push.permission();
    if (permission !== 'granted' && ask) {
      permission = (await extra.push.requestPermission()) ? 'granted' : 'denied';
    }
    if (permission !== 'granted') return permission;
    try {
      const device = await extra.push.deviceToken();
      if (device) await registerToken(extra, device.token, device.platform);
    } catch {
      // Sem rede ou sem serviço de push: tenta de novo na próxima abertura.
    }
    return permission;
  },
);

/** O sistema trocou o token: registra o novo. */
export const pushTokenChanged = createAsyncThunk<void, string, ThunkConfig>(
  'push/tokenChanged',
  async (token, { extra }) => {
    const device = await extra.push.deviceToken().catch(() => null);
    await registerToken(extra, token, device?.platform ?? 'ANDROID').catch(() => undefined);
  },
);

/**
 * Ouve troca de token e toque em notificação. Devolve a função que para de ouvir.
 * `onOpen` recebe os dados do push; a navegação fica com a apresentação.
 */
export const listenPush =
  (onOpen: (data: PushData) => void) =>
  async (
    dispatch: (action: unknown) => unknown,
    _getState: unknown,
    extra: Dependencies,
  ): Promise<() => void> => {
    const stopToken = extra.push.onTokenChange((token) => void dispatch(pushTokenChanged(token)));
    const stopOpened = extra.push.onOpened(onOpen);
    const initial = await extra.push.initialOpened().catch(() => null);
    if (initial) onOpen(initial);
    return () => {
      stopToken();
      stopOpened();
    };
  };

/** Logout: tira o token da API (enquanto o access ainda vale) para o aparelho parar de receber. */
export async function unregisterPush(extra: Dependencies) {
  const token = await extra.preferences.getPushToken();
  if (!token) return;
  try {
    await extra.devices.unregister(token);
  } finally {
    await extra.preferences.setPushToken(null);
  }
}

const pushSlice = createSlice({
  name: 'push',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(enablePush.fulfilled, (state, { payload }) => {
      state.permission = payload;
    });
  },
});

export const pushReducer = pushSlice.reducer;
