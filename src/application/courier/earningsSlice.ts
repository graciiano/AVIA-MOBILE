import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import { periodStart, type LedgerEntry } from '@/domain/entities/Earnings';

import { toErrorState, type ErrorState } from '../errors';
import type { Dependencies } from '../dependencies';

export type EarningsState = {
  status: 'idle' | 'loading' | 'refreshing' | 'ready' | 'error';
  balance: number;
  /** Lançamentos do mês corrente (o bastante para hoje, semana e mês). */
  entries: LedgerEntry[];
  error: ErrorState | null;
};

const initialState: EarningsState = { status: 'idle', balance: 0, entries: [], error: null };

const PAGE = 100;
/** Teto de páginas por carga: 500 lançamentos cobrem com folga um mês de corridas. */
const MAX_PAGES = 5;

type Config = { extra: Dependencies; rejectValue: ErrorState };

/**
 * G12: saldo e lançamentos desde o começo do período mais longo (o mês, ou a semana quando
 * ela começou no mês anterior). A API devolve os mais recentes primeiro.
 */
export const loadEarnings = createAsyncThunk<
  { balance: number; entries: LedgerEntry[] },
  void,
  Config
>('earnings/load', async (_, { extra, rejectWithValue }) => {
  try {
    const now = Date.now();
    const since = Math.min(periodStart('month', now), periodStart('week', now));
    const entries: LedgerEntry[] = [];
    let balance = 0;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const statement = await extra.earnings.statement(page, PAGE);
      balance = page === 0 ? statement.balance : balance;
      const recent = statement.entries.filter(
        (entry) => new Date(entry.createdAt).getTime() >= since,
      );
      entries.push(...recent);
      if (recent.length < statement.entries.length || statement.entries.length < PAGE) break;
    }
    return { balance, entries };
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});

const earningsSlice = createSlice({
  name: 'earnings',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadEarnings.pending, (state) => {
        state.status =
          state.status === 'idle' || state.status === 'error' ? 'loading' : 'refreshing';
        state.error = null;
      })
      .addCase(loadEarnings.fulfilled, (state, { payload }) => {
        state.status = 'ready';
        state.balance = payload.balance;
        state.entries = payload.entries;
      })
      .addCase(loadEarnings.rejected, (state, { payload }) => {
        state.status = state.entries.length ? 'ready' : 'error';
        state.error = payload ?? null;
      });
  },
});

export const earningsReducer = earningsSlice.reducer;
