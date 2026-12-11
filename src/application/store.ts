import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';

import type { Dependencies } from './dependencies';
import { addressReducer } from './address/addressSlice';
import { aftercareReducer } from './aftercare/aftercareSlice';
import { cartReducer } from './cart/cartSlice';
import { catalogReducer } from './catalog/catalogSlice';
import { checkoutReducer } from './checkout/checkoutSlice';
import { connectivityReducer } from './connectivity/connectivitySlice';
import { courierReducer } from './courier/courierSlice';
import { deliveryReducer } from './courier/deliverySlice';
import { earningsReducer } from './courier/earningsSlice';
import { storeOperationReducer } from './storeStaff/storeOperationSlice';
import { storeOrdersReducer } from './storeStaff/storeOrdersSlice';
import { presenceReducer } from './courier/presenceSlice';
import { trackingReducer } from './tracking/trackingSlice';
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
      catalog: catalogReducer,
      cart: cartReducer,
      checkout: checkoutReducer,
      tracking: trackingReducer,
      aftercare: aftercareReducer,
      connectivity: connectivityReducer,
      courier: courierReducer,
      presence: presenceReducer,
      delivery: deliveryReducer,
      earnings: earningsReducer,
      storeOrders: storeOrdersReducer,
      storeOperation: storeOperationReducer,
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
export const selectCatalog = (state: RootState) => state.catalog;
export const selectCart = (state: RootState) => state.cart.cart;
export const selectCheckout = (state: RootState) => state.checkout;
export const selectTracking = (state: RootState) => state.tracking;
export const selectAftercare = (state: RootState) => state.aftercare;
export const selectConnectivity = (state: RootState) => state.connectivity;
export const selectCourier = (state: RootState) => state.courier;
export const selectPresence = (state: RootState) => state.presence;
export const selectDelivery = (state: RootState) => state.delivery;
export const selectEarnings = (state: RootState) => state.earnings;
export const selectStoreOrders = (state: RootState) => state.storeOrders;
export const selectStoreOperation = (state: RootState) => state.storeOperation;
