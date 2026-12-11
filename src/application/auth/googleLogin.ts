import { createAsyncThunk } from '@reduxjs/toolkit';

import type { Dependencies } from '../dependencies';
import { toErrorState, type ErrorState } from '../errors';
import { signIn } from '../session/sessionSlice';

type ThunkConfig = { extra: Dependencies; rejectValue: ErrorState };

export type GoogleLoginResult = { status: 'signedIn'; newUser: boolean } | { status: 'cancelled' };

/**
 * Entra com o Google (RN 2.0). Na conta nova a API responde `SIGNUP_DATA_REQUIRED`: a tela
 * mostra o aceite dos termos e chama de novo com `termsVersion`, reaproveitando a conta já
 * escolhida. O telefone de contato fica para antes do primeiro pedido (`canPlaceOrders`).
 */
export const googleLogin = createAsyncThunk<
  GoogleLoginResult,
  { termsVersion?: string } | undefined,
  ThunkConfig
>('auth/googleLogin', async (input, { extra, dispatch, rejectWithValue }) => {
  try {
    const idToken = await extra.google.signIn({ silent: Boolean(input?.termsVersion) });
    if (!idToken) return { status: 'cancelled' };
    const result = await extra.auth.loginWithGoogle({ idToken, termsVersion: input?.termsVersion });
    await dispatch(signIn({ tokens: result.tokens, user: result.user })).unwrap();
    return { status: 'signedIn', newUser: result.newUser };
  } catch (error) {
    return rejectWithValue(toErrorState(error));
  }
});
