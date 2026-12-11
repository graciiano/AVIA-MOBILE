import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import {
  clockStarted,
  clockStopped,
  todayClock,
  type OnlineClock,
  type Presence,
} from '@/domain/entities/Presence';
import type { GeoPosition, LocationPermission } from '@/domain/ports';

import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';
import { syncLocationTracking } from './locationTracking';

export type PresenceState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  online: boolean;
  permission: LocationPermission | null;
  position: GeoPosition | null;
  clock: OnlineClock | null;
  /** A API tirou do online enquanto o app estava fechado (sem posição por um tempo). */
  droppedOffline: boolean;
  busy: boolean;
  error: ErrorState | null;
};

const initialState: PresenceState = {
  status: 'idle',
  online: false,
  permission: null,
  position: null,
  clock: null,
  droppedOffline: false,
  busy: false,
  error: null,
};

type Config = { extra: Dependencies; rejectValue: ErrorState; state: { presence: PresenceState } };

/** Erros do aparelho (não vêm da API). */
export const PRESENCE_ERRORS = {
  permission: 'LOCATION_PERMISSION',
  gpsOff: 'GPS_OFF',
  noPosition: 'NO_POSITION',
} as const;

const positionOf = (presence: Presence): GeoPosition | null =>
  presence.latitude !== null && presence.longitude !== null
    ? { latitude: presence.latitude, longitude: presence.longitude }
    : null;

type Loaded = {
  presence: Presence;
  permission: LocationPermission;
  clock: OnlineClock;
  droppedOffline: boolean;
};

/**
 * Abre o início do entregador (G5/G6) e põe o aparelho de acordo com a API: se ela tirou do
 * online (app fechado, sem posição), para a localização e avisa; se segue online, garante que a
 * tarefa em segundo plano está rodando.
 */
export const loadPresence = createAsyncThunk<Loaded, void, Config>(
  'presence/load',
  async (_, { extra, rejectWithValue }) => {
    try {
      const [presence, tracking, permission, stored] = await Promise.all([
        extra.presence.get(),
        extra.location.isTracking(),
        extra.location.permission(),
        extra.preferences.getOnlineClock(),
      ]);
      const now = Date.now();
      let clock = todayClock(stored, now);
      let droppedOffline = false;
      if (!presence.online && (tracking || clock.since !== null)) {
        droppedOffline = tracking || clock.since !== null;
        await extra.location.stop();
        clock = clockStopped(clock, now);
      } else if (presence.online) {
        await syncLocationTracking(extra, true);
        clock = clockStarted(clock, now);
      }
      await extra.preferences.setOnlineClock(clock);
      return { presence, permission, clock, droppedOffline };
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/**
 * "Ficar online" (RN 2.4, RN 10): precisa da localização "sempre" e do GPS ligado; vai para a
 * API já com a posição atual e liga o envio em segundo plano.
 */
export const goOnline = createAsyncThunk<
  { presence: Presence; clock: OnlineClock; permission: LocationPermission },
  void,
  Config & { rejectValue: ErrorState & { permission?: LocationPermission } }
>('presence/online', async (_, { extra, rejectWithValue }) => {
  try {
    let permission = await extra.location.permission();
    if (permission !== 'granted') permission = await extra.location.requestPermission();
    if (permission !== 'granted') {
      return rejectWithValue({
        code: PRESENCE_ERRORS.permission,
        message:
          permission === 'foregroundOnly'
            ? 'Para receber corridas com o app em segundo plano, a localização precisa estar em "Permitir sempre".'
            : 'Para ficar online, a AVIA precisa da sua localização.',
        permission,
      });
    }
    if (!(await extra.location.servicesEnabled())) {
      return rejectWithValue({
        code: PRESENCE_ERRORS.gpsOff,
        message: 'Ligue a localização (GPS) do celular para ficar online.',
        permission,
      });
    }
    const position = await extra.position.get();
    if (!position) {
      return rejectWithValue({
        code: PRESENCE_ERRORS.noPosition,
        message: 'Não conseguimos achar sua posição. Vá para um lugar aberto e tente de novo.',
        permission,
      });
    }
    const presence = await extra.presence.goOnline(position);
    await syncLocationTracking(extra, true);
    const clock = clockStarted(await extra.preferences.getOnlineClock(), Date.now());
    await extra.preferences.setOnlineClock(clock);
    return { presence, clock, permission };
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

/** "Ficar offline": para as ofertas e a localização. */
export const goOffline = createAsyncThunk<{ presence: Presence; clock: OnlineClock }, void, Config>(
  'presence/offline',
  async (_, { extra, rejectWithValue }) => {
    try {
      const presence = await extra.presence.goOffline();
      await extra.location.stop();
      const clock = clockStopped(await extra.preferences.getOnlineClock(), Date.now());
      await extra.preferences.setOnlineClock(clock);
      return { presence, clock };
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

const presenceSlice = createSlice({
  name: 'presence',
  initialState,
  reducers: {
    droppedNoticeSeen(state) {
      state.droppedOffline = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadPresence.pending, (state) => {
        if (state.status === 'idle') state.status = 'loading';
      })
      .addCase(loadPresence.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.online = payload.presence.online;
        state.position = positionOf(payload.presence) ?? state.position;
        state.permission = payload.permission;
        state.clock = payload.clock;
        state.droppedOffline = state.droppedOffline || payload.droppedOffline;
        state.error = null;
      })
      .addCase(loadPresence.rejected, (state, { payload }) => {
        state.status = 'error';
        state.error = payload ?? null;
      })
      .addCase(goOnline.pending, (state) => {
        state.busy = true;
        state.error = null;
        state.droppedOffline = false;
      })
      .addCase(goOnline.fulfilled, (state, { payload }) => {
        state.busy = false;
        state.online = payload.presence.online;
        state.position = positionOf(payload.presence);
        state.clock = payload.clock;
        state.permission = payload.permission;
      })
      .addCase(goOnline.rejected, (state, { payload }) => {
        state.busy = false;
        state.error = payload ?? null;
        if (payload?.permission) state.permission = payload.permission;
      })
      .addCase(goOffline.pending, (state) => {
        state.busy = true;
        state.error = null;
      })
      .addCase(goOffline.fulfilled, (state, { payload }) => {
        state.busy = false;
        state.online = payload.presence.online;
        state.clock = payload.clock;
      })
      .addCase(goOffline.rejected, (state, { payload }) => {
        state.busy = false;
        state.error = payload ?? null;
      });
  },
});

export const { droppedNoticeSeen } = presenceSlice.actions;
export const presenceReducer = presenceSlice.reducer;
