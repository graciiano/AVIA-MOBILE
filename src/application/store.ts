import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';

import type { Dependencies } from './dependencies';
import { addressReducer } from './address/addressSlice';
import { pushReducer } from './push/pushSlice';
import { storefrontReducer } from './storefront/storefrontSlice';
import { sessionReducer } from './session/sessionSlice';

/** Redux Toolkit, a mesma escolha do AVIA-FRONTEND (docs/adr/0001-estado-redux-toolkit.md). */
export function makeStore(dependencies: Dependencies) {
  return configureStore({
    reducer: {
      session: sessionReducer,
      push: pushReducer,
      addresses: addressReducer,
      storefront: storefrontReducer,
    },
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: dependencies } }),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const selectSession = (state: RootState) => state.session;
export const selectPush = (state: RootState) => state.push;
export const selectAddresses = (state: RootState) => state.addresses;
export const selectStorefront = (state: RootState) => state.storefront;
