import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import {
  addItem,
  repriceCart,
  setQuantity,
  type Cart,
  type CartItem,
  type CartStore,
} from '@/domain/entities/Cart';
import { reorderCart, reorderNotice } from '@/domain/entities/Aftercare';
import type { OrderDetail } from '@/domain/entities/Tracking';

import { toErrorState, type ErrorState } from '../errors';

import type { Dependencies } from '../dependencies';

export type CartState = { cart: Cart | null; hydrated: boolean };

const initialState: CartState = { cart: null, hydrated: false };

type ThunkConfig = { extra: Dependencies; state: { cart: CartState } };

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    cartReplaced: (state, { payload }: PayloadAction<Cart | null>) => {
      state.cart = payload;
      state.hydrated = true;
    },
  },
});

const { cartReplaced } = cartSlice.actions;

/** Troca a sacola no estado e no aparelho (falha ao gravar não impede o uso). */
const commit = createAsyncThunk<void, Cart | null, ThunkConfig>(
  'cart/commit',
  async (cart, { extra, dispatch }) => {
    dispatch(cartReplaced(cart));
    await extra.cartStorage.save(cart).catch(() => undefined);
  },
);

/** Lê a sacola do aparelho ao abrir o app (fechar e abrir mantém a sacola). */
export const hydrateCart = createAsyncThunk<void, void, ThunkConfig>(
  'cart/hydrate',
  async (_, { extra, dispatch, getState }) => {
    if (getState().cart.hydrated) return;
    const saved = await extra.cartStorage.load().catch(() => null);
    if (!getState().cart.hydrated) dispatch(cartReplaced(saved));
  },
);

export type AddResult = { status: 'added' } | { status: 'otherStore'; currentStore: string };

/**
 * Põe o item na sacola. Item de outra loja não entra (RN 5): a tela pergunta e chama de novo
 * com `replace` para esvaziar e começar de novo.
 */
export const addToCart = createAsyncThunk<
  AddResult,
  { store: CartStore; item: Omit<CartItem, 'key'>; replace?: boolean },
  ThunkConfig
>('cart/add', async ({ store, item, replace }, { dispatch, getState }) => {
  await dispatch(hydrateCart());
  const current = getState().cart.cart;
  if (current && current.storeId !== store.storeId && !replace) {
    return { status: 'otherStore', currentStore: current.storeName };
  }
  const base = current && current.storeId === store.storeId ? current : null;
  await dispatch(commit(addItem(base, store, item)));
  return { status: 'added' };
});

export const changeQuantity = createAsyncThunk<
  void,
  { key: string; quantity: number },
  ThunkConfig
>('cart/quantity', async ({ key, quantity }, { dispatch, getState }) => {
  const cart = getState().cart.cart;
  if (cart) await dispatch(commit(setQuantity(cart, key, quantity)));
});

export const clearCart = createAsyncThunk<void, void, ThunkConfig>(
  'cart/clear',
  async (_, { dispatch }) => {
    await dispatch(commit(null));
  },
);

/** Ao abrir a sacola: preço novo do cardápio e itens que esgotaram. Sem rede, fica como está. */
export const refreshCart = createAsyncThunk<void, void, ThunkConfig>(
  'cart/refresh',
  async (_, { extra, dispatch, getState }) => {
    await dispatch(hydrateCart());
    const cart = getState().cart.cart;
    if (!cart) return;
    const menu = await extra.storefront.menu(cart.storeId).catch(() => null);
    const latest = getState().cart.cart;
    if (menu && latest?.storeId === cart.storeId) await dispatch(commit(repriceCart(latest, menu)));
  },
);

export const cartReducer = cartSlice.reducer;

export type ReorderResult =
  | { status: 'otherStore'; currentStore: string }
  | { status: 'added'; notice: string | null }
  | { status: 'nothing'; notice: string | null };

/**
 * "Pedir de novo" (RN 5): remonta a sacola com o cardápio de hoje. Item esgotado fica de fora
 * e o aviso diz qual; preço que mudou também. Sacola de outra loja pede confirmação (`replace`).
 */
export const reorder = createAsyncThunk<
  ReorderResult,
  { order: OrderDetail; addressId?: string | null; replace?: boolean },
  ThunkConfig & { rejectValue: ErrorState }
>(
  'cart/reorder',
  async ({ order, addressId, replace }, { extra, dispatch, getState, rejectWithValue }) => {
    await dispatch(hydrateCart());
    const current = getState().cart.cart;
    if (current && current.storeId !== order.storeId && !replace) {
      return { status: 'otherStore', currentStore: current.storeName };
    }
    try {
      const [menu, store] = await Promise.all([
        extra.storefront.menu(order.storeId),
        addressId ? extra.storefront.get(order.storeId, addressId).catch(() => null) : null,
      ]);
      const outcome = reorderCart(order, menu, {
        storeId: order.storeId,
        storeName: store?.name ?? order.storeName ?? 'Loja',
        halfPizzaRule: store?.halfPizzaRule ?? null,
        minOrderValue: store?.minOrderValue,
      });
      const notice = reorderNotice(outcome);
      if (!outcome.cart) return { status: 'nothing', notice };
      // Junta com o que já está na sacola da mesma loja.
      const base = current && current.storeId === order.storeId ? current : null;
      const merged = outcome.cart.items.reduce<Cart | null>(
        (cart, { key: _key, ...item }) => addItem(cart, outcome.cart!, item),
        base,
      );
      await dispatch(commit(merged));
      return { status: 'added', notice };
    } catch (error) {
      return rejectWithValue(toErrorState(error));
    }
  },
);
