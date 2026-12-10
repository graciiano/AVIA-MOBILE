import { createAsyncThunk } from '@reduxjs/toolkit';

import type { EmailCodeSent, SignupData } from '@/domain/ports';

import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';
import { signIn } from '../session/sessionSlice';

type ThunkConfig = { extra: Dependencies; rejectValue: ErrorState };

/** Manda o código de 6 dígitos para o e-mail (RN 2.0). */
export const requestEmailCode = createAsyncThunk<EmailCodeSent, string, ThunkConfig>(
  'auth/requestEmailCode',
  async (email, { extra, rejectWithValue }) => {
    try {
      return await extra.auth.requestEmailCode(email.trim());
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);

/**
 * Confere o código e abre a sessão. No primeiro acesso a API responde `SIGNUP_DATA_REQUIRED`
 * sem gastar o código: a tela pede nome, telefone e aceite e chama de novo com `signup`.
 */
export const verifyEmailCode = createAsyncThunk<
  { newUser: boolean },
  { email: string; code: string; signup?: SignupData },
  ThunkConfig
>('auth/verifyEmailCode', async ({ email, code, signup }, { extra, dispatch, rejectWithValue }) => {
  try {
    const result = await extra.auth.verifyEmailCode({ email: email.trim(), code, signup });
    await dispatch(signIn({ tokens: result.tokens, user: result.user })).unwrap();
    return { newUser: result.newUser };
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});
